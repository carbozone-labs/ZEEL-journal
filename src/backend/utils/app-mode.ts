/**
 * APP_MODE / host isolation helpers.
 *
 * This module is Edge-runtime safe (no Node-only imports) so it can be used by
 * `src/middleware.ts`, server components, and `next.config.ts`-adjacent code.
 *
 * One codebase, two independently deployed services:
 *   - APP_MODE=public -> bjddjournal.org        (localhost:3000)
 *   - APP_MODE=admin  -> admin.bjddjournal.org  (localhost:3001)
 *
 * An explicit APP_MODE always wins. Host/subdomain detection is only a fallback
 * for setups where APP_MODE is unset, and a host that clearly belongs to the
 * *other* service is rejected when APP_MODE is set (strict isolation).
 */

export type AppMode = "public" | "admin";

export const ADMIN_DEV_PORT = "3001";

/** Read APP_MODE from the environment. Returns null when unset/invalid. */
export function getConfiguredAppMode(): AppMode | null {
  const raw = (process.env.APP_MODE || "").trim().toLowerCase();
  if (raw === "admin") return "admin";
  if (raw === "public" || raw === "web") return "public";
  return null;
}

function hostOf(url: string | undefined): string {
  if (!url) return "";
  try {
    return new URL(url).host.toLowerCase();
  } catch {
    return "";
  }
}

function stripWww(host: string): string {
  return host.startsWith("www.") ? host.slice(4) : host;
}

/** All host values a request may carry (Host + first X-Forwarded-Host). */
export function getRequestHosts(headers: {
  get(name: string): string | null;
}): string[] {
  const hosts = new Set<string>();
  const host = (headers.get("host") || "").trim().toLowerCase();
  const forwarded = (headers.get("x-forwarded-host") || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  if (host) hosts.add(host);
  if (forwarded) hosts.add(forwarded);
  return Array.from(hosts);
}

/** True when `host` is an admin host (ADMIN_APP_URL, `admin.*`, or localhost:3001). */
export function isAdminHost(host: string): boolean {
  const h = host.toLowerCase();
  const adminHost = hostOf(process.env.ADMIN_APP_URL);
  if (adminHost && h === adminHost) return true;
  if (h.startsWith("admin.")) return true;
  const isLocal =
    h.startsWith("localhost:") ||
    h.startsWith("127.0.0.1:") ||
    h.startsWith("[::1]:");
  return isLocal && h.endsWith(`:${ADMIN_DEV_PORT}`);
}

/** True when `host` is the public site host (NEXT_PUBLIC_SITE_URL, with/without www). */
export function isPublicSiteHost(host: string): boolean {
  const publicHost = hostOf(process.env.NEXT_PUBLIC_SITE_URL);
  if (!publicHost) return false;
  if (isAdminHost(publicHost)) return false; // misconfigured: same host for both
  return stripWww(host.toLowerCase()) === stripWww(publicHost);
}

export interface ModeResolution {
  mode: AppMode;
  /** true when the request host belongs to the other service (-> hard 404). */
  hostMismatch: boolean;
}

/**
 * Decide which mode this process serves for a request.
 * Explicit APP_MODE wins; otherwise fall back to the request host.
 */
export function resolveAppMode(headers: {
  get(name: string): string | null;
}): ModeResolution {
  const hosts = getRequestHosts(headers);
  const configured = getConfiguredAppMode();

  if (configured === "public") {
    return { mode: "public", hostMismatch: hosts.some(isAdminHost) };
  }
  if (configured === "admin") {
    return { mode: "admin", hostMismatch: hosts.some(isPublicSiteHost) };
  }
  return {
    mode: hosts.some(isAdminHost) ? "admin" : "public",
    hostMismatch: false,
  };
}

/**
 * Normalise a pathname before any allow/deny decision so encoded or
 * doubled-slash variants (`/%61dmin`, `//admin`, `/ADMIN/`) cannot sneak past.
 */
export function normalizePathname(pathname: string): string {
  let p = pathname;
  for (let i = 0; i < 3; i += 1) {
    try {
      const decoded = decodeURIComponent(p);
      if (decoded === p) break;
      p = decoded;
    } catch {
      break; // malformed escape; keep what we have
    }
  }
  p = p.replace(/\\/g, "/").replace(/\/{2,}/g, "/").toLowerCase();
  if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  return p || "/";
}

function matchesPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

/** Paths that must never exist on the public service. */
const PUBLIC_BLOCKED_PREFIXES = [
  "/admin",
  "/api/admin",
  "/api/reviewer",
  "/api/auth/admin",
] as const;

export function isBlockedOnPublicApp(normalizedPath: string): boolean {
  return PUBLIC_BLOCKED_PREFIXES.some((p) => matchesPrefix(normalizedPath, p));
}

/** Allow-list for the admin service; everything else is a hard 404. */
export function isAllowedOnAdminApp(normalizedPath: string): boolean {
  if (normalizedPath === "/") return true; // redirected to /admin
  if (matchesPrefix(normalizedPath, "/admin")) return true;
  if (matchesPrefix(normalizedPath, "/api/admin")) return true;
  if (matchesPrefix(normalizedPath, "/api/reviewer")) return true;
  if (matchesPrefix(normalizedPath, "/api/auth/admin")) return true;
  if (matchesPrefix(normalizedPath, "/api/health")) return true;
  if (matchesPrefix(normalizedPath, "/api/notifications")) return true;
  if (/^\/api\/payments\/[^/]+\/invoice$/.test(normalizedPath)) return true;
  if (normalizedPath === "/robots.txt") return true; // disallow-all
  return false;
}
