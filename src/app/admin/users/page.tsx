import { prisma } from "@backend/utils/prisma";
import { requirePagePermission } from "@backend/auth/rbac";
import { UsersManagerClient } from "@frontend/components/admin/UsersManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  await requirePagePermission("USERS_MANAGE");

  const users = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      specialization: true,
      institution: true,
      isActive: true,
      lastLoginAt: true,
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-navy">
          Users, Reviewers &amp; Roles
        </h1>
        <p className="text-sm text-slate-600">
          Super Admin control over staff roles, reviewer accounts, and session
          revocation.
        </p>
      </div>

      <UsersManagerClient
        users={users.map((u) => ({
          ...u,
          lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
        }))}
      />
    </div>
  );
}
