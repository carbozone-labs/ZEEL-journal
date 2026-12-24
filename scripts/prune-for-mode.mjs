#!/usr/bin/env node
/**
 * Physically removes the OTHER service's routes from the source tree so a
 * deployable image contains only its own code.
 *
 *   node scripts/prune-for-mode.mjs public            # used by Dockerfile.web
 *   node scripts/prune-for-mode.mjs admin             # used by Dockerfile.admin
 *   node scripts/prune-for-mode.mjs admin --dry-run   # list what would go
 *
 * DESTRUCTIVE: run it only on a throw-away build copy (the Docker builder
 * stage). It is intentionally NOT wired to any npm script. Without pruning the
 * middleware still returns a hard 404 for the other service's URLs; pruning
 * additionally keeps that code out of the build output.
 */
import fs from "node:fs";
import path from "node:path";

const mode = process.argv[2];
const dryRun = process.argv.includes("--dry-run");
if (mode !== "public" && mode !== "admin") {
  console.error("usage: node scripts/prune-for-mode.mjs <public|admin> [--dry-run]");
  process.exit(2);
}

const root = process.cwd();
const app = "src/app";

const REMOVE = {
  public: [
    `${app}/admin`,
    `${app}/api/admin`,
    `${app}/api/reviewer`,
    "src/frontend/components/admin",
  ],
  admin: [
    ...[
      "about", "archive", "archives", "article", "authors", "blogs", "contact",
      "current-issue", "dashboard", "editorial-board", "faqs", "login",
      "register", "special-issues", "submit-paper", "verify-certificate",
    ].map((d) => `${app}/${d}`),
    `${app}/sitemap.ts`,
    ...[
      "user", "submissions", "articles", "editorial-apply", "contact",
      "webhooks", "visitors", "oai", "captcha",
    ].map((d) => `${app}/api/${d}`),
    `${app}/api/auth/orcid`,
  ],
};

for (const rel of REMOVE[mode]) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) {
    console.log(`  skip   ${rel} (not present)`);
    continue;
  }
  console.log(`  ${dryRun ? "would remove" : "remove"} ${rel}`);
  if (!dryRun) fs.rmSync(abs, { recursive: true, force: true });
}

if (mode === "admin") {
  // "/" on the admin service just forwards to the console.
  const home = path.join(root, `${app}/page.tsx`);
  console.log(`  ${dryRun ? "would replace" : "replace"} ${app}/page.tsx with redirect`);
  if (!dryRun) {
    fs.writeFileSync(
      home,
      'import { redirect } from "next/navigation";\n\nexport default function Home() {\n  redirect("/admin");\n}\n'
    );
  }
}

console.log(`prune(${mode}) ${dryRun ? "dry-run " : ""}done`);
