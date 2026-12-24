#!/usr/bin/env node
/**
 * Black-box isolation check for the two services.
 *
 *   WEB_URL=http://localhost:3000 ADMIN_URL=http://localhost:3001 npm run verify:modes
 *
 * Start both services first (npm run start:web / start:admin, or the dev scripts).
 * Needs no database: every check below is decided by the middleware.
 */
const WEB = (process.env.WEB_URL || "http://localhost:3000").replace(/\/$/, "");
const ADMIN = (process.env.ADMIN_URL || "http://localhost:3001").replace(/\/$/, "");
// Hostnames used for the cross-host checks (sent via X-Forwarded-Host).
const WEB_HOST = process.env.WEB_HOST || new URL(WEB).host;
const ADMIN_HOST = process.env.ADMIN_HOST || new URL(ADMIN).host;

let failed = 0;
const ok = (name) => console.log(`  ok   ${name}`);
const bad = (name, detail) => {
  failed += 1;
  console.log(`  FAIL ${name} -> ${detail}`);
};

async function hit(base, path, init = {}) {
  const res = await fetch(base + path, { redirect: "manual", ...init });
  const body = await res.text();
  return { status: res.status, headers: res.headers, body };
}

/**
 * Next.js normalises trailing/double slashes with a generic 308 BEFORE middleware
 * (identical for every path, e.g. /foo/ -> /foo). Follow those same-origin
 * normalisation hops, then require the final answer to be the hard 404.
 */
async function hitFollowingNormalisation(base, path, init) {
  let r = await hit(base, path, init);
  for (let i = 0; i < 3 && r.status === 308; i += 1) {
    const loc = r.headers.get("location") || "";
    const next = new URL(loc, base);
    if (/login/i.test(next.pathname)) return r; // would be a real leak
    r = await hit(base, next.pathname + next.search, init);
  }
  return r;
}

async function expectHard404(label, base, path, init) {
  const r = await hitFollowingNormalisation(base, path, init);
  const leaks = [];
  if (r.status !== 404) leaks.push(`status ${r.status}`);
  if (r.body.length > 0) leaks.push("non-empty body");
  if (r.headers.get("location")) leaks.push("location header");
  if (r.headers.get("set-cookie")) leaks.push("set-cookie header");
  leaks.length ? bad(label, leaks.join(", ")) : ok(label);
}

async function expectStatus(label, base, path, status, init) {
  const r = await hit(base, path, init);
  r.status === status ? ok(label) : bad(label, `expected ${status}, got ${r.status}`);
  return r;
}

console.log(`\nPUBLIC service  ${WEB}`);
for (const p of [
  "/admin", "/admin/", "/admin/login", "/admin/submissions/1", "/admin/x.png",
  "/api/admin/users", "/api/admin/login", "/api/reviewer/assignments",
  "/api/auth/admin/sign-in/email", "/%61dmin", "/%61dmin/login", "//admin",
  "/ADMIN", "/api/%61dmin/users", "/admin%2Flogin",
]) {
  await expectHard404(`404  ${p}`, WEB, p);
}
await expectHard404("404  POST /api/admin/login", WEB, "/api/admin/login", {
  method: "POST", headers: { "content-type": "application/json" }, body: "{}",
});
await expectHard404("404  admin hostname reaching public service", WEB, "/robots.txt", {
  headers: { "x-forwarded-host": ADMIN_HOST },
});
for (const p of ["/robots.txt", "/sitemap.xml"]) {
  const r = await hit(WEB, p);
  if (r.status !== 200) bad(`${p} reachable`, `status ${r.status}`);
  else if (/admin/i.test(r.body)) bad(`${p} has no admin reference`, "contains 'admin'");
  else ok(`${p} reachable, zero admin references`);
}
{
  const r = await hit(WEB, "/dashboard");
  const loc = r.headers.get("location") || "";
  r.status >= 300 && r.status < 400 && loc.includes("/login") && !/admin/i.test(loc)
    ? ok("/dashboard (no session) -> /login only")
    : bad("/dashboard (no session)", `${r.status} ${loc}`);
}
{
  const r = await hit(WEB, "/");
  if (r.status === 200) {
    /admin/i.test(r.body) ? bad("home HTML has no /admin", "found '/admin'") : ok("home HTML has zero /admin references");
  } else {
    console.log(`  skip home HTML scan (status ${r.status}; needs a reachable database)`);
  }
}
{
  const r = await hit(WEB, "/images/indexing/google.jpg");
  r.status === 200 ? ok("public image still served") : bad("public image still served", `status ${r.status}`);
  const t = await hit(WEB, "/templates/copyright-form.pdf");
  t.status === 200 ? ok("author form PDF still served") : bad("author form PDF still served", `status ${t.status}`);
  const a = await hit(WEB, "/published-articles/2026/Zeel Journal202616.pdf");
  a.status === 200 ? ok("published article PDF still served") : bad("published article PDF still served", `status ${a.status}`);
}

console.log(`\nADMIN service   ${ADMIN}`);
for (const p of [
  "/about", "/archives", "/archive", "/current-issue", "/article/abc", "/blogs",
  "/login", "/register", "/dashboard", "/submit-paper", "/sitemap.xml",
  "/api/submissions", "/api/user/login", "/api/webhooks/razorpay", "/api/oai",
  "/api/auth/orcid", "/api/auth/author/sign-in/email", "/api/contact",
  "/images/indexing/google.jpg", "/templates/copyright-form.pdf",
  "/published-articles/2026/Zeel Journal202616.pdf", "/special-issues/x.jpg",
  "/ABOUT", "//about", "/%61bout",
]) {
  await expectHard404(`404  ${p}`, ADMIN, p);
}
await expectHard404("404  public hostname reaching admin service", ADMIN, "/admin/login", {
  headers: { "x-forwarded-host": WEB_HOST },
});
{
  const r = await hit(ADMIN, "/");
  const loc = r.headers.get("location") || "";
  r.status >= 300 && r.status < 400 && /\/admin(\/login)?$/.test(new URL(loc, ADMIN).pathname)
    ? ok("/ redirects to /admin") : bad("/ redirects to /admin", `${r.status} ${loc}`);
}
{
  const r = await hit(ADMIN, "/admin");
  const loc = r.headers.get("location") || "";
  r.status >= 300 && r.status < 400 && loc.includes("/admin/login")
    ? ok("/admin (no session) -> /admin/login") : bad("/admin (no session)", `${r.status} ${loc}`);
}
await expectStatus("/api/admin/users (no session) -> 401", ADMIN, "/api/admin/users", 401);
await expectStatus("/api/reviewer/assignments (no session) -> 401", ADMIN, "/api/reviewer/assignments", 401);
await expectStatus("/api/notifications (no session) -> 401", ADMIN, "/api/notifications", 401);
await expectStatus("/api/payments/x/invoice (no session) -> 401", ADMIN, "/api/payments/x/invoice", 401);
{
  const r = await hit(ADMIN, "/robots.txt");
  r.status === 200 && /disallow:\s*\//i.test(r.body) ? ok("/robots.txt disallows all") : bad("/robots.txt disallows all", `${r.status} ${r.body}`);
  const h = await hit(ADMIN, "/admin/login");
  const rob = h.headers.get("x-robots-tag") || "";
  /noindex/i.test(rob) ? ok("admin responses carry X-Robots-Tag noindex") : bad("admin X-Robots-Tag", rob || "missing");
}
{
  const r = await hit(ADMIN, "/api/health");
  r.status !== 404 ? ok(`/api/health allowed (status ${r.status})`) : bad("/api/health allowed", "404");
}

// --- Forged credentials must NEVER open the console ---------------------------
{
  const forged = { cookie: "bjdd_admin.session_token=forged.value; admin_session=not.a.jwt" };
  for (const path of ["/admin", "/admin/users", "/admin/submissions", "/admin/settings"]) {
    for (const [label, extra] of [["", {}], [" (RSC fetch)", { rsc: "1" }]]) {
      const r = await hit(ADMIN, path, { headers: { ...forged, ...extra } });
      const loc = r.headers.get("location") || "";
      r.status >= 300 && r.status < 400 && loc.includes("/admin/login")
        ? ok(`forged cookie ${path}${label} -> /admin/login`)
        : bad(`forged cookie ${path}${label}`, `${r.status} ${loc}`);
    }
  }
  for (const path of [
    "/api/admin/users", "/api/admin/submissions", "/api/admin/articles/x/certificate",
    "/api/reviewer/assignments", "/api/notifications",
  ]) {
    const r = await hit(ADMIN, path, { headers: forged });
    r.status === 401 ? ok(`forged cookie ${path} -> 401`) : bad(`forged cookie ${path}`, `status ${r.status}`);
  }
}

console.log(failed ? `\n${failed} check(s) FAILED\n` : "\nAll isolation checks passed\n");
process.exit(failed ? 1 : 0);
