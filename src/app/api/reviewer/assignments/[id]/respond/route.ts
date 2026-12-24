import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { EDITOR_ROLES, requireApiSession } from "@backend/auth/auth";

const respondSchema = z.object({
  action: z.enum(["ACCEPT", "DECLINE"]),
  conflictDeclared: z.boolean(),
  conflictNotes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession([...EDITOR_ROLES, "REVIEWER"]);
  if ("errorResponse" in auth) return auth.errorResponse;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = respondSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Invalid invitation response payload." },
      { status: 400 }
    );
  }

  if (parsed.data.action === "ACCEPT" && parsed.data.conflictDeclared) {
    return NextResponse.json(
      {
        success: false,
        message:
          "You cannot accept a review assignment while declaring a conflict of interest. Please decline instead.",
      },
      { status: 400 }
    );
  }

  const assignment = await prisma.reviewAssignment.findUnique({
    where: { id },
  });

  if (!assignment || assignment.reviewerId !== auth.user.sub) {
    return NextResponse.json(
      { success: false, message: "Review assignment not found." },
      { status: 404 }
    );
  }

  if (assignment.invitationStatus === "COMPLETED") {
    return NextResponse.json(
      { success: false, message: "This review has already been completed." },
      { status: 400 }
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const rec = await tx.reviewAssignment.update({
      where: { id },
      data: {
        invitationStatus:
          parsed.data.action === "ACCEPT" ? "ACCEPTED" : "DECLINED",
        conflictDeclared: parsed.data.conflictDeclared,
        conflictNotes: parsed.data.conflictNotes || null,
        respondedAt: new Date(),
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: auth.user.sub,
        entityType: "SUBMISSION",
        entityId: assignment.submissionId,
        action: `REVIEW_INVITATION_${parsed.data.action}`,
        details: {
          assignmentId: id,
          roundNumber: assignment.roundNumber,
          conflictDeclared: parsed.data.conflictDeclared,
        },
      },
    });

    return rec;
  });

  return NextResponse.json({
    success: true,
    invitationStatus: updated.invitationStatus,
  });
}
