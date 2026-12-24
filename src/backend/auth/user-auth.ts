import { cookies, headers } from "next/headers";
import { authorAuth } from "@backend/auth/better-auth";
import {
  AUTHOR_COOKIE_PREFIX,
  getUserJwtSecret,
  signUserSessionToken,
  USER_COOKIE_NAME,
  verifyUserSessionToken,
  type AuthorSessionUser,
} from "@backend/auth/auth-edge";

export {
  AUTHOR_COOKIE_PREFIX,
  getUserJwtSecret,
  signUserSessionToken,
  USER_COOKIE_NAME,
  verifyUserSessionToken,
  type AuthorSessionUser,
};

export async function getUserSession(): Promise<AuthorSessionUser | null> {
  try {
    const hdrs = await headers();
    const betterSession = await authorAuth.api.getSession({ headers: hdrs });
    if (betterSession?.user) {
      const portal = String(
        (betterSession.user as { portal?: string }).portal || "author"
      );
      if (portal === "author") {
        return {
          sub: betterSession.user.id,
          email: betterSession.user.email,
          fullName: betterSession.user.name,
        };
      }
    }
  } catch {
    // Fall through to legacy cookie check if needed
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(USER_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyUserSessionToken(token);
}
