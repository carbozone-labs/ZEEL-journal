import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import type { UserRole } from "@prisma/client";
import { adminAuth } from "@backend/auth/better-auth";
import {
  ADMIN_COOKIE_PREFIX,
  getJwtSecret,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
  type SessionUser,
} from "@backend/auth/auth-edge";

export {
  ADMIN_COOKIE_PREFIX,
  getJwtSecret,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
  type SessionUser,
};

const VALID_ADMIN_ROLES = new Set<string>([
  "SUPER_ADMIN",
  "EDITOR_IN_CHIEF",
  "EDITOR",
  "REVIEWER",
  "FINANCE",
  "PUBLICATION",
  "CONTENT",
]);

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const hdrs = await headers();
    const betterSession = await adminAuth.api.getSession({ headers: hdrs });
    if (betterSession?.user) {
      const role = String(
        (betterSession.user as { role?: string }).role || ""
      );
      if (VALID_ADMIN_ROLES.has(role)) {
        return {
          sub: betterSession.user.id,
          email: betterSession.user.email,
          fullName: betterSession.user.name,
          role: role as UserRole,
        };
      }
    }
  } catch {
    // Fall through to legacy cookie check if needed
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function requireApiSession(
  allowedRoles?: UserRole[]
): Promise<{ user: SessionUser } | { errorResponse: NextResponse }> {
  const user = await getSessionUser();
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      errorResponse: NextResponse.json(
        { success: false, message: "Insufficient permissions." },
        { status: 403 }
      ),
    };
  }

  return { user };
}

export const EDITOR_ROLES: UserRole[] = [
  "SUPER_ADMIN",
  "EDITOR_IN_CHIEF",
  "EDITOR",
];
