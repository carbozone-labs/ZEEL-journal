import { prisma } from "@backend/utils/prisma";
import { requirePagePermission } from "@backend/auth/rbac";
import { EditorialBoardManagerClient } from "@frontend/components/admin/EditorialBoardManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminEditorialBoardPage() {
  await requirePagePermission("BOARD_MANAGE");

  const [members, applications] = await Promise.all([
    prisma.editorialBoardMember.findMany({
      orderBy: [{ boardRole: "asc" }, { displayOrder: "asc" }],
    }),
    prisma.editorialApplication.findMany({
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-navy">
          Editorial Board &amp; Applications
        </h1>
        <p className="text-sm text-slate-600">
          Review incoming board applications and manage active editorial board
          members.
        </p>
      </div>

      <EditorialBoardManagerClient
        members={members}
        applications={applications.map((a) => ({
          ...a,
          createdAt: a.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
