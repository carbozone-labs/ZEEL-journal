import { redirect } from "next/navigation";
import { prisma } from "@backend/utils/prisma";
import { getSessionUser } from "@backend/auth/auth";
import { stripAuthorPiiForReviewer } from "@backend/services/blind-review";
import { ReviewerDashboardClient } from "@frontend/components/admin/ReviewerDashboardClient";

export const dynamic = "force-dynamic";

export default async function ReviewerPortalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");

  const assignments = await prisma.reviewAssignment.findMany({
    where: { reviewerId: user.sub },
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-navy">
          Double-Blind Peer Review Portal
        </h1>
        <p className="text-sm text-slate-600">
          Author identities and affiliations are strictly concealed. Declare
          any conflict of interest before accepting an assignment.
        </p>
      </div>

      <ReviewerDashboardClient
        assignments={assignments.map((a) => ({
          id: a.id,
          roundNumber: a.roundNumber,
          invitationStatus: a.invitationStatus,
          conflictDeclared: a.conflictDeclared,
          dueDate: a.dueDate.toISOString(),
          status: a.status,
          recommendation: a.recommendation,
          submission: stripAuthorPiiForReviewer(a.submission),
        }))}
      />
    </div>
  );
}
