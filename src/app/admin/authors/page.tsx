import Link from "next/link";
import { prisma } from "@backend/utils/prisma";
import { requirePagePermission } from "@backend/auth/rbac";

export const dynamic = "force-dynamic";

export default async function AdminAuthorsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requirePagePermission("AUTHORS_VIEW");
  const { q } = await searchParams;
  const query = q?.trim() || "";

  const [registeredAuthors, coAuthors] = await Promise.all([
    prisma.authorUser.findMany({
      where: query
        ? {
            OR: [
              { fullName: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
              { institution: { contains: query, mode: "insensitive" } },
            ],
          }
        : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        submissions: {
          select: { id: true, paperId: true, status: true },
        },
      },
    }),
    prisma.submissionAuthor.findMany({
      where: query
        ? {
            OR: [
              { fullName: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
              { institution: { contains: query, mode: "insensitive" } },
            ],
          }
        : undefined,
      take: 60,
      orderBy: { submission: { submittedAt: "desc" } },
      include: {
        submission: { select: { id: true, paperId: true, status: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-navy">
          Authors &amp; Researchers Directory
        </h1>
        <p className="text-sm text-slate-600">
          Registered author accounts and manuscript co-authors linked to Paper IDs.
        </p>
      </div>

      <form
        method="GET"
        className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex gap-3"
      >
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="Search author name, email, or institution..."
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-navy text-white text-xs font-semibold"
        >
          Search
        </button>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <div className="px-5 py-3 border-b border-slate-200 font-serif font-bold text-navy text-sm">
          Registered Author Accounts ({registeredAuthors.length})
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-surface text-xs uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-5 py-3">Name &amp; Designation</th>
              <th className="px-5 py-3">Email &amp; Mobile</th>
              <th className="px-5 py-3">Institution</th>
              <th className="px-5 py-3">Submissions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {registeredAuthors.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-6 text-center text-slate-500">
                  No registered author accounts found.
                </td>
              </tr>
            ) : (
              registeredAuthors.map((a) => (
                <tr key={a.id} className="hover:bg-surface">
                  <td className="px-5 py-3">
                    <div className="font-semibold text-navy">{a.fullName}</div>
                    <div className="text-xs text-slate-500">
                      {a.designation || "Researcher"}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-xs">
                    <div>{a.email}</div>
                    <div className="text-slate-500">{a.mobile || "—"}</div>
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600">
                    {a.institution || "—"}
                  </td>
                  <td className="px-5 py-3 text-xs space-x-1.5">
                    {a.submissions.length === 0 ? (
                      <span className="text-slate-400">0 papers</span>
                    ) : (
                      a.submissions.map((s) => (
                        <Link
                          key={s.id}
                          href={`/admin/submissions/${s.id}`}
                          className="inline-block px-2 py-0.5 rounded bg-navy-50 text-navy font-mono font-semibold hover:bg-gold hover:text-white"
                        >
                          {s.paperId}
                        </Link>
                      ))
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <div className="px-5 py-3 border-b border-slate-200 font-serif font-bold text-navy text-sm">
          Submission Co-Authors ({coAuthors.length})
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-surface text-xs uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-5 py-3">Author</th>
              <th className="px-5 py-3">Email</th>
              <th className="px-5 py-3">Institution</th>
              <th className="px-5 py-3">Paper ID</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {coAuthors.map((ca) => (
              <tr key={ca.id} className="hover:bg-surface text-xs">
                <td className="px-5 py-3 font-semibold text-navy">
                  {ca.fullName} {ca.isCorresponding ? "(Corresponding)" : ""}
                </td>
                <td className="px-5 py-3 text-slate-600">{ca.email}</td>
                <td className="px-5 py-3 text-slate-600">{ca.institution}</td>
                <td className="px-5 py-3">
                  <Link
                    href={`/admin/submissions/${ca.submission.id}`}
                    className="font-mono font-semibold text-emeraldAction hover:underline"
                  >
                    {ca.submission.paperId} ({ca.submission.status})
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
