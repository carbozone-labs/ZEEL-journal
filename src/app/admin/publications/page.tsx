import { prisma } from "@backend/utils/prisma";
import { requirePagePermission } from "@backend/auth/rbac";
import { PublicationsManagerClient } from "@frontend/components/admin/PublicationsManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminPublicationsPage() {
  await requirePagePermission("PUBLICATIONS_MANAGE");

  const articles = await prisma.article.findMany({
    orderBy: { publishedAt: "desc" },
    take: 100,
    include: {
      issue: { include: { volume: true } },
      versions: { orderBy: { versionNumber: "desc" } },
      notices: { orderBy: { effectiveDate: "desc" } },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-navy">
          Published Articles, Versioning &amp; Notices
        </h1>
        <p className="text-sm text-slate-600">
          Manage published article versions and issue Corrections, Expressions
          of Concern, or Retractions.
        </p>
      </div>

      <PublicationsManagerClient
        articles={articles.map((a) => ({
          id: a.id,
          paperId: a.paperId,
          title: a.title,
          doi: a.doi,
          pageRange: a.pageRange,
          issueLabel: `Vol ${a.issue.volume.volumeNumber}, Issue ${a.issue.issueNumber}`,
          versions: a.versions.map((v) => ({
            id: v.id,
            versionNumber: v.versionNumber,
            versionLabel: v.versionLabel,
            changeSummary: v.changeSummary,
          })),
          notices: a.notices.map((n) => ({
            id: n.id,
            noticeType: n.noticeType,
            noticeTitle: n.noticeTitle,
            effectiveDate: n.effectiveDate.toISOString(),
          })),
        }))}
      />
    </div>
  );
}
