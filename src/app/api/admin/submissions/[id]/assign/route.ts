import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { prisma } from "@backend/utils/prisma";
import { notifyAuthor, sendSingleEmail } from "@backend/services/mailer";
import { requirePermission } from "@backend/auth/rbac";

const assignSchema = z.object({
  reviewerId: z.string().uuid(),
  roundNumber: z.coerce.number().int().min(1).max(20).optional(),
  dueDate: z.string().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("REVIEWS_ASSIGN");
  if ("errorResponse" in auth) return auth.errorResponse;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = assignSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Valid reviewerId is required." },
      { status: 400 }
    );
  }

  try {
    const submission = await prisma.submission.findUnique({
      where: { id },
      select: { id: true, currentRound: true },
    });
    if (!submission) {
      return NextResponse.json(
        { success: false, message: "Submission not found." },
        { status: 404 }
      );
    }

    const roundNumber = parsed.data.roundNumber ?? submission.currentRound;
    const dueDate = parsed.data.dueDate
      ? new Date(parsed.data.dueDate)
      : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

    const assignment = await prisma.$transaction(async (tx) => {
      const created = await tx.reviewAssignment.upsert({
        where: {
          submissionId_reviewerId_roundNumber: {
            submissionId: id,
            reviewerId: parsed.data.reviewerId,
            roundNumber,
          },
        },
        update: {
          dueDate,
        },
        create: {
          submissionId: id,
          reviewerId: parsed.data.reviewerId,
          roundNumber,
          invitationStatus: "INVITED",
          dueDate,
          invitedAt: new Date(),
          status: "PENDING",
        },
        include: {
          reviewer: { select: { fullName: true, email: true } },
        },
      });

      await tx.submission.updateMany({
        where: {
          id,
          status: { in: ["SUBMITTED", "SCREENING", "REVISION_SUBMITTED"] },
        },
        data: { status: "UNDER_REVIEW" },
      });

      await tx.auditLog.create({
        data: {
          actorId: auth.user.sub,
          entityType: "SUBMISSION",
          entityId: id,
          action: "ASSIGN_REVIEWER",
          details: {
            reviewerId: parsed.data.reviewerId,
            roundNumber,
            dueDate: dueDate.toISOString(),
          },
        },
      });

      return created;
    });

    try {
      const reviewer = await prisma.user.findUniqueOrThrow({ where: { id: parsed.data.reviewerId } });
      const site = (process.env.ADMIN_APP_URL || "http://localhost:3001").replace(/\/$/, "");
      const loginUrl = `${site.startsWith("http") ? "" : "https://"}${site}/admin/login`;

      // Stored passwords cannot be read back, so reviewers get a fresh one.
      // Editors and admins keep their own password.
      const password = reviewer.role === "REVIEWER" ? randomBytes(9).toString("base64url") : null;

      const mail = await sendSingleEmail({
        to: reviewer.email,
        subject: "Review invitation - Zeel Journal",
        html: `<p>You have been invited to review a manuscript. Due date: ${dueDate.toISOString().slice(0, 10)}.</p>
<p><a href="${loginUrl}">Log in to accept or decline</a><br>${loginUrl}</p>
<p>Login ID: <strong>${reviewer.email}</strong><br>${
          password
            ? `Password: <strong>${password}</strong><br>This replaces any earlier password.`
            : "Use your existing password."
        }</p>`,
        templateKey: "reviewer_invitation",
        idempotencyKey: `review-invite-${assignment.id}-${Date.now()}`,
      });

      // Change the password only once the mail carrying it has gone out.
      if (password && mail.sent) {
        await prisma.user.update({
          where: { id: reviewer.id },
          data: { passwordHash: await bcrypt.hash(password, 10) },
        });
      }
    } catch (error) {
      console.error("Reviewer email failed:", error);
    }
    await notifyAuthor(id, "Under review", "Your paper has been sent for peer review.");

    return NextResponse.json({ success: true, assignment }, { status: 201 });
  } catch (error) {
    console.error("POST assign error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to assign reviewer." },
      { status: 500 }
    );
  }
}
