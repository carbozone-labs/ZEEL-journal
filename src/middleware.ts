import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import {
  ADMIN_COOKIE_PREFIX,
  AUTHOR_COOKIE_PREFIX,
  SESSION_COOKIE_NAME,
  USER_COOKIE_NAME,
  verifySessionToken,
  verifyUserSessionToken,
} from "@backend/auth/auth-edge";
import {
  isAllowedOnAdminApp,
  isBlockedOnPublicApp,
  normalizePathname,
  resolveAppMode,
} from "@backend/utils/app-mode";

const EDITOR_ONLY_API_PREFIXES = ["/api/admin/issues", "/api/admin/cms"];
const EDITOR_ONLY_PAGE_PREFIXES = ["/admin/issues", "/admin/cms"];
const ALLOWED_ADMIN_ROLES = new Set([
  "SUPER_ADMIN",
  "EDITOR_IN_CHIEF",
  "EDITOR",
  "REVIEWER",
  "FINANCE",
  "PUBLICATION",
  "CONTENT",
]);
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function isValidSameOrigin(request: NextRequest): boolean {
  if (!MUTATING_METHODS.has(request.method)) return true;

  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return true;

  try {
    const originHost = new URL(origin).host;
    const forwardedHost = (request.headers.get("x-forwarded-host") || "")
      .split(",")[0]
      .trim();
    return originHost === host || (!!forwardedHost && originHost === forwardedHost);
  } catch {
    return false;
  }
}

/**
 * Empty-body 404. Intentionally identical for every blocked route so nothing
 * about the other service (login form, redirect, header) is revealed.
 */
function hardNotFound(): NextResponse {
  return new NextResponse(null, {
    status: 404,
    headers: {
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "Cache-Control": "no-store",
    },
  });
}

/**
 * `getSessionCookie` only proves a cookie NAME exists - anyone can set one by
 * hand. Ask the admin Better Auth endpoint (same service, Node runtime) whether
 * the cookie maps to a real, unexpired session of an admin-portal role.
 * Fails closed: any error means "not signed in".
 */
async function hasValidBetterAdminSession(request: NextRequest): Promise<boolean> {
  const cookie = request.headers.get("cookie");
  if (!cookie) return false;
  try {
    const base = process.env.INTERNAL_APP_URL || request.nextUrl.origin;
    const res = await fetch(new URL("/api/auth/admin/get-session", base), {
      headers: { cookie },
      cache: "no-store",
    });
    if (!res.ok) return false;
    const data = (await res.json().catch(() => null)) as {
      session?: unknown;
      user?: { id?: string; role?: string };
    } | null;
    if (!data?.session || !data.user?.id) return false;
    if (data.user.role !== undefined && !ALLOWED_ADMIN_ROLES.has(data.user.role)) {
      return false; // e.g. an AUTHOR account that signed in via the admin endpoint
    }
    return true;
  } catch {
    return false;
  }
}

/** Forward the request, telling server components which normalised path was asked. */
function passThrough(request: NextRequest, pathname: string): NextResponse {
  const headers = new Headers(request.headers);
  headers.set("x-bjdd-pathname", pathname);
  return NextResponse.next({ request: { headers } });
}

async function hasAuthorSession(request: NextRequest): Promise<boolean> {
  const betterAuthorCookie = getSessionCookie(request, {
    cookiePrefix: AUTHOR_COOKIE_PREFIX,
  });
  if (betterAuthorCookie) return true;
  const userToken = request.cookies.get(USER_COOKIE_NAME)?.value;
  return userToken ? Boolean(await verifyUserSessionToken(userToken)) : false;
}

export async function middleware(request: NextRequest) {
  const rawPath = request.nextUrl.pathname;
  const pathname = normalizePathname(rawPath);
  const { mode, hostMismatch } = resolveAppMode(request.headers);

  // Admin route chunks must not be downloadable from the public service.
  if (pathname.startsWith("/_next/")) {
    return mode === "public" && /\/chunks\/app\/(api\/)?admin(\/|-)/.test(pathname)
      ? hardNotFound()
      : NextResponse.next();
  }

  // Strict host isolation: a request that reaches this service through the
  // other service's hostname is never served.
  if (hostMismatch) return hardNotFound();

  if (pathname.startsWith("/api/") && !isValidSameOrigin(request)) {
    return NextResponse.json(
      { success: false, message: "CSRF origin check failed." },
      { status: 403 }
    );
  }

  /* ------------------------------------------------------------------ */
  /* PUBLIC SERVICE (APP_MODE=public)                                    */
  /* ------------------------------------------------------------------ */
  if (mode === "public") {
    // No login redirect, no login form, no hint that an admin panel exists.
    if (isBlockedOnPublicApp(pathname)) return hardNotFound();

    if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
      if (!(await hasAuthorSession(request))) {
        const loginUrl = request.nextUrl.clone();
        loginUrl.pathname = "/login";
        loginUrl.search = "";
        loginUrl.searchParams.set("next", rawPath);
        return NextResponse.redirect(loginUrl);
      }
      return NextResponse.next();
    }

    if (
      pathname.startsWith("/api/user/") &&
      pathname !== "/api/user/login" &&
      pathname !== "/api/user/register" &&
      pathname !== "/api/user/logout"
    ) {
      if (!(await hasAuthorSession(request))) {
        return NextResponse.json(
          { success: false, message: "Author authentication required." },
          { status: 401 }
        );
      }
    }

    return NextResponse.next();
  }

  /* ------------------------------------------------------------------ */
  /* ADMIN SERVICE (APP_MODE=admin)                                      */
  /* ------------------------------------------------------------------ */
  if (!isAllowedOnAdminApp(pathname)) return hardNotFound();

  if (pathname === "/") {
    const adminHome = request.nextUrl.clone();
    adminHome.pathname = "/admin";
    adminHome.search = "";
    return NextResponse.redirect(adminHome);
  }

  if (
    pathname === "/admin/login" ||
    pathname === "/api/admin/login" ||
    pathname === "/api/admin/logout" ||
    pathname === "/api/auth/admin" ||
    pathname.startsWith("/api/auth/admin/") ||
    pathname === "/api/health" ||
    pathname.startsWith("/api/health/") ||
    pathname === "/robots.txt"
  ) {
    return passThrough(request, pathname);
  }

  const isAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  const isAdminApi =
    pathname.startsWith("/api/admin") ||
    pathname.startsWith("/api/reviewer") ||
    pathname.startsWith("/api/notifications") ||
    /^\/api\/payments\/[^/]+\/invoice$/.test(pathname);

  if (!isAdminPage && !isAdminApi) {
    return hardNotFound();
  }

  const betterAdminCookie = getSessionCookie(request, {
    cookiePrefix: ADMIN_COOKIE_PREFIX,
  });
  const betterAdminValid = betterAdminCookie
    ? await hasValidBetterAdminSession(request)
    : false;
  const adminToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const legacyAdminSession = adminToken
    ? await verifySessionToken(adminToken)
    : null;

  if (!betterAdminValid && !legacyAdminSession) {
    if (isAdminApi) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/admin/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", rawPath);
    return NextResponse.redirect(loginUrl);
  }

  if (legacyAdminSession) {
    if (!ALLOWED_ADMIN_ROLES.has(legacyAdminSession.role)) {
      if (isAdminApi) {
        return NextResponse.json(
          { success: false, message: "Forbidden" },
          { status: 403 }
        );
      }
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/admin/login";
      loginUrl.search = "";
      return NextResponse.redirect(loginUrl);
    }

    if (legacyAdminSession.role === "REVIEWER") {
      const blockedPage = EDITOR_ONLY_PAGE_PREFIXES.some((p) =>
        pathname.startsWith(p)
      );
      const blockedApi =
        EDITOR_ONLY_API_PREFIXES.some((p) => pathname.startsWith(p)) ||
        pathname.startsWith("/api/admin/articles") ||
        /\/api\/admin\/submissions\/[^/]+\/(assign|status|payment|publish)$/.test(
          pathname
        );

      if (blockedApi) {
        return NextResponse.json(
          { success: false, message: "Forbidden for Reviewer role." },
          { status: 403 }
        );
      }

      if (blockedPage) {
        const reviews = request.nextUrl.clone();
        reviews.pathname = "/admin/reviews";
        reviews.search = "";
        return NextResponse.redirect(reviews);
      }
    }
  }

  return passThrough(request, pathname);
}

/**
 * Run on everything except Next's own `/_next/*` build/dev assets (static chunks,
 * image optimizer, HMR socket). Public static
 * files (images, PDFs, templates) deliberately DO pass through the middleware so
 * the admin service can refuse to serve them and so a crafted suffix such as
 * `/admin/x.png` can never bypass the mode checks.
 */
export const config = {
  matcher: [
    "/((?!_next/|favicon.ico).*)",
    // Admin route chunks only (the rest of /_next stays untouched).
    "/_next/static/chunks/app/admin/:path*",
    "/_next/static/chunks/app/admin-:path*",
  ],
};
