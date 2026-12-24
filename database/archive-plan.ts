/**
 * Pure planning / validation layer for the BJDD archive import.
 *
 * Reads the scraped backup (`bjdd_archive_data.json`), normalises it into rows
 * that fit our Prisma schema (Volume -> Issue -> Article -> ArticleAuthor) and
 * validates every uniqueness constraint BEFORE anything is written, so a bad
 * backup fails loudly instead of half-importing.
 *
 * No database access happens here; see `import-bjdd-archive.ts` for the writer.
 */
import crypto from "crypto";
import fs from "fs";
import path from "path";

/* ------------------------------------------------------------------ */
/* Raw backup shape                                                    */
/* ------------------------------------------------------------------ */

export interface RawArticle {
  volume: number;
  issue: number;
  title: string;
  authors: string;
  published_year: string;
  pages: string;
  paper_id: string;
  registration_id: string;
  doi: string;
  doi_url: string;
  abstract: string;
  keywords: string[];
  article_url: string;
  original_pdf_url: string;
  local_pdf_path: string;
}

export interface RawIssue {
  volume: number;
  issue: number;
  period: string;
  is_current: boolean;
  total_articles: number;
  articles: RawArticle[];
}

export interface RawArchive {
  journal_name: string;
  issn_online: string;
  issn_print: string;
  issues: RawIssue[];
}

/* ------------------------------------------------------------------ */
/* Planned (DB-ready) shape                                            */
/* ------------------------------------------------------------------ */

export interface PlannedAuthor {
  authorOrder: number;
  fullName: string;
  isCorresponding: boolean;
}

export interface PlannedArticle {
  volumeNumber: number;
  issueNumber: number;
  serialNumber: number;
  paperId: string;
  registrationId: string;
  title: string;
  slug: string;
  abstract: string;
  keywords: string[];
  doi: string | null;
  pageRange: string | null;
  authors: PlannedAuthor[];
  publishedAt: Date;
  /** Absolute path of the PDF to copy into public/, or null when none exists. */
  sourcePdfPath: string | null;
  /** Destination relative to public/ (e.g. published-articles/2026/X.pdf). */
  destPdfRelative: string | null;
  /** Value for Article.publishedPdfUrl ("" when no valid PDF is available). */
  publishedPdfUrl: string;
  /** Human-readable list of deviations from the raw backup. */
  adjustments: string[];
}

export interface PlannedIssue {
  volumeNumber: number;
  issueNumber: number;
  periodLabel: string;
  isCurrent: boolean;
  publishedAt: Date;
  expectedArticles: number;
}

export interface PlannedVolume {
  volumeNumber: number;
  publicationYear: number;
  title: string;
}

export interface ArchivePlan {
  volumes: PlannedVolume[];
  issues: PlannedIssue[];
  articles: PlannedArticle[];
  warnings: string[];
}

/* ------------------------------------------------------------------ */
/* Known defects in the scraped backup                                 */
/* ------------------------------------------------------------------ */

/**
 * Overrides are keyed `V{volume}I{issue}:{paper_id}:{registration_id}` using the
 * values exactly as they appear in the backup. Every key MUST match exactly one
 * record, otherwise the import aborts (so stale overrides cannot linger).
 *
 * `pdf: null`  -> the backup holds no correct PDF for this article.
 * `pdf: "x.pdf"` -> use this file from the pdfs/ folder instead of the default.
 */
export interface ArticleOverride {
  paperId?: string;
  registrationId?: string;
  doi?: string | null;
  pdf?: string | null;
  authors?: string[];
  reason: string;
}

export const ARTICLE_OVERRIDES: Record<string, ArticleOverride> = {
  // V2 I4 runs ...636, 637, 637, 639, 640 and the second 637 carries
  // registration RID2026BJDD38 -> the gap at 638 proves the intended ID.
  // The backup's single BJDD202637.pdf is the *Traditional Indian Medicinal
  // Practices* paper (its first page prints BJDD202637 and its own DOI), so the
  // Flutes paper has no PDF in the backup (it was overwritten on export).
  "V2I4:BJDD202637:RID2026BJDD38": {
    paperId: "BJDD202638",
    pdf: null,
    reason:
      "Duplicate paper_id BJDD202637 in backup; ID corrected to BJDD202638 (sequence gap + RID2026BJDD38). Its PDF was overwritten in the backup export.",
  },

  // BJDD202519 AND RID2025BJDD19 were issued to two different papers. The
  // PDF on disk (which prints "BJDD202519") is the V2 I1 E-Commerce paper, so
  // that article keeps the ID. The V1 I3 Public Speaking paper gets a
  // provisional, clearly-derived ID until the editors assign a final one.
  "V1I3:BJDD202519:RID2025BJDD19": {
    paperId: "BJDD202519-V1I3",
    registrationId: "RID2025BJDD19-V1I3",
    pdf: null,
    reason:
      "paper_id/registration_id collide with the V2 I1 E-Commerce paper. Provisional IDs assigned; its PDF is missing from the backup.",
  },

  // Two unrelated papers carry the same Zenodo DOI. It cannot be verified
  // online, so it stays on the first claimant (BJDD202625) only.
  "V2I3:BJDD202627:RID2026BJDD27": {
    doi: null,
    reason:
      "DOI 10.5281/zenodo.20959158 is duplicated with BJDD202625; DOIs are unique per article. Needs verification against Zenodo.",
  },

  // BJDD202629.pdf is a byte-for-byte copy of BJDD202628.pdf (a different
  // paper by a different author), i.e. the wrong file for this article.
  "V2I4:BJDD202629:RID2026BJDD29": {
    pdf: null,
    reason:
      "BJDD202629.pdf is byte-identical to BJDD202628.pdf (a different paper). Not linked, to avoid serving the wrong paper.",
  },

  // "Amobi, Uchenna Vivian" is ONE person written Surname, Given. The same
  // paper's other entry (BJDD202509) uses a pipe separator and confirms it.
  "V1I3:BJDD202514:RID2025BJDD14": {
    authors: ["Dr. Regina Ijeamasi Enebechi", "Amobi, Uchenna Vivian"],
    reason:
      "Comma-separated author string is ambiguous; 'Amobi, Uchenna Vivian' is a single author (see BJDD202509).",
  },
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

/** "July-August 2025" -> 2025-07-01T00:00:00Z (first day of the issue period). */
export function parsePeriodStart(period: string): Date {
  const m = period
    .trim()
    .match(/^([A-Za-z]+)\s*[-\u2013\u2014]\s*([A-Za-z]+)\s+(\d{4})$/);
  if (!m) throw new Error(`Unrecognised issue period "${period}"`);
  const monthIdx = MONTHS.indexOf(m[1].toLowerCase());
  if (monthIdx < 0) throw new Error(`Unknown month in period "${period}"`);
  return new Date(Date.UTC(Number(m[3]), monthIdx, 1, 0, 0, 0));
}

/**
 * Authors arrive as one flat string, either "A | B" or "A, B". A pipe takes
 * precedence because names may legitimately contain a comma ("Surname, Given").
 * `*` marks the corresponding author; superscript digits are affiliation marks.
 */
export function parseAuthors(raw: string): PlannedAuthor[] {
  const sep = raw.includes("|") ? "|" : ",";
  return raw
    .split(sep)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((seg, idx) => ({
      authorOrder: idx + 1,
      fullName: seg
        .replace(/[*\u00B9\u00B2\u00B3\u2070-\u2079]/g, "")
        .replace(/\s+/g, " ")
        .trim(),
      isCorresponding: seg.includes("*"),
    }));
}

function slugFromUrl(articleUrl: string): string {
  try {
    const last = new URL(articleUrl).pathname.split("/").filter(Boolean).pop();
    return decodeURIComponent(last ?? "").toLowerCase();
  } catch {
    return "";
  }
}

function fallbackSlug(title: string, paperId: string): string {
  const s = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || paperId.toLowerCase();
}

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function sha256(file: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

function isPdf(file: string): boolean {
  const fd = fs.openSync(file, "r");
  try {
    const buf = Buffer.alloc(5);
    fs.readSync(fd, buf, 0, 5, 0);
    return buf.toString("latin1") === "%PDF-";
  } finally {
    fs.closeSync(fd);
  }
}

/* ------------------------------------------------------------------ */
/* Plan builder                                                        */
/* ------------------------------------------------------------------ */

export interface BuildPlanOptions {
  /** Folder holding the backup's PDFs (flat, named by Paper ID). */
  pdfDir: string | null;
  /** Project public/ folder, used to accept PDFs already placed there. */
  publicDir: string;
  /** Keep the DOI that the scrape injected as keyword[0] (default: drop it). */
  keepDoiKeyword?: boolean;
}

export function buildPlan(raw: RawArchive, opts: BuildPlanOptions): ArchivePlan {
  const warnings: string[] = [];
  const errors: string[] = [];
  const usedOverrides = new Set<string>();

  const volumeMap = new Map<number, PlannedVolume>();
  const issues: PlannedIssue[] = [];
  const articles: PlannedArticle[] = [];

  // Process chronologically so that, when a slug must be disambiguated, the
  // earliest-published article keeps the clean slug.
  const rawIssues = [...raw.issues].sort(
    (a, b) => a.volume - b.volume || a.issue - b.issue
  );

  const currentIssues = rawIssues.filter((i) => i.is_current);
  if (currentIssues.length !== 1) {
    errors.push(
      `Expected exactly one current issue in the backup, found ${currentIssues.length}.`
    );
  }

  const usedSlugs = new Set<string>();

  for (const iss of rawIssues) {
    const start = parsePeriodStart(iss.period);
    const year = start.getUTCFullYear();

    const existingVol = volumeMap.get(iss.volume);
    if (existingVol && existingVol.publicationYear !== year) {
      errors.push(
        `Volume ${iss.volume} spans multiple years (${existingVol.publicationYear} and ${year}).`
      );
    }
    if (!existingVol) {
      volumeMap.set(iss.volume, {
        volumeNumber: iss.volume,
        publicationYear: year,
        title: `Volume ${iss.volume} (${year})`,
      });
    }

    if (iss.articles.length !== iss.total_articles) {
      errors.push(
        `V${iss.volume} I${iss.issue}: total_articles=${iss.total_articles} but ${iss.articles.length} article records present.`
      );
    }

    issues.push({
      volumeNumber: iss.volume,
      issueNumber: iss.issue,
      periodLabel: iss.period.trim(),
      isCurrent: iss.is_current,
      publishedAt: start,
      expectedArticles: iss.articles.length,
    });

    iss.articles.forEach((a, idx) => {
      const adjustments: string[] = [];
      const key = `V${a.volume}I${a.issue}:${a.paper_id}:${a.registration_id}`;
      const override = ARTICLE_OVERRIDES[key];
      if (override) {
        usedOverrides.add(key);
        adjustments.push(override.reason);
      }

      if (a.volume !== iss.volume || a.issue !== iss.issue) {
        errors.push(`${key}: record sits under V${iss.volume}I${iss.issue} but claims V${a.volume}I${a.issue}.`);
      }
      if (Number(a.published_year) !== year) {
        warnings.push(
          `${key}: published_year ${a.published_year} differs from volume year ${year}; volume year is used.`
        );
      }

      const paperId = (override?.paperId ?? a.paper_id).trim();
      const registrationId = (override?.registrationId ?? a.registration_id).trim();

      // DOI -------------------------------------------------------------
      let doi: string | null =
        override && "doi" in override ? override.doi ?? null : a.doi.trim() || null;
      if (doi && a.doi_url && a.doi_url.trim() !== `https://doi.org/${a.doi.trim()}`) {
        warnings.push(`${key}: doi_url does not equal https://doi.org/<doi>.`);
      }
      if (!doi && !override) {
        warnings.push(`${paperId}: no DOI in backup (stored as NULL).`);
      }

      // Keywords --------------------------------------------------------
      const seen = new Set<string>();
      const keywords: string[] = [];
      for (const kw of a.keywords) {
        const k = kw.trim();
        if (!k) continue;
        if (!opts.keepDoiKeyword && a.doi && k === a.doi.trim()) {
          // The scrape injected the DOI as keyword[0]; it is stored in `doi`.
          continue;
        }
        const lower = k.toLowerCase();
        if (seen.has(lower)) continue;
        seen.add(lower);
        keywords.push(k);
      }

      // Authors ---------------------------------------------------------
      const authors: PlannedAuthor[] = override?.authors
        ? override.authors.map((fullName, i) => ({
            authorOrder: i + 1,
            fullName,
            isCorresponding: false,
          }))
        : parseAuthors(a.authors);
      if (authors.length === 0) errors.push(`${key}: no authors could be parsed.`);

      // Slug (keeps the live site's URL slug so old links can resolve) ---
      let slug = slugFromUrl(a.article_url);
      if (!SLUG_RE.test(slug)) {
        slug = fallbackSlug(a.title, paperId);
        adjustments.push("article_url slug unusable; slug derived from title.");
      }
      if (usedSlugs.has(slug)) {
        const unique = `${slug}-${paperId.toLowerCase()}`;
        adjustments.push(`Slug "${slug}" already used; stored as "${unique}".`);
        slug = unique;
      }
      usedSlugs.add(slug);

      // PDF -------------------------------------------------------------
      let pdfName: string | null;
      if (override && "pdf" in override) {
        pdfName = override.pdf ?? null;
      } else {
        pdfName = path.basename(a.local_pdf_path || "") || null;
      }

      let sourcePdfPath: string | null = null;
      let destPdfRelative: string | null = null;
      let publishedPdfUrl = "";

      if (pdfName) {
        destPdfRelative = `published-articles/${year}/${paperId}.pdf`;
        const fromBackup = opts.pdfDir ? path.join(opts.pdfDir, pdfName) : null;
        const alreadyPlaced = path.join(opts.publicDir, destPdfRelative);
        if (fromBackup && fs.existsSync(fromBackup)) {
          sourcePdfPath = fromBackup;
        } else if (fs.existsSync(alreadyPlaced)) {
          sourcePdfPath = alreadyPlaced;
        } else {
          errors.push(
            `${paperId}: PDF "${pdfName}" not found in ${opts.pdfDir ?? "(no pdf dir)"} or ${alreadyPlaced}.`
          );
        }
        if (sourcePdfPath && !isPdf(sourcePdfPath)) {
          errors.push(`${paperId}: ${sourcePdfPath} is not a valid PDF (missing %PDF- header).`);
        }
        publishedPdfUrl = `/${destPdfRelative}`;
      } else {
        warnings.push(`${paperId}: NO PDF available (publishedPdfUrl left empty).`);
      }

      articles.push({
        volumeNumber: iss.volume,
        issueNumber: iss.issue,
        serialNumber: idx + 1,
        paperId,
        registrationId,
        title: a.title.trim(),
        slug,
        abstract: a.abstract.trim(),
        keywords,
        doi,
        pageRange: a.pages.trim() || null,
        authors,
        publishedAt: start,
        sourcePdfPath,
        destPdfRelative,
        publishedPdfUrl,
        adjustments,
      });
    });
  }

  // Stale overrides -----------------------------------------------------
  for (const key of Object.keys(ARTICLE_OVERRIDES)) {
    if (!usedOverrides.has(key)) {
      errors.push(`Override "${key}" matched no record in the backup (stale).`);
    }
  }

  // Uniqueness (mirrors the @unique columns on Article) ------------------
  const uniqueChecks: [string, (a: PlannedArticle) => string | null][] = [
    ["paperId", (a) => a.paperId],
    ["registrationId", (a) => a.registrationId],
    ["slug", (a) => a.slug],
    ["doi", (a) => a.doi],
  ];
  for (const [field, get] of uniqueChecks) {
    const seen = new Map<string, string>();
    for (const a of articles) {
      const v = get(a);
      if (!v) continue;
      const prev = seen.get(v);
      if (prev) {
        errors.push(`Duplicate ${field} "${v}" (${prev} and ${a.paperId}).`);
      }
      seen.set(v, a.paperId);
    }
  }

  // Two different articles must never share identical PDF bytes ----------
  const byHash = new Map<string, string>();
  for (const a of articles) {
    if (!a.sourcePdfPath || !fs.existsSync(a.sourcePdfPath)) continue;
    const h = sha256(a.sourcePdfPath);
    const prev = byHash.get(h);
    if (prev) {
      errors.push(
        `${prev} and ${a.paperId} would serve byte-identical PDFs (one is almost certainly the wrong file).`
      );
    }
    byHash.set(h, a.paperId);
  }

  if (errors.length) {
    throw new Error(
      `Archive plan is invalid (${errors.length} problem${errors.length > 1 ? "s" : ""}):\n - ` +
        errors.join("\n - ")
    );
  }

  return {
    volumes: [...volumeMap.values()].sort((a, b) => a.volumeNumber - b.volumeNumber),
    issues,
    articles,
    warnings,
  };
}
