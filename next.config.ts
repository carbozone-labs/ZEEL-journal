import type { NextConfig } from "next";

/**
 * One codebase, two independently built/deployed services.
 *   APP_MODE=public -> bjddjournal.org        (build output: .next-web,   port 3000)
 *   APP_MODE=admin  -> admin.bjddjournal.org  (build output: .next-admin, port 3001)
 */
const isAdminMode =
  (process.env.APP_MODE || "").trim().toLowerCase() === "admin";

const r2PublicBase = process.env.R2_PUBLIC_BASE_URL
  ? (() => {
      try {
        return new URL(process.env.R2_PUBLIC_BASE_URL).origin;
      } catch {
        return "";
      }
    })()
  : "";

// Public service: author portal + Razorpay checkout + public article PDFs.
const publicCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://checkout.razorpay.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  `img-src 'self' data: blob: https://*.supabase.co https://*.r2.dev https://*.r2.cloudflarestorage.com ${r2PublicBase} https:`.trim(),
  `frame-src 'self' blob: https://checkout.razorpay.com https://api.razorpay.com https://*.supabase.co https://*.r2.dev https://*.r2.cloudflarestorage.com ${r2PublicBase}`.trim(),
  "object-src 'self' blob:",
  `connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com https://*.supabase.co https://*.r2.dev https://*.r2.cloudflarestorage.com ${r2PublicBase}`.trim(),
  "base-uri 'self'",
  "form-action 'self' https://api.razorpay.com",
  "frame-ancestors 'self'",
].join("; ");

// Admin service: no payment-checkout origins, never framed, never indexed.
const adminCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  `img-src 'self' data: blob: https://*.supabase.co https://*.r2.dev https://*.r2.cloudflarestorage.com ${r2PublicBase} https:`.trim(),
  `frame-src 'self' blob: https://*.supabase.co https://*.r2.dev https://*.r2.cloudflarestorage.com ${r2PublicBase}`.trim(),
  "object-src 'self' blob:",
  `connect-src 'self' https://*.supabase.co https://*.r2.dev https://*.r2.cloudflarestorage.com ${r2PublicBase}`.trim(),
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const commonSecurityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  // Separate build dirs let both services build and run side by side locally.
  distDir: isAdminMode ? ".next-admin" : ".next-web",
  output: "standalone",
  // storage.ts builds `process.cwd()/public/...` paths for its local-dev fallback,
  // which makes the file tracer copy the whole public/ folder (PDFs included)
  // into standalone output. Deployments copy public/ explicitly instead
  // (public service only), so keep it out of the traced bundle.
  outputFileTracingExcludes: {
    "*": ["./public/**/*"],
  },
  poweredByHeader: false,
  images: {
    // Public PDFs/images under /public are served as-is; no optimizer needed.
    unoptimized: true,
  },
  async redirects() {
    // Marketing/legacy URL redirects belong to the public site only. The admin
    // service answers "/" itself (middleware) and has no public URLs.
    if (isAdminMode) return [];
    return [
      { source: "/special-issues-conferences", destination: "/special-issues", permanent: false },
      { source: "/special-issues-conferences/:id", destination: "/special-issues/:id", permanent: false },
      { source: "/conferences", destination: "/special-issues", permanent: false },
      { source: "/conferences/:id", destination: "/special-issues/:id", permanent: false },
      { source: "/policy", destination: "/about#ethics-policy", permanent: true },
      { source: "/policies", destination: "/about#ethics-policy", permanent: true },
      { source: "/call-for-papers", destination: "/about#call-for-papers", permanent: true },
    ];
  },
  async headers() {
    if (isAdminMode) {
      return [
        {
          // Everything except Next's immutable /_next assets (keeps their caching).
          source: "/((?!_next/).*)",
          headers: [
            ...commonSecurityHeaders,
            { key: "Content-Security-Policy", value: adminCsp },
            { key: "X-Frame-Options", value: "DENY" },
            { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
            { key: "Cache-Control", value: "no-store" },
          ],
        },
      ];
    }

    return [
      {
        source: "/(.*)",
        headers: [
          ...commonSecurityHeaders,
          { key: "Content-Security-Policy", value: publicCsp },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
      // Published article PDFs / templates keep their previous behaviour:
      // same-origin framing (viewer) and long-lived caching.
      {
        source: "/published-articles/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
        ],
      },
    ];
  },
};

export default nextConfig;
