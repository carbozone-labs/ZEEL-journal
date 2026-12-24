import Link from "next/link";
import { prisma } from "@backend/utils/prisma";
import { requirePagePermission } from "@backend/auth/rbac";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  await requirePagePermission("DASHBOARD_VIEW");

  const stages = [
    { title: "New papers", next: "Check the paper", statuses: ["SUBMITTED", "SCREENING"] as const },
    { title: "In review", next: "Invite reviewer or decide", statuses: ["UNDER_REVIEW", "REVISION_SUBMITTED"] as const },
    { title: "Waiting for author", next: "Wait for revision", statuses: ["REVISION_REQUIRED"] as const },
    { title: "Accepted", next: "Verify payment and publish", statuses: ["ACCEPTED"] as const },
  ];

  const lists = await Promise.all(
    stages.map((stage) =>
      prisma.submission.findMany({
        where: { status: { in: [...stage.statuses] } },
        orderBy: { submittedAt: "asc" },
        include: { authors: { where: { isCorresponding: true }, take: 1 } },
      })
    )
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-navy">Your work today</h1>
        <p className="text-sm text-slate-600">
          Oldest papers come first. Open a paper to do its next step.
        </p>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {stages.map((stage, i) => (
          <a key={stage.title} href={`#stage-${i}`} className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-3xl font-serif font-bold text-navy">{lists[i].length}</p>
            <p className="text-sm text-slate-600">{stage.title}</p>
          </a>
        ))}
      </div>

      {stages.map((stage, i) => (
        <section key={stage.title} id={`stage-${i}`} className="bg-white rounded-xl border border-slate-200">
          <h2 className="px-5 py-3 border-b border-slate-200 font-serif font-bold text-navy">
            {stage.title} ({lists[i].length})
          </h2>
          {lists[i].length === 0 ? (
            <p className="px-5 py-4 text-sm text-slate-500">Nothing here.</p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {lists[i].map((sub) => (
                <li key={sub.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-navy">{sub.title}</p>
                    <p className="text-xs text-slate-500">
                      {sub.paperId} · {sub.authors[0]?.fullName ?? "—"}
                    </p>
                  </div>
                  <Link
                    href={`/admin/submissions/${sub.id}`}
                    className="rounded-lg bg-emeraldAction text-white text-xs font-semibold px-4 py-2"
                  >
                    {stage.next}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
