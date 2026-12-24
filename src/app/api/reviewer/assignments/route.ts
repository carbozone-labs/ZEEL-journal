import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { EDITOR_ROLES, requireApiSession } from "@backend/auth/auth";
import { stripAuthorPiiForReviewer } from "@backend/services/blind-review";

export async function GET() {
  const auth = await requireApiSession([...EDITOR_ROLES, "REVIEWER"]);
  if ("errorResponse" in auth) return auth.errorResponse;

  const assignments = await prisma.reviewAssignment.findMany({
    where: { reviewerId: auth.user.sub },
    orderBy: [{ invitationStatus: "asc" }, { dueDate: "asc" }],
    include: {
      submission: {
        select: {
          id: true,
          paperId: true,
          registrationId: true,
          title: true,
          researchArea: true,
          language: true,
          status: true,
          currentRound: true,
          submittedAt: true,
        },
      },
    },
  });

  return NextResponse.json({
    success: true,
    assignments: assignments.map((a) => ({
      id: a.id,
      roundNumber: a.roundNumber,
      invitationStatus: a.invitationStatus,
      conflictDeclared: a.conflictDeclared,
      dueDate: a.dueDate.toISOString(),
      invitedAt: a.invitedAt.toISOString(),
      respondedAt: a.respondedAt?.toISOString() ?? null,
      status: a.status,
      recommendation: a.recommendation,
      submission: stripAuthorPiiForReviewer(a.submission),
    })),
  });
}
