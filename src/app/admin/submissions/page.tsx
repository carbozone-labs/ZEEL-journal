import Link from "next/link";
import { Prisma, SubmissionStatus } from "@prisma/client";
import { prisma } from "@backend/utils/prisma";
import { requirePagePermission } from "@backend/auth/rbac";

export const dynamic = "force-dynamic";

const STATUS_OPTIONS: SubmissionStatus[] = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "REVISION_REQUIRED",
  "ACCEPTED",
  "REJECTED",
  "PUBLISHED",
];

export default async function AdminSubmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; area?: string; q?: string }>;
}) {
  await requirePagePermission("MANUSCRIPTS_MANAGE");

  const { status, area, q } = await searchParams;
  const where: Prisma.SubmissionWhereInput = {};

  if (status && STATUS_OPTIONS.includes(status as SubmissionStatus)) {
    where.status = status as SubmissionStatus;
  }

  if (area) {
    where.researchArea = area;
  }

  if (q && q.trim()) {
    const query = q.trim();
    where.OR = [
      { paperId: { contains: query, mode: "insensitive" } },
      { title: { contains: query, mode: "insensitive" } },
      {
        authors: {
          some: { fullName: { contains: query, mode: "insensitive" } },
        },
      },
    ];
  }

  const [submissions, areas] = await Promise.all([
    prisma.submission.findMany({
      where,
      orderBy: { submittedAt: "desc" },
      include: {
        authors: { where: { isCorresponding: true }, take: 1 },
      },
    }),
    prisma.subjectArea.findMany({ orderBy: { displayOrder: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-navy">
          Manuscript Pipeline
        </h1>
        <p className="text-sm text-slate-600">
          Filter by editorial status, discipline, Paper ID, or author name.
        </p>
      </div>

      <form
        method="GET"
        className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-4 gap-3"
      >
        <input
          type="search"
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search Paper ID, Title, Author..."
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />

        <select
          name="status"
          defaultValue={status ?? ""}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="">All Statuses</option>
          {STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          name="area"
          defaultValue={area ?? ""}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="">All Research Areas</option>
          {areas.map((a) => (
            <option key={a.id} value={a.name}>
              {a.name}
            </option>
          ))}
        </select>

        <button
          type="submit"
          className="rounded-lg bg-navy hover:bg-navy-600 text-white text-sm font-semibold px-4 py-2 transition-colors"
        >
          Apply Filters
        </button>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-surface text-xs uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-5 py-3">Paper ID</th>
              <th className="px-5 py-3">Title</th>
              <th className="px-5 py-3">Discipline</th>
              <th className="px-5 py-3">Author</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {submissions.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                  No submissions found matching these filters.
                </td>
              </tr>
            ) : (
              submissions.map((sub) => (
                <tr key={sub.id} className="hover:bg-surface">
                  <td className="px-5 py-3 font-mono font-semibold text-navy">
                    {sub.paperId}
                  </td>
                  <td className="px-5 py-3 max-w-xs truncate">{sub.title}</td>
                  <td className="px-5 py-3 text-slate-600">{sub.researchArea}</td>
                  <td className="px-5 py-3 text-slate-600">
                    {sub.authors[0]?.fullName ?? "—"}
                  </td>
                  <td className="px-5 py-3">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-navy-50 text-navy border border-navy-100">
                      {sub.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Link
                      href={`/admin/submissions/${sub.id}`}
                      className="inline-block px-3 py-1.5 rounded bg-emeraldAction text-white text-xs font-semibold hover:bg-emeraldAction-700"
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
