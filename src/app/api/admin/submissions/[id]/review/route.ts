import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { EDITOR_ROLES, requireApiSession } from "@backend/auth/auth";
import { reviewSubmitSchema } from "@backend/utils/validators";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession([...EDITOR_ROLES, "REVIEWER"]);
  if ("errorResponse" in auth) return auth.errorResponse;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = reviewSubmitSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        message: "Provide a valid recommendation and at least 10 characters of comments.",
      },
      { status: 400 }
    );
  }

  try {
    const assignment = await prisma.reviewAssignment.findFirst({
      where: {
        submissionId: id,
        reviewerId: auth.user.sub,
      },
      orderBy: { roundNumber: "desc" },
    });

    if (!assignment) {
      return NextResponse.json(
        { success: false, message: "You are not assigned as a reviewer for this submission." },
        { status: 403 }
      );
    }

    if (
      assignment.invitationStatus !== "ACCEPTED" ||
      assignment.conflictDeclared
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "You must accept the review invitation and confirm no conflict of interest before submitting.",
        },
        { status: 403 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const review = await tx.reviewAssignment.update({
        where: { id: assignment.id },
        data: {
          status: "COMPLETED",
          recommendation: parsed.data.recommendation,
          comments: parsed.data.comments,
          reviewedAt: new Date(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: auth.user.sub,
          entityType: "SUBMISSION",
          entityId: id,
          action: "SUBMIT_REVIEW",
          details: { recommendation: parsed.data.recommendation },
        },
      });

      return review;
    });

    return NextResponse.json({ success: true, review: updated }, { status: 200 });
  } catch (error) {
    console.error("POST review error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to submit review." },
      { status: 500 }
    );
  }
}
