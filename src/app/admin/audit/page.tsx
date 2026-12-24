import type { AuditEntityType, Prisma } from "@prisma/client";
import { prisma } from "@backend/utils/prisma";
import { requirePagePermission } from "@backend/auth/rbac";

export const dynamic = "force-dynamic";

const ENTITY_TYPES: AuditEntityType[] = [
  "SUBMISSION",
  "ARTICLE",
  "ISSUE",
  "CMS",
  "USER",
  "FINANCE",
  "INQUIRY",
  "SETTINGS",
];

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ entityType?: string; action?: string }>;
}) {
  await requirePagePermission("AUDIT_VIEW");
  const { entityType, action } = await searchParams;

  const where: Prisma.AuditLogWhereInput = {};
  if (entityType && ENTITY_TYPES.includes(entityType as AuditEntityType)) {
    where.entityType = entityType as AuditEntityType;
  }
  if (action?.trim()) {
    where.action = { contains: action.trim(), mode: "insensitive" };
  }

  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      actor: { select: { fullName: true, email: true, role: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-navy">
          Audit &amp; Security Log
        </h1>
        <p className="text-sm text-slate-600">
          Immutable trail of editorial decisions, user role changes, payments,
          and CMS updates.
        </p>
      </div>

      <form
        method="GET"
        className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap gap-3"
      >
        <select
          name="entityType"
          defaultValue={entityType ?? ""}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="">All Entity Types</option>
          {ENTITY_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <input
          type="search"
          name="action"
          defaultValue={action ?? ""}
          placeholder="Filter by action (e.g., UPDATE_STAFF_USER)..."
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-navy text-white text-xs font-semibold"
        >
          Filter Logs
        </button>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-surface uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  No audit events recorded for this filter.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="hover:bg-surface">
                  <td className="px-4 py-3 font-mono text-slate-500 whitespace-nowrap">
                    {log.createdAt.toISOString().replace("T", " ").slice(0, 19)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-navy">
                      {log.actor.fullName}
                    </div>
                    <div className="text-slate-500">{log.actor.role}</div>
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {log.entityType}
                    <div className="text-[10px] text-slate-400">
                      {log.entityId.slice(0, 12)}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-semibold text-navy">
                    {log.action}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-600 max-w-xs truncate">
                    {JSON.stringify(log.details)}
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
