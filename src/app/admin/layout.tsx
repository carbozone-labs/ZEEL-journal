import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@backend/auth/auth";
import { getRequestAppMode } from "@backend/utils/app-mode-server";
import { getPermissionsForRole } from "@backend/auth/rbac";
import { prisma } from "@backend/utils/prisma";
import { AdminSidebar } from "@frontend/components/admin/AdminSidebar";
import { AdminTopBannerHost } from "@frontend/components/admin/AdminTopBannerHost";
import { NotificationBell } from "@frontend/components/notifications/NotificationBell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Defense in depth: the middleware already 404s /admin on the public service.
  if ((await getRequestAppMode()) !== "admin") notFound();

  const user = await getSessionUser();
  const path = (await headers()).get("x-bjdd-pathname") || "";
  const isLoginPage = path === "/admin/login";

  if (!user) {
    // Only the login page may render without a validated session (fail closed).
    if (!isLoginPage) {
      redirect(`/admin/login?next=${encodeURIComponent(path || "/admin")}`);
    }
    return (
      <div className="min-h-screen flex items-center justify-center ambient-mesh-bg px-4">
        {children}
      </div>
    );
  }

  // Already signed in: never show the login form inside the admin shell.
  if (isLoginPage) redirect("/admin");

  let extraPermissions: string[] = [];
  let effectiveRole = user.role;
  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.sub },
      select: { role: true, permissions: true },
    });
    if (dbUser) {
      effectiveRole = dbUser.role;
      extraPermissions = dbUser.permissions;
    }
  } catch {
    // Fallback to session role
  }

  const permissions = getPermissionsForRole(effectiveRole, extraPermissions);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface text-base">
      <AdminSidebar
        user={{ ...user, role: effectiveRole }}
        permissions={permissions}
      />
      <div className="flex-1 min-w-0 p-3 sm:p-8 overflow-x-hidden transition-all duration-300 ease-out">
        <AdminTopBannerHost />
        <div className="sticky top-2 z-30 flex items-center justify-between gap-4 mb-5 px-4 py-2.5 rounded-xl bg-white/90 backdrop-blur-md border border-slate-200/80 shadow-sm transition-all duration-300">
          <span className="text-xs sm:text-sm font-semibold text-navy">
            Role: <span className="text-gold-700 uppercase">{effectiveRole.replace(/_/g, " ")}</span> • Active Permissions: {permissions.length}
          </span>
          <NotificationBell portal="staff" variant="light" />
        </div>
        <div className="animate-liquid-page-in">{children}</div>
      </div>
    </div>
  );
}
