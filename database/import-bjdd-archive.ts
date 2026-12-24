/**
 * Idempotent import of the BJDD journal archive (Volumes 1-2, 9 issues, 100
 * articles) from `database/data/bjdd_archive_data.json` into the database, and
 * placement of the matching PDFs under `public/published-articles/<year>/`.
 *
 * Usage:
 *   npm run db:archive -- --dry-run                 # validate only, no writes
 *   npm run db:archive                              # import
 *   npm run db:archive -- --pdfs /path/to/pdfs      # PDFs from the backup zip
 *
 * Options:
 *   --dry-run           Validate the backup + PDFs; touch neither DB nor disk.
 *   --pdfs <dir>        Folder with the backup PDFs. Defaults (first that
 *                       exists): $BJDD_PDF_DIR, database/data/pdfs,
 *                       ./bjdd_complete_backup/pdfs. If none exists, PDFs that
 *                       are already inside public/published-articles/ are used.
 *   --data <file>       Alternative JSON (default database/data/bjdd_archive_data.json)
 *   --keep-demo         Do NOT remove the sample records created by prisma/seed.ts
 *   --keep-doi-keyword  Keep the DOI the scrape injected as keyword[0]
 *   --report <file>     Write a JSON report of what was imported/adjusted
 *
 * Safe to re-run: Volumes/Issues/Articles are upserted by their natural keys
 * (volume number, volume+issue number, paperId). Reader counters (viewCount /
 * downloadCount) are never reset.
 */
import fs from "fs";
import path from "path";
import { IssueType, PrismaClient } from "@prisma/client";
import {
  buildPlan,
  type ArchivePlan,
  type PlannedArticle,
  type RawArchive,
} from "./archive-plan";

const prisma = new PrismaClient();

/** Sample rows that prisma/seed.ts inserts; removed so they don't mix with real data. */
const DEMO_PAPER_IDS = [
  "JRN-2026-00001",
  "JRN-2026-00002",
  "JRN-2026-00003",
  "JRN-2025-00041",
  "JRN-2026-00028",
];
const DEMO_PDF_PLACEHOLDER = "/templates/copyright-form.pdf";

/** Seeded sample issue that does not exist in the real archive (V1 has issues 1-3). */
const DEMO_ONLY_ISSUES: { volumeNumber: number; issueNumber: number }[] = [
  { volumeNumber: 1, issueNumber: 5 },
];

/** Journal settings say submissions for the current issue close on this date. */
const CURRENT_ISSUE_DEADLINE = new Date("2026-12-25T23:59:59Z");

interface Args {
  dryRun: boolean;
  keepDemo: boolean;
  keepDoiKeyword: boolean;
  pdfs?: string;
  data: string;
  report?: string;
}

function parseArgs(argv: string[]): Args {
  const args: Args = {
    dryRun: false,
    keepDemo: false,
    keepDoiKeyword: false,
    data: path.join(process.cwd(), "database", "data", "bjdd_archive_data.json"),
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") args.dryRun = true;
    else if (a === "--keep-demo") args.keepDemo = true;
    else if (a === "--keep-doi-keyword") args.keepDoiKeyword = true;
    else if (a === "--pdfs") args.pdfs = argv[++i];
    else if (a === "--data") args.data = argv[++i];
    else if (a === "--report") args.report = argv[++i];
    else throw new Error(`Unknown argument: ${a}`);
  }
  return args;
}

function resolvePdfDir(explicit?: string): string | null {
  const candidates = [
    explicit,
    process.env.BJDD_PDF_DIR,
    path.join(process.cwd(), "database", "data", "pdfs"),
    path.join(process.cwd(), "bjdd_complete_backup", "pdfs"),
  ].filter((p): p is string => Boolean(p));
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isDirectory()) return path.resolve(c);
  }
  if (explicit) throw new Error(`--pdfs folder not found: ${explicit}`);
  return null;
}

/* ------------------------------------------------------------------ */
/* Steps                                                               */
/* ------------------------------------------------------------------ */

function placePdfs(plan: ArchivePlan, publicDir: string) {
  let copied = 0;
  let unchanged = 0;
  for (const art of plan.articles) {
    if (!art.sourcePdfPath || !art.destPdfRelative) continue;
    const dest = path.join(publicDir, art.destPdfRelative);
    if (path.resolve(art.sourcePdfPath) === path.resolve(dest)) {
      unchanged++;
      continue;
    }
    if (
      fs.existsSync(dest) &&
      fs.statSync(dest).size === fs.statSync(art.sourcePdfPath).size &&
      fs.readFileSync(dest).equals(fs.readFileSync(art.sourcePdfPath))
    ) {
      unchanged++;
      continue;
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(art.sourcePdfPath, dest);
    copied++;
  }
  return { copied, unchanged };
}

async function purgeDemoData(): Promise<string[]> {
  const log: string[] = [];

  const demo = await prisma.article.findMany({
    where: {
      paperId: { in: DEMO_PAPER_IDS },
      submissionId: null,
      publishedPdfUrl: DEMO_PDF_PLACEHOLDER,
    },
    select: { id: true, paperId: true },
  });
  for (const art of demo) {
    try {
      await prisma.article.delete({ where: { id: art.id } });
      log.push(`removed sample article ${art.paperId}`);
    } catch (err) {
      log.push(
        `could NOT remove sample article ${art.paperId}: ${(err as Error).message.split("\n").pop()}`
      );
    }
  }

  for (const key of DEMO_ONLY_ISSUES) {
    const issue = await prisma.issue.findFirst({
      where: { issueNumber: key.issueNumber, volume: { volumeNumber: key.volumeNumber } },
      include: { _count: { select: { articles: true } } },
    });
    if (issue && issue._count.articles === 0) {
      await prisma.issue.delete({ where: { id: issue.id } });
      log.push(
        `removed empty sample issue V${key.volumeNumber} I${key.issueNumber}`
      );
    }
  }
  return log;
}

async function upsertStructure(plan: ArchivePlan) {
  const volumeIds = new Map<number, string>();
  for (const v of plan.volumes) {
    const row = await prisma.volume.upsert({
      where: { volumeNumber: v.volumeNumber },
      update: { publicationYear: v.publicationYear, title: v.title },
      create: v,
    });
    volumeIds.set(v.volumeNumber, row.id);
  }

  const issueIds = new Map<string, string>();
  for (const i of plan.issues) {
    const volumeId = volumeIds.get(i.volumeNumber)!;
    const existing = await prisma.issue.findUnique({
      where: { volumeId_issueNumber: { volumeId, issueNumber: i.issueNumber } },
    });
    const data = {
      issueType: IssueType.REGULAR,
      periodLabel: i.periodLabel,
      publishedAt: i.publishedAt,
    };
    const row = existing
      ? await prisma.issue.update({
          where: { id: existing.id },
          data: {
            ...data,
            // keep a deadline someone already configured
            ...(i.isCurrent && !existing.submissionDeadline
              ? { submissionDeadline: CURRENT_ISSUE_DEADLINE }
              : {}),
          },
        })
      : await prisma.issue.create({
          data: {
            volumeId,
            issueNumber: i.issueNumber,
            ...data,
            isCurrentIssue: false,
            submissionDeadline: i.isCurrent ? CURRENT_ISSUE_DEADLINE : null,
          },
        });
    issueIds.set(`${i.volumeNumber}.${i.issueNumber}`, row.id);
  }
  return issueIds;
}

function articleData(art: PlannedArticle) {
  return {
    serialNumber: art.serialNumber,
    paperId: art.paperId,
    registrationId: art.registrationId,
    title: art.title,
    slug: art.slug,
    abstract: art.abstract,
    keywords: art.keywords,
    doi: art.doi,
    publishedPdfUrl: art.publishedPdfUrl,
    pageRange: art.pageRange,
    publishedAt: art.publishedAt,
  };
}

async function upsertArticles(plan: ArchivePlan, issueIds: Map<string, string>) {
  let created = 0;
  let updated = 0;
  for (const art of plan.articles) {
    const issueId = issueIds.get(`${art.volumeNumber}.${art.issueNumber}`)!;
    const authors = art.authors.map((a) => ({
      authorOrder: a.authorOrder,
      fullName: a.fullName,
      isCorresponding: a.isCorresponding,
      // Not present in the backup; the UI hides empty affiliations.
      designation: "",
      institution: "",
    }));

    const existing = await prisma.article.findUnique({
      where: { paperId: art.paperId },
      select: { id: true },
    });

    await prisma.article.upsert({
      where: { paperId: art.paperId },
      create: { ...articleData(art), issueId, authors: { create: authors } },
      update: {
        ...articleData(art),
        issueId,
        authors: { deleteMany: {}, create: authors },
      },
    });
    if (existing) updated++;
    else created++;
  }
  return { created, updated };
}

async function setCurrentIssue(plan: ArchivePlan, issueIds: Map<string, string>) {
  const current = plan.issues.find((i) => i.isCurrent)!;
  const currentId = issueIds.get(`${current.volumeNumber}.${current.issueNumber}`)!;
  await prisma.issue.updateMany({
    where: { isCurrentIssue: true, NOT: { id: currentId } },
    data: { isCurrentIssue: false },
  });
  await prisma.issue.update({ where: { id: currentId }, data: { isCurrentIssue: true } });
}

/** Post-import verification straight from the database + disk. */
async function verify(plan: ArchivePlan, publicDir: string): Promise<string[]> {
  const problems: string[] = [];

  const issues = await prisma.issue.findMany({
    include: { volume: true, _count: { select: { articles: true } } },
  });
  for (const pi of plan.issues) {
    const row = issues.find(
      (r) => r.volume.volumeNumber === pi.volumeNumber && r.issueNumber === pi.issueNumber
    );
    if (!row) problems.push(`Missing issue V${pi.volumeNumber} I${pi.issueNumber}`);
    else if (row._count.articles !== pi.expectedArticles)
      problems.push(
        `V${pi.volumeNumber} I${pi.issueNumber}: ${row._count.articles} articles in DB, expected ${pi.expectedArticles}`
      );
  }

  const currents = issues.filter((i) => i.isCurrentIssue);
  if (currents.length !== 1 || currents[0].volume.volumeNumber !== 2 || currents[0].issueNumber !== 6) {
    problems.push(
      `Current issue flag wrong: ${currents.map((c) => `V${c.volume.volumeNumber}I${c.issueNumber}`).join(", ") || "none"}`
    );
  }

  const arts = await prisma.article.findMany({
    where: { paperId: { in: plan.articles.map((a) => a.paperId) } },
    select: { paperId: true, publishedPdfUrl: true },
  });
  if (arts.length !== plan.articles.length)
    problems.push(`Article count ${arts.length} != planned ${plan.articles.length}`);
  for (const a of arts) {
    if (!a.publishedPdfUrl) continue;
    const file = path.join(publicDir, a.publishedPdfUrl.replace(/^\/+/, ""));
    if (!fs.existsSync(file)) problems.push(`${a.paperId}: PDF missing on disk (${a.publishedPdfUrl})`);
  }
  return problems;
}

/* ------------------------------------------------------------------ */

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const publicDir = path.join(process.cwd(), "public");
  const pdfDir = resolvePdfDir(args.pdfs);

  console.log(`BJDD archive import${args.dryRun ? " (DRY RUN)" : ""}`);
  console.log(`  data : ${args.data}`);
  console.log(`  pdfs : ${pdfDir ?? "(none - using files already in public/)"}`);

  const raw = JSON.parse(fs.readFileSync(args.data, "utf8")) as RawArchive;
  const plan = buildPlan(raw, {
    pdfDir,
    publicDir,
    keepDoiKeyword: args.keepDoiKeyword,
  });

  const withPdf = plan.articles.filter((a) => a.publishedPdfUrl).length;
  console.log(
    `\nPlan OK: ${plan.volumes.length} volumes, ${plan.issues.length} issues, ` +
      `${plan.articles.length} articles (${plan.articles.reduce((n, a) => n + a.authors.length, 0)} author rows), ` +
      `${withPdf} with PDF, ${plan.articles.length - withPdf} without.`
  );
  for (const i of plan.issues) {
    const n = plan.articles.filter(
      (a) => a.volumeNumber === i.volumeNumber && a.issueNumber === i.issueNumber
    ).length;
    console.log(
      `  Vol ${i.volumeNumber} Issue ${i.issueNumber}  ${i.periodLabel.padEnd(24)} ${String(n).padStart(2)} articles${i.isCurrent ? "  <- CURRENT" : ""}`
    );
  }
  const adjusted = plan.articles.filter((a) => a.adjustments.length);
  if (adjusted.length) {
    console.log("\nAdjustments applied to backup data (see ARTICLE_OVERRIDES):");
    for (const a of adjusted) console.log(`  ${a.paperId}: ${a.adjustments.join(" | ")}`);
  }
  if (plan.warnings.length) {
    console.log(`\nWarnings (${plan.warnings.length}):`);
    for (const w of plan.warnings) console.log(`  - ${w}`);
  }

  if (args.dryRun) {
    console.log("\nDry run complete. Nothing was written.");
    return;
  }

  const placed = placePdfs(plan, publicDir);
  console.log(`\nPDFs: ${placed.copied} copied, ${placed.unchanged} already in place.`);

  if (!args.keepDemo) {
    const log = await purgeDemoData();
    if (log.length) console.log("Sample data cleanup:\n  " + log.join("\n  "));
  }

  const issueIds = await upsertStructure(plan);
  const { created, updated } = await upsertArticles(plan, issueIds);
  await setCurrentIssue(plan, issueIds);
  console.log(`Articles: ${created} created, ${updated} updated.`);

  const problems = await verify(plan, publicDir);
  const [vols, iss, arts, auths] = await Promise.all([
    prisma.volume.count(),
    prisma.issue.count(),
    prisma.article.count(),
    prisma.articleAuthor.count(),
  ]);
  console.log(
    `\nDatabase now holds: ${vols} volumes, ${iss} issues, ${arts} articles, ${auths} article-author rows.`
  );

  if (args.report) {
    fs.writeFileSync(
      args.report,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          totals: { volumes: vols, issues: iss, articles: arts, authors: auths },
          articlesWithoutPdf: plan.articles.filter((a) => !a.publishedPdfUrl).map((a) => a.paperId),
          adjustments: adjusted.map((a) => ({ paperId: a.paperId, notes: a.adjustments })),
          warnings: plan.warnings,
          verificationProblems: problems,
        },
        null,
        2
      )
    );
    console.log(`Report written to ${args.report}`);
  }

  if (problems.length) {
    console.error("\nVERIFICATION FAILED:\n  - " + problems.join("\n  - "));
    process.exitCode = 1;
  } else {
    console.log("Verification passed: counts, current-issue flag and PDF files all check out.");
  }
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
