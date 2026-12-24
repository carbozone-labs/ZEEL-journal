import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, MessageSquare } from "lucide-react";
import { prisma } from "@backend/utils/prisma";
import { getUserSession } from "@backend/auth/user-auth";
import { AuthorRevisionClient } from "@frontend/components/user/AuthorRevisionClient";
import { AuthorProofClient } from "@frontend/components/user/AuthorProofClient";

export const dynamic = "force-dynamic";

export default async function AuthorSubmissionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getUserSession();
  if (!session) redirect("/login");

  const { id } = await params;

  const submission = await prisma.submission.findFirst({
    where: { id, authorUserId: session.sub },
    include: {
      decisions: {
        orderBy: { roundNumber: "desc" },
        select: {
          id: true,
          roundNumber: true,
          decision: true,
          decisionLetter: true,
          revisionDueDate: true,
          decidedAt: true,
        },
      },
      reviews: {
        where: { status: "COMPLETED" },
        orderBy: { roundNumber: "desc" },
        select: {
          id: true,
          roundNumber: true,
          recommendation: true,
          commentsForAuthor: true,
          reviewedAt: true,
        },
      },
      notes: {
        where: { visibility: "AUTHOR_VISIBLE" },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          message: true,
          createdAt: true,
        },
      },
    },
  });

  if (!submission) notFound();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <Link
        href="/dashboard"
        className="liquid-pill inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/80 text-sm font-semibold text-navy hover:text-gold-600"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to My Dashboard</span>
      </Link>

      <div className="liquid-glass rounded-2xl p-6 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-mono font-bold text-gold-700">
            {submission.paperId} • {submission.registrationId} • Round{" "}
            {submission.currentRound}
          </span>
          <span className="liquid-pill px-3 py-0.5 rounded-full text-xs font-bold bg-navy text-gold">
            {submission.status}
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl font-serif font-bold text-navy">
          {submission.title}
        </h1>
        <p className="text-xs text-slate-600">
          {submission.researchArea} | {submission.language}
        </p>
      </div>

      {submission.status === "REVISION_REQUIRED" && (
        <AuthorRevisionClient
          submissionId={submission.id}
          nextRound={submission.currentRound + 1}
        />
      )}

      {submission.galleyProofUrl && submission.status === "ACCEPTED" && (
        <AuthorProofClient
          submissionId={submission.id}
          paperId={submission.paperId}
          authorProofApproved={submission.authorProofApproved}
          authorProofNotes={submission.authorProofNotes}
        />
      )}

      <div className="liquid-glass rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-serif font-bold text-navy">
          Editorial Decisions &amp; Anonymized Reviewer Feedback
        </h2>

        {submission.decisions.length === 0 && submission.reviews.length === 0 ? (
          <p className="text-sm text-slate-500">
            Your manuscript is currently undergoing editorial screening / peer
            review.
          </p>
        ) : (
          <div className="space-y-4">
            {submission.decisions.map((d) => (
              <div
                key={d.id}
                className="p-4 rounded-xl bg-white/80 border border-slate-200 space-y-1.5"
              >
                <div className="flex justify-between text-xs font-bold text-navy">
                  <span>
                    Round {d.roundNumber} Decision: {d.decision}
                  </span>
                  <span className="text-slate-500">
                    {d.decidedAt.toISOString().slice(0, 10)}
                  </span>
                </div>
                <p className="text-sm text-slate-700 whitespace-pre-line">
                  {d.decisionLetter}
                </p>
                {d.revisionDueDate && (
                  <p className="text-xs font-semibold text-gold-700">
                    Revision Deadline:{" "}
                    {d.revisionDueDate.toISOString().slice(0, 10)}
                  </p>
                )}
              </div>
            ))}

            {submission.reviews.map((rev, idx) => (
              <div
                key={rev.id}
                className="p-4 rounded-xl bg-surface border border-slate-200 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs font-bold text-navy">
                  <span className="inline-flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-emeraldAction" />
                    Reviewer #{idx + 1} (Round {rev.roundNumber})
                  </span>
                  {rev.reviewedAt && (
                    <span className="text-slate-500">
                      {rev.reviewedAt.toISOString().slice(0, 10)}
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-700 whitespace-pre-line">
                  {rev.commentsForAuthor || "No comments provided."}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {submission.notes.length > 0 && (
        <div className="liquid-glass rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-serif font-bold text-navy">
            Editorial Office Notes
          </h2>
          {submission.notes.map((n) => (
            <div
              key={n.id}
              className="p-3 rounded-lg bg-white/80 border border-slate-200 text-xs text-slate-700"
            >
              <span className="text-slate-400 mr-2">
                {n.createdAt.toISOString().slice(0, 10)}
              </span>
              {n.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
