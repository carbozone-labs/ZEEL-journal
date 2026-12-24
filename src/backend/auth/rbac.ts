import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import type { UserRole } from "@prisma/client";
import { prisma } from "@backend/utils/prisma";
import { getSessionUser, type SessionUser } from "@backend/auth/auth";

export type Permission =
  | "DASHBOARD_VIEW"
  | "MANUSCRIPTS_MANAGE"
  | "REVIEWS_ASSIGN"
  | "DECISIONS_ISSUE"
  | "AUTHORS_VIEW"
  | "USERS_MANAGE"
  | "PUBLICATIONS_MANAGE"
  | "ISSUES_MANAGE"
  | "FINANCE_MANAGE"
  | "BOARD_MANAGE"
  | "CMS_MANAGE"
  | "SUBJECTS_MANAGE"
  | "INBOX_MANAGE"
  | "CERTIFICATES_MANAGE"
  | "ANALYTICS_VIEW"
  | "AUDIT_VIEW"
  | "SETTINGS_MANAGE";

export const ALL_PERMISSIONS: Permission[] = [
  "DASHBOARD_VIEW",
  "MANUSCRIPTS_MANAGE",
  "REVIEWS_ASSIGN",
  "DECISIONS_ISSUE",
  "AUTHORS_VIEW",
  "USERS_MANAGE",
  "PUBLICATIONS_MANAGE",
  "ISSUES_MANAGE",
  "FINANCE_MANAGE",
  "BOARD_MANAGE",
  "CMS_MANAGE",
  "SUBJECTS_MANAGE",
  "INBOX_MANAGE",
  "CERTIFICATES_MANAGE",
  "ANALYTICS_VIEW",
  "AUDIT_VIEW",
  "SETTINGS_MANAGE",
];

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  SUPER_ADMIN: [...ALL_PERMISSIONS],
  EDITOR_IN_CHIEF: [
    "DASHBOARD_VIEW",
    "MANUSCRIPTS_MANAGE",
    "REVIEWS_ASSIGN",
    "DECISIONS_ISSUE",
    "AUTHORS_VIEW",
    "PUBLICATIONS_MANAGE",
    "ISSUES_MANAGE",
    "FINANCE_MANAGE",
    "BOARD_MANAGE",
    "CMS_MANAGE",
    "SUBJECTS_MANAGE",
    "INBOX_MANAGE",
    "CERTIFICATES_MANAGE",
    "ANALYTICS_VIEW",
    "AUDIT_VIEW",
  ],
  EDITOR: [
    "DASHBOARD_VIEW",
    "MANUSCRIPTS_MANAGE",
    "REVIEWS_ASSIGN",
    "DECISIONS_ISSUE",
    "AUTHORS_VIEW",
    "PUBLICATIONS_MANAGE",
    "ISSUES_MANAGE",
    "BOARD_MANAGE",
    "INBOX_MANAGE",
    "CERTIFICATES_MANAGE",
    "ANALYTICS_VIEW",
  ],
  REVIEWER: [],
  FINANCE: [
    "DASHBOARD_VIEW",
    "FINANCE_MANAGE",
    "AUTHORS_VIEW",
    "ANALYTICS_VIEW",
  ],
  PUBLICATION: [
    "DASHBOARD_VIEW",
    "PUBLICATIONS_MANAGE",
    "ISSUES_MANAGE",
    "CERTIFICATES_MANAGE",
    "AUTHORS_VIEW",
  ],
  CONTENT: [
    "DASHBOARD_VIEW",
    "CMS_MANAGE",
    "SUBJECTS_MANAGE",
    "BOARD_MANAGE",
    "INBOX_MANAGE",
  ],
};

export function hasPermission(
  role: UserRole,
  permission: Permission,
  extraPermissions: string[] = []
): boolean {
  const base = ROLE_PERMISSIONS[role] ?? [];
  return base.includes(permission) || extraPermissions.includes(permission);
}

export function getPermissionsForRole(
  role: UserRole,
  extraPermissions: string[] = []
): Permission[] {
  const set = new Set<Permission>(ROLE_PERMISSIONS[role] ?? []);
  for (const p of extraPermissions) {
    if (ALL_PERMISSIONS.includes(p as Permission)) {
      set.add(p as Permission);
    }
  }
  return Array.from(set);
}

export async function requirePermission(
  permission: Permission
): Promise<{ user: SessionUser } | { errorResponse: NextResponse }> {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return {
      errorResponse: NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  let effectiveRole = sessionUser.role;
  let extraPermissions: string[] = [];

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: sessionUser.sub },
      select: { isActive: true, role: true, permissions: true },
    });

    if (dbUser) {
      if (!dbUser.isActive) {
        return {
          errorResponse: NextResponse.json(
            { success: false, message: "Account has been deactivated." },
            { status: 403 }
          ),
        };
      }
      effectiveRole = dbUser.role;
      extraPermissions = dbUser.permissions;
    }
  } catch {
    // If DB lookup fails in unit test without live DB, enforce session role
  }

  if (!hasPermission(effectiveRole, permission, extraPermissions)) {
    return {
      errorResponse: NextResponse.json(
        {
          success: false,
          message: `Forbidden: Missing required permission (${permission}).`,
        },
        { status: 403 }
      ),
    };
  }

  return {
    user: {
      ...sessionUser,
      role: effectiveRole,
    },
  };
}

export async function requirePagePermission(
  permission: Permission
): Promise<SessionUser> {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    redirect("/admin/login");
  }

  let effectiveRole = sessionUser.role;
  let extraPermissions: string[] = [];

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: sessionUser.sub },
      select: { isActive: true, role: true, permissions: true },
    });
    if (dbUser) {
      if (!dbUser.isActive) {
        redirect("/admin/login");
      }
      effectiveRole = dbUser.role;
      extraPermissions = dbUser.permissions;
    }
  } catch {
    // Fallback to session role if DB unavailable
  }

  if (effectiveRole === "REVIEWER") {
    redirect("/admin/reviews");
  }

  if (!hasPermission(effectiveRole, permission, extraPermissions)) {
    redirect("/admin");
  }

  return {
    ...sessionUser,
    role: effectiveRole,
  };
}
