import { NextResponse } from "next/server";
import { z } from "zod";
import type { SubmissionStatus } from "@prisma/client";
import { prisma } from "@backend/utils/prisma";
import { requirePermission } from "@backend/auth/rbac";
import { sendStatusChangeEmail } from "@backend/services/mailer";

const decisionSchema = z.object({
  decision: z.enum([
    "MOVE_TO_REVIEW",
    "MINOR_REVISION",
    "MAJOR_REVISION",
    "ACCEPT",
    "REJECT",
  ]),
  decisionLetter: z
    .string()
    .trim()
    .min(10, "Decision letter must be at least 10 characters.")
    .max(8000),
  revisionDueDate: z.string().optional().or(z.literal("")),
});

const STATUS_BY_DECISION: Record<
  z.infer<typeof decisionSchema>["decision"],
  SubmissionStatus
> = {
  MOVE_TO_REVIEW: "UNDER_REVIEW",
  MINOR_REVISION: "REVISION_REQUIRED",
  MAJOR_REVISION: "REVISION_REQUIRED",
  ACCEPT: "ACCEPTED",
  REJECT: "REJECTED",
};

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("DECISIONS_ISSUE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = decisionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        message:
          parsed.error.issues[0]?.message || "Invalid editorial decision payload.",
      },
      { status: 400 }
    );
  }

  const newStatus = STATUS_BY_DECISION[parsed.data.decision];

  try {
    const submission = await prisma.$transaction(async (tx) => {
      const current = await tx.submission.findUnique({
        where: { id },
        select: { id: true, currentRound: true, country: true },
      });
      if (!current) {
        throw new Error("Submission not found.");
      }

      const updated = await tx.submission.update({
        where: { id },
        data: { status: newStatus },
        include: {
          authors: { where: { isCorresponding: true }, take: 1 },
        },
      });

      await tx.editorialDecision.create({
        data: {
          submissionId: id,
          roundNumber: current.currentRound,
          decision: parsed.data.decision,
          decisionLetter: parsed.data.decisionLetter,
          revisionDueDate: parsed.data.revisionDueDate
            ? new Date(parsed.data.revisionDueDate)
            : null,
          decidedById: auth.user.sub,
        },
      });

      if (newStatus === "ACCEPTED") {
        await tx.submissionPayment.upsert({
          where: { submissionId: id },
          update: {},
          create: {
            submissionId: id,
            currency: current.country.toLowerCase() === "india" ? "INR" : "USD",
            amount: current.country.toLowerCase() === "india" ? 900.0 : 14.0,
            paymentStatus: "PENDING",
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: auth.user.sub,
          entityType: "SUBMISSION",
          entityId: id,
          action: "EDITORIAL_DECISION",
          details: {
            roundNumber: current.currentRound,
            decision: parsed.data.decision,
            newStatus,
          },
        },
      });

      return updated;
    });

    const corresponding = submission.authors[0];
    if (corresponding) {
      await sendStatusChangeEmail({
        paperId: submission.paperId,
        registrationId: submission.registrationId,
        title: submission.title,
        newStatus,
        remarks: parsed.data.decisionLetter,
        correspondingAuthorName: corresponding.fullName,
        correspondingAuthorEmail: corresponding.email,
      });
    }

    return NextResponse.json({
      success: true,
      status: newStatus,
      decision: parsed.data.decision,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to issue decision.";
    console.error("POST decision error:", error);
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
