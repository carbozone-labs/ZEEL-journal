import { notifyAuthor } from "@backend/services/mailer";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { EDITOR_ROLES, requireApiSession } from "@backend/auth/auth";

const rubricScore = z.coerce.number().int().min(1).max(5);

const submitReviewSchema = z.object({
  scores: z.object({
    originality: rubricScore,
    methodology: rubricScore,
    clarity: rubricScore,
    relevance: rubricScore,
    overall: rubricScore,
  }),
  recommendation: z.enum([
    "ACCEPT",
    "MINOR_REVISION",
    "MAJOR_REVISION",
    "REJECT",
  ]),
  commentsForAuthor: z
    .string()
    .trim()
    .min(20, "Comments for author must be at least 20 characters.")
    .max(8000),
  confidentialCommentsForEditor: z
    .string()
    .trim()
    .max(5000)
    .optional()
    .or(z.literal("")),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession([...EDITOR_ROLES, "REVIEWER"]);
  if ("errorResponse" in auth) return auth.errorResponse;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = submitReviewSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        message:
          parsed.error.issues[0]?.message ||
          "Provide 1–5 rubric scores, recommendation, and at least 20 characters of comments for author.",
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

  if (
    assignment.invitationStatus !== "ACCEPTED" ||
    assignment.conflictDeclared
  ) {
    return NextResponse.json(
      {
        success: false,
        message:
          "Forbidden: You must accept the invitation and confirm no conflict of interest before submitting a review.",
      },
      { status: 403 }
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const rec = await tx.reviewAssignment.update({
      where: { id },
      data: {
        status: "COMPLETED",
        invitationStatus: "COMPLETED",
        recommendation: parsed.data.recommendation,
        scores: parsed.data.scores,
        comments: parsed.data.commentsForAuthor,
        commentsForAuthor: parsed.data.commentsForAuthor,
        confidentialCommentsForEditor:
          parsed.data.confidentialCommentsForEditor || null,
        reviewedAt: new Date(),
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: auth.user.sub,
        entityType: "SUBMISSION",
        entityId: assignment.submissionId,
        action: "SUBMIT_BLIND_REVIEW",
        details: {
          assignmentId: id,
          roundNumber: assignment.roundNumber,
          recommendation: parsed.data.recommendation,
        },
      },
    });

    return rec;
  });

  await notifyAuthor(
    assignment.submissionId,
    "Reviewer feedback received",
    "A reviewer has submitted feedback on your paper. Log in to your dashboard to read it."
  );

  return NextResponse.json({
    success: true,
    reviewId: updated.id,
    status: updated.status,
  });
}
