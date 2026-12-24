import { notFound } from "next/navigation";
import { prisma } from "@backend/utils/prisma";
import { requirePagePermission } from "@backend/auth/rbac";
import { SubmissionDetailClient } from "@frontend/components/admin/SubmissionDetailClient";

export const dynamic = "force-dynamic";

export default async function AdminSubmissionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePagePermission("MANUSCRIPTS_MANAGE");

  const { id } = await params;

  const [submission, reviewers, editors, issues, publishedArticle] =
    await Promise.all([
      prisma.submission.findUnique({
        where: { id },
        include: {
          authors: { orderBy: { authorOrder: "asc" } },
          files: { orderBy: [{ roundNumber: "desc" }, { uploadedAt: "desc" }] },
          reviews: {
            orderBy: [{ roundNumber: "desc" }, { invitedAt: "desc" }],
            include: { reviewer: { select: { fullName: true, email: true } } },
          },
          decisions: {
            orderBy: { decidedAt: "desc" },
            include: { decidedBy: { select: { fullName: true } } },
          },
          notes: {
            orderBy: { createdAt: "desc" },
            include: { author: { select: { fullName: true } } },
          },
          payment: true,
        },
      }),
      prisma.user.findMany({
        where: { role: "REVIEWER", isActive: true },
        select: {
          id: true,
          fullName: true,
          email: true,
          specialization: true,
          expertiseKeywords: true,
        },
      }),
      prisma.user.findMany({
        where: {
          role: { in: ["SUPER_ADMIN", "EDITOR_IN_CHIEF", "EDITOR"] },
          isActive: true,
        },
        select: { id: true, fullName: true, role: true },
      }),
      prisma.issue.findMany({
        orderBy: [{ volume: { volumeNumber: "desc" } }, { issueNumber: "desc" }],
        include: { volume: true },
      }),
      prisma.article.findUnique({
        where: { submissionId: id },
        select: { id: true, paperId: true },
      }),
    ]);

  if (!submission) notFound();

  return (
    <SubmissionDetailClient
      userRole={user.role}
      publishedArticleId={publishedArticle?.id ?? null}
      submission={{
        ...submission,
        galleyProofUrl: submission.galleyProofUrl,
        authorProofApproved: submission.authorProofApproved,
        authorProofNotes: submission.authorProofNotes,
        files: submission.files.map((f) => ({
          id: f.id,
          roundNumber: f.roundNumber,
          fileCategory: f.fileCategory,
          safeDownloadName: f.safeDownloadName,
          uploadedByRole: f.uploadedByRole,
          uploadedAt: f.uploadedAt.toISOString(),
        })),
        reviews: submission.reviews.map((r) => ({
          id: r.id,
          roundNumber: r.roundNumber,
          invitationStatus: r.invitationStatus,
          conflictDeclared: r.conflictDeclared,
          dueDate: r.dueDate.toISOString(),
          status: r.status,
          recommendation: r.recommendation,
          comments: r.comments,
          commentsForAuthor: r.commentsForAuthor,
          confidentialCommentsForEditor: r.confidentialCommentsForEditor,
          scores: r.scores as Record<string, number> | null,
          reviewer: r.reviewer,
        })),
        decisions: submission.decisions.map((d) => ({
          id: d.id,
          roundNumber: d.roundNumber,
          decision: d.decision,
          decisionLetter: d.decisionLetter,
          revisionDueDate: d.revisionDueDate?.toISOString() ?? null,
          decidedAt: d.decidedAt.toISOString(),
          decidedByName: d.decidedBy.fullName,
        })),
        notes: submission.notes.map((n) => ({
          id: n.id,
          visibility: n.visibility,
          message: n.message,
          createdAt: n.createdAt.toISOString(),
          authorName: n.author.fullName,
        })),
        payment: submission.payment
          ? {
              currency: submission.payment.currency,
              amount: submission.payment.amount.toString(),
              transactionRef: submission.payment.transactionRef,
              paymentStatus: submission.payment.paymentStatus,
              copyrightFormReceived: submission.payment.copyrightFormReceived,
              undertakingFormReceived:
                submission.payment.undertakingFormReceived,
            }
          : null,
      }}
      reviewers={reviewers}
      editors={editors}
      issues={issues.map((i) => ({
        id: i.id,
        label: `Vol ${i.volume.volumeNumber} (${i.volume.publicationYear}) — Issue ${i.issueNumber} (${i.periodLabel})`,
      }))}
    />
  );
}
