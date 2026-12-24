/**
 * Idempotent import of the Special Issues & Conferences (3 issues, 24 papers)
 * from database/data/bjdd_special_issues.json, plus placement of their banners
 * and PDFs under public/.
 *
 *   npm run db:special-issues -- --dry-run                       # validate only
 *   npm run db:special-issues -- --backup /path/to/unzipped/bjdd_special_issues_backup
 *
 * Options
 *   --dry-run          Validate data + files; touch neither DB nor disk.
 *   --backup <dir>     Folder containing banners/ and pdfs/ (the unzipped backup).
 *                      Defaults: $BJDD_SPECIAL_DIR, ./bjdd_special_issues_backup.
 *                      If absent, files already inside public/ are used.
 *   --report <file>    Write a JSON report.
 *
 * Special issues are stored as Issue rows (issueType SPECIAL_CONFERENCE) in
 * Volume 2 with internal numbers 7-9, so papers behave like every other article.
 * Existing regular issues/articles are never modified; any collision aborts.
 */
import fs from "fs";
import path from "path";
import { IssueType, PrismaClient } from "@prisma/client";
import {
  SPECIAL_ISSUE_VOLUME,
  buildSpecialIssuesPlan,
  type PdfExtract,
  type RawSpecialIssue,
  type SpecialIssuesPlan,
} from "./special-issues-plan";

const prisma = new PrismaClient();

interface Args {
  dryRun: boolean;
  backup?: string;
  report?: string;
}

function parseArgs(argv: string[]): Args {
  const a: Args = { dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--dry-run") a.dryRun = true;
    else if (argv[i] === "--backup") a.backup = argv[++i];
    else if (argv[i] === "--report") a.report = argv[++i];
    else throw new Error(`Unknown argument: ${argv[i]}`);
  }
  return a;
}

function resolveBackup(explicit?: string): string | null {
  for (const c of [
    explicit,
    process.env.BJDD_SPECIAL_DIR,
    path.join(process.cwd(), "bjdd_special_issues_backup"),
  ]) {
    if (c && fs.existsSync(c) && fs.statSync(c).isDirectory()) return path.resolve(c);
  }
  if (explicit) throw new Error(`--backup folder not found: ${explicit}`);
  return null;
}

function copyIfDifferent(src: string, dest: string): boolean {
  if (path.resolve(src) === path.resolve(dest)) return false;
  if (fs.existsSync(dest) && fs.readFileSync(dest).equals(fs.readFileSync(src))) return false;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  return true;
}

function placeFiles(plan: SpecialIssuesPlan, publicDir: string) {
  let banners = 0;
  let pdfs = 0;
  for (const i of plan.issues) {
    if (copyIfDifferent(i.bannerSourcePath, path.join(publicDir, i.bannerDestRelative))) banners++;
  }
  for (const a of plan.articles) {
    if (copyIfDifferent(a.sourcePdfPath, path.join(publicDir, a.destPdfRelative))) pdfs++;
  }
  return { banners, pdfs };
}

async function writeToDatabase(plan: SpecialIssuesPlan) {
  const volume = await prisma.volume.upsert({
    where: { volumeNumber: SPECIAL_ISSUE_VOLUME.volumeNumber },
    update: {},
    create: {
      volumeNumber: SPECIAL_ISSUE_VOLUME.volumeNumber,
      publicationYear: SPECIAL_ISSUE_VOLUME.publicationYear,
      title: `Volume ${SPECIAL_ISSUE_VOLUME.volumeNumber} (${SPECIAL_ISSUE_VOLUME.publicationYear})`,
    },
  });

  // ---- Conflict checks (abort before writing anything) ----------------
  const problems: string[] = [];
  for (const i of plan.issues) {
    const clash = await prisma.issue.findUnique({
      where: { volumeId_issueNumber: { volumeId: volume.id, issueNumber: i.meta.issueNumber } },
      include: { _count: { select: { articles: true } } },
    });
    if (clash && clash.slug !== i.meta.slug) {
      problems.push(
        `Vol ${volume.volumeNumber} Issue ${i.meta.issueNumber} already exists (${clash.issueType}, ${clash._count.articles} articles) and is not "${i.meta.slug}".`
      );
    }
    const slugOwner = await prisma.issue.findUnique({ where: { slug: i.meta.slug } });
    if (slugOwner && slugOwner.issueNumber !== i.meta.issueNumber) {
      problems.push(`Issue slug "${i.meta.slug}" is already used by another issue.`);
    }
  }
  const existing = await prisma.article.findMany({
    where: { paperId: { in: plan.articles.map((a) => a.paperId) } },
    select: { paperId: true, issue: { select: { slug: true, issueType: true } } },
  });
  const ourSlugs = new Set(plan.issues.map((i) => i.meta.slug));
  for (const e of existing) {
    if (!e.issue.slug || !ourSlugs.has(e.issue.slug)) {
      problems.push(`Paper ID ${e.paperId} already belongs to a different issue; refusing to overwrite.`);
    }
  }
  const slugClash = await prisma.article.findMany({
    where: { slug: { in: plan.articles.map((a) => a.slug) }, paperId: { notIn: plan.articles.map((a) => a.paperId) } },
    select: { slug: true, paperId: true },
  });
  for (const s of slugClash) problems.push(`Article slug "${s.slug}" is used by ${s.paperId}.`);
  if (problems.length) throw new Error("Import aborted, nothing written:\n - " + problems.join("\n - "));

  // ---- Upserts --------------------------------------------------------
  const issueIds = new Map<string, string>();
  for (const i of plan.issues) {
    const data = {
      issueType: IssueType.SPECIAL_CONFERENCE,
      periodLabel: i.meta.periodLabel,
      coverImageUrl: i.coverImageUrl,
      publishedAt: i.eventDate,
      slug: i.meta.slug,
      title: i.meta.title,
      organizer: i.meta.organizer,
      eventDate: i.eventDate,
      description: i.meta.description,
    };
    const row = await prisma.issue.upsert({
      where: { volumeId_issueNumber: { volumeId: volume.id, issueNumber: i.meta.issueNumber } },
      update: data,
      create: { ...data, volumeId: volume.id, issueNumber: i.meta.issueNumber, isCurrentIssue: false },
    });
    issueIds.set(i.rawIssueId, row.id);
  }

  let created = 0;
  let updated = 0;
  for (const a of plan.articles) {
    const issueId = issueIds.get(a.rawIssueId)!;
    const authors = a.authors.map((x) => ({
      authorOrder: x.authorOrder,
      fullName: x.fullName,
      isCorresponding: false,
      designation: "",
      institution: "",
    }));
    const data = {
      serialNumber: a.serialNumber,
      paperId: a.paperId,
      registrationId: a.registrationId,
      title: a.title,
      slug: a.slug,
      abstract: a.abstract,
      keywords: a.keywords,
      doi: a.doi,
      publishedPdfUrl: a.publishedPdfUrl,
      pageRange: a.pageRange,
      publishedAt: a.publishedAt,
    };
    const had = await prisma.article.findUnique({ where: { paperId: a.paperId }, select: { id: true } });
    await prisma.article.upsert({
      where: { paperId: a.paperId },
      create: { ...data, issueId, authors: { create: authors } },
      update: { ...data, issueId, authors: { deleteMany: {}, create: authors } },
    });
    if (had) updated++;
    else created++;
  }
  return { created, updated };
}

async function verify(plan: SpecialIssuesPlan, publicDir: string): Promise<string[]> {
  const problems: string[] = [];
  for (const i of plan.issues) {
    const row = await prisma.issue.findUnique({
      where: { slug: i.meta.slug },
      include: { _count: { select: { articles: true } } },
    });
    if (!row) {
      problems.push(`Missing issue ${i.meta.slug}`);
      continue;
    }
    if (row._count.articles !== i.expectedArticles) {
      problems.push(`${i.meta.slug}: ${row._count.articles} articles, expected ${i.expectedArticles}`);
    }
    if (row.isCurrentIssue) problems.push(`${i.meta.slug} must not be the current issue`);
    if (!row.coverImageUrl || !fs.existsSync(path.join(publicDir, row.coverImageUrl))) {
      problems.push(`${i.meta.slug}: banner file missing (${row.coverImageUrl})`);
    }
  }
  const arts = await prisma.article.findMany({
    where: { paperId: { in: plan.articles.map((a) => a.paperId) } },
    select: { paperId: true, publishedPdfUrl: true },
  });
  if (arts.length !== plan.articles.length) problems.push(`Article count ${arts.length} != ${plan.articles.length}`);
  for (const a of arts) {
    if (!fs.existsSync(path.join(publicDir, a.publishedPdfUrl))) problems.push(`${a.paperId}: PDF missing on disk`);
  }
  return problems;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const publicDir = path.join(process.cwd(), "public");
  const backup = resolveBackup(args.backup);
  const dataDir = path.join(process.cwd(), "database", "data");

  console.log(`Special issues import${args.dryRun ? " (DRY RUN)" : ""}`);
  console.log(`  files: ${backup ?? "(none - using files already in public/)"}`);

  const raw = JSON.parse(fs.readFileSync(path.join(dataDir, "bjdd_special_issues.json"), "utf8")) as RawSpecialIssue[];
  const extract = JSON.parse(
    fs.readFileSync(path.join(dataDir, "special_issues_pdf_extract.json"), "utf8")
  ) as PdfExtract;

  const plan = buildSpecialIssuesPlan(raw, extract, {
    pdfDir: backup ? path.join(backup, "pdfs") : null,
    bannerDir: backup ? path.join(backup, "banners") : null,
    publicDir,
  });

  console.log(`\nPlan OK: ${plan.issues.length} special issues / conferences, ${plan.articles.length} articles`);
  for (const i of plan.issues) {
    const n = plan.articles.filter((a) => a.rawIssueId === i.rawIssueId).length;
    console.log(
      `  [Vol 2, #${i.meta.issueNumber}] ${i.eventDate ? i.eventDate.toISOString().slice(0, 10) : "undated   "}  ${String(n).padStart(2)} papers  ${i.meta.title.slice(0, 80)}`
    );
  }
  const noted = plan.articles.filter((a) => a.notes.length);
  if (noted.length) {
    const kinds = new Map<string, number>();
    for (const a of noted) for (const n of a.notes) kinds.set(n, (kinds.get(n) ?? 0) + 1);
    console.log("\nData adjustments:");
    for (const [k, v] of kinds) console.log(`  ${String(v).padStart(2)} x ${k}`);
  }
  if (plan.warnings.length) {
    console.log("\nWarnings:");
    for (const w of plan.warnings) console.log("  - " + w);
  }
  if (args.dryRun) {
    console.log("\nDry run complete. Nothing was written.");
    return;
  }

  const placed = placeFiles(plan, publicDir);
  console.log(`\nFiles: ${placed.banners} banners and ${placed.pdfs} PDFs copied (others already in place).`);
  const { created, updated } = await writeToDatabase(plan);
  console.log(`Articles: ${created} created, ${updated} updated.`);

  const problems = await verify(plan, publicDir);
  const [issues, special, articlesAll, specialArticles] = await Promise.all([
    prisma.issue.count(),
    prisma.issue.count({ where: { issueType: IssueType.SPECIAL_CONFERENCE } }),
    prisma.article.count(),
    prisma.article.count({ where: { issue: { issueType: IssueType.SPECIAL_CONFERENCE } } }),
  ]);
  console.log(
    `\nDatabase now holds ${issues} issues (${special} special/conference), ${articlesAll} articles (${specialArticles} in special issues).`
  );

  if (args.report) {
    fs.writeFileSync(
      args.report,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          totals: { issues, specialIssues: special, articles: articlesAll, specialArticles },
          issues: plan.issues.map((i) => ({
            slug: i.meta.slug,
            title: i.meta.title,
            eventDate: i.eventDate,
            organizer: i.meta.organizer,
            articles: i.expectedArticles,
          })),
          adjustments: noted.map((a) => ({ paperId: a.paperId, notes: a.notes })),
          warnings: plan.warnings,
          verificationProblems: problems,
        },
        null,
        2
      )
    );
  }

  if (problems.length) {
    console.error("\nVERIFICATION FAILED:\n  - " + problems.join("\n  - "));
    process.exitCode = 1;
  } else {
    console.log("Verification passed: issue counts, banners and PDF files all check out.");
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
