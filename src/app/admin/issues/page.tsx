import { prisma } from "@backend/utils/prisma";
import { requirePagePermission } from "@backend/auth/rbac";
import { IssuesManagerClient } from "@frontend/components/admin/IssuesManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminIssuesPage() {
  await requirePagePermission("ISSUES_MANAGE");

  const volumes = await prisma.volume.findMany({
    orderBy: [{ publicationYear: "desc" }, { volumeNumber: "desc" }],
    include: {
      issues: {
        orderBy: { issueNumber: "desc" },
        include: { _count: { select: { articles: true } } },
      },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-navy">
          Volumes &amp; Issues Manager
        </h1>
        <p className="text-sm text-slate-600">
          Create journal volumes, bi-monthly/special issues, and manage the
          active Current Issue.
        </p>
      </div>

      <IssuesManagerClient
        volumes={volumes.map((v) => ({
          id: v.id,
          volumeNumber: v.volumeNumber,
          publicationYear: v.publicationYear,
          title: v.title,
          issues: v.issues.map((i) => ({
            id: i.id,
            issueNumber: i.issueNumber,
            issueType: i.issueType,
            periodLabel: i.periodLabel,
            isCurrentIssue: i.isCurrentIssue,
            articleCount: i._count.articles,
          })),
        }))}
      />
    </div>
  );
}
