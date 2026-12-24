import { notFound, redirect } from "next/navigation";
import { prisma } from "@backend/utils/prisma";
import { getSessionUser } from "@backend/auth/auth";
import { stripAuthorPiiForReviewer } from "@backend/services/blind-review";
import { ReviewerWorkspaceClient } from "@frontend/components/admin/ReviewerWorkspaceClient";

export const dynamic = "force-dynamic";

export default async function ReviewerWorkspacePage({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");

  const { assignmentId } = await params;

  const assignment = await prisma.reviewAssignment.findUnique({
    where: { id: assignmentId },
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
          files: {
            where: { fileCategory: "BLINDED_REVIEW_COPY" },
            orderBy: { roundNumber: "desc" },
            select: {
              id: true,
              roundNumber: true,
              safeDownloadName: true,
            },
          },
        },
      },
    },
  });

  if (!assignment || assignment.reviewerId !== user.sub) {
    notFound();
  }

  if (
    assignment.invitationStatus !== "ACCEPTED" &&
    assignment.invitationStatus !== "COMPLETED"
  ) {
    redirect("/admin/reviews");
  }

  return (
    <ReviewerWorkspaceClient
      assignment={{
        id: assignment.id,
        roundNumber: assignment.roundNumber,
        invitationStatus: assignment.invitationStatus,
        dueDate: assignment.dueDate.toISOString(),
        status: assignment.status,
        recommendation: assignment.recommendation,
        commentsForAuthor: assignment.commentsForAuthor,
        confidentialCommentsForEditor: assignment.confidentialCommentsForEditor,
        scores: assignment.scores as Record<string, number> | null,
      }}
      submission={stripAuthorPiiForReviewer(assignment.submission)}
      blindedFiles={assignment.submission.files}
    />
  );
}
