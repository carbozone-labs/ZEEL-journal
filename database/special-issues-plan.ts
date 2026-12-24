/**
 * Pure planning / validation layer for the Special Issues & Conferences import.
 *
 * Inputs
 *  - database/data/bjdd_special_issues.json          raw scrape (3 issues, 24 papers)
 *  - database/data/special_issues_pdf_extract.json   abstracts/keywords read from the PDFs
 *                                                  (see scripts/extract-special-issue-abstracts.py)
 *
 * The scrape's per-issue `title` is only the journal name and `details` is the
 * website's navigation text, so the real titles / host / dates come from
 * SPECIAL_ISSUE_META below (supplied by the journal editors, not by the scrape).
 */
import crypto from "crypto";
import fs from "fs";
import path from "path";

/* ------------------------------------------------------------------ */
/* Raw shapes                                                          */
/* ------------------------------------------------------------------ */

export interface RawSpecialArticle {
  title: string;
  authors: string;
  pages: string;
  paper_id: string;
  registration_id: string;
  doi: string;
  abstract: string;
  article_url: string;
  original_pdf_url: string;
  local_pdf_path: string;
}

export interface RawSpecialIssue {
  id: string | number;
  source_url: string;
  title: string;
  banner_image: string;
  details: string[];
  total_articles: string | number;
  articles: RawSpecialArticle[];
}

export type PdfExtract = Record<
  string,
  { abstract: string | null; keywords: string[] | null; status: string }
>;

/* ------------------------------------------------------------------ */
/* Editor-supplied metadata (NOT in the scrape)                        */
/* ------------------------------------------------------------------ */

export interface SpecialIssueMeta {
  /** Internal issue number inside Volume 2 (regular issues use 1-6). */
  issueNumber: number;
  slug: string;
  title: string;
  organizer: string | null;
  /** ISO date (UTC) of the issue release / conference, null if not announced. */
  eventDate: string | null;
  periodLabel: string;
  description: string | null;
}

export const SPECIAL_ISSUE_VOLUME = { volumeNumber: 2, publicationYear: 2026 };

export const SPECIAL_ISSUE_META: Record<string, SpecialIssueMeta> = {
  // JSON id "1"  (live site: /special-issues/4) - no papers yet
  "1": {
    issueNumber: 9,
    slug: "global-perspectives-international-research-trends",
    title:
      "Global Perspectives: International Research Trends and Multidisciplinary Innovations",
    organizer: null,
    eventDate: null,
    periodLabel: "Dates to be announced",
    description: null,
  },
  // JSON id "2"  (live site: /special-issues/3). The papers' own PDF headers read
  // "Volume 2, Issue 5 (September-October 2026) (Special Issue 1)".
  "2": {
    issueNumber: 7,
    slug: "emerging-frontiers-in-ai-and-intelligent-systems",
    title:
      "Special Issue on Emerging Frontiers in Artificial Intelligence and Multidisciplinary Intelligent Systems",
    organizer: null,
    eventDate: "2026-10-20",
    periodLabel: "September-October 2026 (Special Issue 1)",
    description: null,
  },
  // JSON id "3"  (live site: /special-issues/2)
  "3": {
    issueNumber: 8,
    slug: "indian-economy-in-transition-national-conference",
    title:
      'Multidisciplinary National Conference on "Indian Economy in Transition : Growth, Innovation, Inclusion and Sustainable Development"',
    organizer: "Government Vidarbha Institute of Science and Humanities (GVISH), Amravati",
    eventDate: "2026-10-28",
    periodLabel: "28 October 2026",
    description: null,
  },
};

/* ------------------------------------------------------------------ */
/* Planned shapes                                                      */
/* ------------------------------------------------------------------ */

export interface PlannedSpecialArticle {
  rawIssueId: string;
  issueNumber: number;
  serialNumber: number;
  paperId: string;
  registrationId: string | null;
  title: string;
  slug: string;
  abstract: string;
  keywords: string[];
  doi: string | null;
  pageRange: string | null;
  authors: { authorOrder: number; fullName: string }[];
  publishedAt: Date;
  sourcePdfPath: string;
  destPdfRelative: string;
  publishedPdfUrl: string;
  notes: string[];
}

export interface PlannedSpecialIssue {
  rawIssueId: string;
  meta: SpecialIssueMeta;
  eventDate: Date | null;
  bannerSourcePath: string;
  bannerDestRelative: string;
  coverImageUrl: string;
  expectedArticles: number;
}

export interface SpecialIssuesPlan {
  issues: PlannedSpecialIssue[];
  articles: PlannedSpecialArticle[];
  warnings: string[];
}

export interface BuildSpecialPlanOptions {
  pdfDir: string | null;
  bannerDir: string | null;
  publicDir: string;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export function slugify(title: string, maxLen = 90): string {
  const full = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (full.length <= maxLen) return full;
  const cut = full.slice(0, maxLen);
  const lastDash = cut.lastIndexOf("-");
  return (lastDash > 40 ? cut.slice(0, lastDash) : cut).replace(/-+$/g, "");
}

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function startsWithBytes(file: string, bytes: number[]): boolean {
  const fd = fs.openSync(file, "r");
  try {
    const buf = Buffer.alloc(bytes.length);
    fs.readSync(fd, buf, 0, bytes.length, 0);
    return bytes.every((b, i) => buf[i] === b);
  } finally {
    fs.closeSync(fd);
  }
}

const sha256 = (f: string) =>
  crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");

function findFile(
  primaryDir: string | null,
  fallback: string,
  name: string
): string | null {
  if (primaryDir) {
    const p = path.join(primaryDir, name);
    if (fs.existsSync(p)) return p;
  }
  return fs.existsSync(fallback) ? fallback : null;
}

/* ------------------------------------------------------------------ */
/* Plan builder                                                        */
/* ------------------------------------------------------------------ */

export function buildSpecialIssuesPlan(
  raw: RawSpecialIssue[],
  extract: PdfExtract,
  opts: BuildSpecialPlanOptions
): SpecialIssuesPlan {
  const errors: string[] = [];
  const warnings: string[] = [];
  const issues: PlannedSpecialIssue[] = [];
  const articles: PlannedSpecialArticle[] = [];
  const usedSlugs = new Set<string>();

  const metaIds = new Set(Object.keys(SPECIAL_ISSUE_META));
  for (const rawIssue of raw) {
    if (!metaIds.has(String(rawIssue.id))) errors.push(`Backup issue id "${rawIssue.id}" has no entry in SPECIAL_ISSUE_META.`);
  }

  const nums = Object.values(SPECIAL_ISSUE_META).map((m) => m.issueNumber);
  if (new Set(nums).size !== nums.length) errors.push("SPECIAL_ISSUE_META reuses an issue number.");
  if (nums.some((n) => n >= 1 && n <= 6)) {
    errors.push("Special issue numbers 1-6 are reserved for the regular bi-monthly issues.");
  }

  for (const rawIssue of raw) {
    const r = { ...rawIssue, id: String(rawIssue.id) };
    const meta = SPECIAL_ISSUE_META[r.id];
    if (!meta) continue;
    const eventDate = meta.eventDate ? new Date(`${meta.eventDate}T00:00:00.000Z`) : null;
    if (eventDate && Number.isNaN(eventDate.getTime())) errors.push(`${r.id}: bad eventDate`);

    if (Number(r.total_articles) !== r.articles.length) {
      errors.push(`Issue ${r.id}: total_articles=${r.total_articles} but ${r.articles.length} records present.`);
    }
    if (r.articles.length > 0 && !eventDate) {
      errors.push(`Issue ${r.id} has articles but no eventDate (needed for Article.publishedAt).`);
    }

    // Banner ---------------------------------------------------------
    const bannerName = path.basename(r.banner_image);
    const bannerDest = `images/special-issues/${bannerName}`;
    const bannerSrc = findFile(opts.bannerDir, path.join(opts.publicDir, bannerDest), bannerName);
    if (!bannerSrc) errors.push(`Issue ${r.id}: banner "${bannerName}" not found.`);
    else if (!startsWithBytes(bannerSrc, [0xff, 0xd8, 0xff])) {
      errors.push(`Issue ${r.id}: banner "${bannerName}" is not a JPEG.`);
    }

    issues.push({
      rawIssueId: r.id,
      meta,
      eventDate,
      bannerSourcePath: bannerSrc ?? "",
      bannerDestRelative: bannerDest,
      coverImageUrl: `/${bannerDest}`,
      expectedArticles: r.articles.length,
    });

    const year = eventDate?.getUTCFullYear() ?? SPECIAL_ISSUE_VOLUME.publicationYear;

    r.articles.forEach((a, idx) => {
      const notes: string[] = [];
      const paperId = a.paper_id.trim();
      if (!paperId) {
        errors.push(`Issue ${r.id} record ${idx + 1}: empty paper_id`);
        return;
      }

      // Authors (comma separated, no spaces) ---------------------------
      const authors = a.authors
        .split(",")
        .map((s) => s.replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .map((fullName, i) => ({ authorOrder: i + 1, fullName }));
      if (authors.length === 0) errors.push(`${paperId}: no authors parsed.`);

      // Abstract / keywords --------------------------------------------
      const ex = extract[paperId];
      const backupAbstract = a.abstract.trim();
      const backupIsAuthorList =
        norm(backupAbstract) === norm(a.authors) || norm(backupAbstract).startsWith(norm(a.authors).slice(0, 40));
      let abstract = backupAbstract;
      let keywords: string[] = [];
      if (ex?.abstract && (ex.status.startsWith("verified") || backupIsAuthorList)) {
        abstract = ex.abstract;
        notes.push(
          backupIsAuthorList
            ? "Backup 'abstract' was the author list (scrape error); abstract taken from the PDF."
            : "Backup abstract was truncated; full abstract taken from the PDF (prefix-verified)."
        );
      } else if (backupIsAuthorList) {
        abstract = "";
        notes.push("Backup 'abstract' was the author list and the PDF abstract is unreadable; left empty.");
      } else if (backupAbstract.endsWith("...")) {
        notes.push("Abstract is truncated in the backup and could not be recovered from the PDF.");
      }
      if (ex?.keywords?.length) {
        keywords = ex.keywords;
        notes.push("Keywords read from the PDF (the backup has none).");
      }

      // Identity fields (blank in the backup) --------------------------
      const registrationId = a.registration_id.trim() || null;
      const doi = a.doi.trim() || null;
      const pageRange = a.pages.trim() || null;

      // Slug -------------------------------------------------------------
      let slug = slugify(a.title) || paperId.toLowerCase();
      if (usedSlugs.has(slug)) {
        slug = `${slug}-${paperId.toLowerCase()}`;
        notes.push("Slug already used; paper ID appended.");
      }
      usedSlugs.add(slug);

      // PDF --------------------------------------------------------------
      const pdfName = path.basename(a.local_pdf_path);
      const destPdfRelative = `published-articles/${year}/${paperId}.pdf`;
      const pdfSrc = findFile(opts.pdfDir, path.join(opts.publicDir, destPdfRelative), pdfName);
      if (!pdfSrc) errors.push(`${paperId}: PDF "${pdfName}" not found.`);
      else if (!startsWithBytes(pdfSrc, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
        errors.push(`${paperId}: ${pdfName} is not a valid PDF.`);
      }

      articles.push({
        rawIssueId: r.id,
        issueNumber: meta.issueNumber,
        serialNumber: idx + 1,
        paperId,
        registrationId,
        title: a.title.trim(),
        slug,
        abstract,
        keywords,
        doi,
        pageRange,
        authors,
        publishedAt: eventDate ?? new Date(Date.UTC(year, 0, 1)),
        sourcePdfPath: pdfSrc ?? "",
        destPdfRelative,
        publishedPdfUrl: `/${destPdfRelative}`,
        notes,
      });
    });
  }

  // Uniqueness mirrors the DB constraints ----------------------------
  for (const [field, get] of [
    ["paperId", (a: PlannedSpecialArticle) => a.paperId],
    ["slug", (a: PlannedSpecialArticle) => a.slug],
    ["registrationId", (a: PlannedSpecialArticle) => a.registrationId],
    ["doi", (a: PlannedSpecialArticle) => a.doi],
  ] as const) {
    const seen = new Set<string>();
    for (const a of articles) {
      const v = get(a);
      if (!v) continue;
      if (seen.has(v)) errors.push(`Duplicate ${field} "${v}".`);
      seen.add(v);
    }
  }

  // Never serve identical bytes for two different papers ------------------
  const byHash = new Map<string, string>();
  for (const a of articles) {
    if (!a.sourcePdfPath || !fs.existsSync(a.sourcePdfPath)) continue;
    const h = sha256(a.sourcePdfPath);
    const prev = byHash.get(h);
    if (prev) errors.push(`${prev} and ${a.paperId} have byte-identical PDFs.`);
    byHash.set(h, a.paperId);
  }

  const blank = (f: (a: PlannedSpecialArticle) => unknown) => articles.filter((a) => !f(a)).length;
  if (articles.length) {
    warnings.push(
      `Not present in the backup (stored as NULL): registration ID ${blank((a) => a.registrationId)}/${articles.length}, ` +
        `DOI ${blank((a) => a.doi)}/${articles.length}, page range ${blank((a) => a.pageRange)}/${articles.length}.`
    );
  }
  const noKw = articles.filter((a) => a.keywords.length === 0).map((a) => a.paperId);
  if (noKw.length) warnings.push(`No keywords available for: ${noKw.join(", ")}.`);
  for (const i of issues) {
    if (i.expectedArticles === 0) warnings.push(`"${i.meta.title}" has 0 papers (shown as upcoming).`);
    if (!i.meta.organizer) warnings.push(`"${i.meta.title}": no organizer/host supplied.`);
  }

  if (errors.length) {
    throw new Error(
      `Special issues plan is invalid (${errors.length} problem${errors.length > 1 ? "s" : ""}):\n - ` +
        errors.join("\n - ")
    );
  }
  return { issues, articles, warnings };
}
