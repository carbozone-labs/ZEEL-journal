import fs from "fs";
import path from "path";
import { IssueType, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

interface RawArticle {
  volume: number;
  issue: number;
  title: string;
  authors: string;
  published_year: string;
  pages?: string;
  paper_id: string;
  registration_id: string;
  doi?: string;
  doi_url?: string;
  abstract?: string;
  keywords?: string[];
  article_url?: string;
  original_pdf_url?: string;
  local_pdf_path?: string;
}

interface RawIssue {
  volume: number;
  issue: number;
  period: string;
  is_current?: boolean;
  total_articles?: number;
  articles: RawArticle[];
}

interface RawArchiveData {
  journal_name: string;
  issn_online: string;
  issn_print: string;
  issues: RawIssue[];
}

function slugifyTitle(text: string): string {
  const ascii = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
  return ascii || "article";
}

function extractSlug(article: RawArticle, fallbackKey: string): string {
  if (article.article_url) {
    try {
      const url = new URL(article.article_url);
      const segments = url.pathname.split("/").filter(Boolean);
      const last = segments[segments.length - 1];
      if (last) return last.slice(0, 140);
    } catch {
      // Fall through to title slugification
    }
  }
  const base = slugifyTitle(article.title);
  return base === "article" ? `${base}-${fallbackKey.toLowerCase()}` : base;
}

function parseAuthors(authorsRaw: string): Array<{
  authorOrder: number;
  isCorresponding: boolean;
  fullName: string;
  designation: string;
  institution: string;
}> {
  const parts = authorsRaw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return [
      {
        authorOrder: 1,
        isCorresponding: true,
        fullName: "BJDD Author",
        designation: "Author",
        institution: "Research Contributor",
      },
    ];
  }

  let hasExplicitCorresponding = parts.some((p) => p.includes("*"));

  return parts.map((raw, idx) => {
    const isCorresponding = hasExplicitCorresponding
      ? raw.includes("*")
      : idx === 0;
    const cleanName = raw.replace(/\*/g, "").trim();
    return {
      authorOrder: idx + 1,
      isCorresponding,
      fullName: cleanName,
      designation: isCorresponding ? "Corresponding Author" : "Author",
      institution: "Research Contributor",
    };
  });
}

function estimateIssuePublishedAt(
  volume: number,
  issue: number,
  period: string,
  yearOverride?: number
): Date {
  const year = yearOverride ?? (volume === 1 ? 2025 : 2026);
  const lower = period.toLowerCase();
  const monthMap: Array<[string, number]> = [
    ["january", 1],
    ["february", 2],
    ["march", 3],
    ["april", 4],
    ["may", 5],
    ["june", 6],
    ["july", 7],
    ["august", 8],
    ["september", 9],
    ["october", 10],
    ["november", 11],
    ["december", 12],
  ];

  let month = issue * 2;
  for (const [name, num] of monthMap) {
    if (lower.includes(name)) {
      month = num;
    }
  }
  if (month < 1 || month > 12) month = 12;
  return new Date(Date.UTC(year, month - 1, 25, 10, 0, 0));
}

async function main() {
  const dataPath = path.join(
    process.cwd(),
    "prisma",
    "data",
    "bjdd_archive_data.json"
  );
  if (!fs.existsSync(dataPath)) {
    throw new Error(`Archive JSON not found at ${dataPath}`);
  }

  const raw: RawArchiveData = JSON.parse(fs.readFileSync(dataPath, "utf8"));
  const publicDir = path.join(process.cwd(), "public");

  // Ensure Volume 1 (2025) and Volume 2 (2026) exist
  const volumeYears = new Map<number, number>([
    [1, 2025],
    [2, 2026],
  ]);
  for (const iss of raw.issues) {
    if (!volumeYears.has(iss.volume)) {
      const yrMatch = iss.period.match(/\b(20\d{2})\b/);
      volumeYears.set(iss.volume, yrMatch ? Number(yrMatch[1]) : 2026);
    }
  }

  const volumeByNumber = new Map<number, string>();
  for (const [volNum, pubYear] of volumeYears.entries()) {
    const vol = await prisma.volume.upsert({
      where: { volumeNumber: volNum },
      update: {
        publicationYear: pubYear,
        title: `Volume ${volNum} (${pubYear})`,
      },
      create: {
        volumeNumber: volNum,
        publicationYear: pubYear,
        title: `Volume ${volNum} (${pubYear})`,
      },
    });
    volumeByNumber.set(volNum, vol.id);
  }

  // Clear current-issue flag on existing issues before setting the target current issue
  await prisma.issue.updateMany({
    data: { isCurrentIssue: false },
  });

  const usedPaperIds = new Set<string>();
  const usedRegIds = new Set<string>();
  const usedSlugs = new Set<string>();
  const usedDois = new Set<string>();

  let importedIssues = 0;
  let importedArticles = 0;
  let currentIssueLabel = "";

  // Process issues in chronological order (oldest first)
  const orderedIssues = [...raw.issues].sort((a, b) =>
    a.volume !== b.volume ? a.volume - b.volume : a.issue - b.issue
  );

  for (const iss of orderedIssues) {
    const volumeId = volumeByNumber.get(iss.volume);
    if (!volumeId) {
      throw new Error(`Missing volume record for Volume ${iss.volume}`);
    }

    const isCurrent = iss.volume === 2 && iss.issue === 6 ? true : Boolean(iss.is_current);
    const pubYear = volumeYears.get(iss.volume) ?? 2026;
    const issuePublishedAt = estimateIssuePublishedAt(
      iss.volume,
      iss.issue,
      iss.period,
      pubYear
    );

    const issueRecord = await prisma.issue.upsert({
      where: {
        volumeId_issueNumber: {
          volumeId,
          issueNumber: iss.issue,
        },
      },
      update: {
        issueType: IssueType.REGULAR,
        periodLabel: iss.period,
        isCurrentIssue: isCurrent,
        publishedAt: issuePublishedAt,
        submissionDeadline: isCurrent ? new Date("2026-12-25T23:59:59Z") : null,
      },
      create: {
        volumeId,
        issueNumber: iss.issue,
        issueType: IssueType.REGULAR,
        periodLabel: iss.period,
        isCurrentIssue: isCurrent,
        publishedAt: issuePublishedAt,
        submissionDeadline: isCurrent ? new Date("2026-12-25T23:59:59Z") : null,
      },
    });

    importedIssues++;
    if (isCurrent) {
      currentIssueLabel = `Volume ${iss.volume}, Issue ${iss.issue} (${iss.period})`;
    }

    for (let idx = 0; idx < iss.articles.length; idx++) {
      const art = iss.articles[idx];
      const serialNumber = idx + 1;

      let paperId = (art.paper_id || `BJDD-V${iss.volume}I${iss.issue}-${serialNumber}`).trim();
      if (usedPaperIds.has(paperId)) {
        const original = paperId;
        paperId = `${original}-V${iss.volume}I${iss.issue}-${serialNumber}`;
        console.warn(
          `[WARN] Duplicate paper_id "${original}" in Vol ${iss.volume} Issue ${iss.issue}; using "${paperId}".`
        );
      }
      usedPaperIds.add(paperId);

      let registrationId = (art.registration_id || `RID-${paperId}`).trim();
      if (usedRegIds.has(registrationId)) {
        const original = registrationId;
        registrationId = `${original}-V${iss.volume}I${iss.issue}-${serialNumber}`;
        console.warn(
          `[WARN] Duplicate registration_id "${original}" in Vol ${iss.volume} Issue ${iss.issue}; using "${registrationId}".`
        );
      }
      usedRegIds.add(registrationId);

      let doi: string | null = art.doi?.trim() || null;
      if (doi) {
        if (usedDois.has(doi)) {
          console.warn(
            `[WARN] Duplicate DOI "${doi}" on ${paperId}; storing null to preserve unique constraint.`
          );
          doi = null;
        } else {
          usedDois.add(doi);
        }
      }

      let slug = extractSlug(art, paperId);
      if (usedSlugs.has(slug)) {
        slug = `${slug}-${paperId.toLowerCase()}`;
      }
      usedSlugs.add(slug);

      const rawPdfRel = (art.local_pdf_path || `pdfs/${art.paper_id}.pdf`).replace(
        /^\/+/,
        ""
      );
      const diskPdfPath = path.join(publicDir, rawPdfRel);
      if (!fs.existsSync(diskPdfPath)) {
        console.warn(`[WARN] PDF file missing on disk: ${diskPdfPath}`);
      }
      const publishedPdfUrl = `/${rawPdfRel}`;

      const pageRange = art.pages?.trim() ? art.pages.trim() : null;
      const keywords = Array.isArray(art.keywords)
        ? art.keywords.map((k) => k.trim()).filter(Boolean)
        : [];
      const abstractText =
        art.abstract?.trim() ||
        `${art.title} — Published in ${raw.journal_name}, Volume ${iss.volume}, Issue ${iss.issue} (${iss.period}).`;

      const pubYearNum = Number(art.published_year) || pubYear;
      const articlePublishedAt = estimateIssuePublishedAt(
        iss.volume,
        iss.issue,
        iss.period,
        pubYearNum
      );

      const parsedAuthors = parseAuthors(art.authors || "");

      // Resolve any pre-existing DB conflicts (e.g. sample JRN-* rows from prisma/seed.ts)
      if (doi) {
        const doiConflict = await prisma.article.findFirst({
          where: { doi, NOT: { paperId } },
          select: { id: true, paperId: true },
        });
        if (doiConflict) {
          if (doiConflict.paperId.startsWith("JRN-")) {
            await prisma.article.delete({ where: { id: doiConflict.id } });
            console.warn(
              `[INFO] Removed sample article "${doiConflict.paperId}" holding DOI "${doi}".`
            );
          } else {
            console.warn(
              `[WARN] Existing article "${doiConflict.paperId}" already uses DOI "${doi}"; storing null on "${paperId}".`
            );
            doi = null;
          }
        }
      }

      const regConflict = await prisma.article.findFirst({
        where: { registrationId, NOT: { paperId } },
        select: { id: true, paperId: true },
      });
      if (regConflict) {
        if (regConflict.paperId.startsWith("JRN-")) {
          await prisma.article.delete({ where: { id: regConflict.id } });
        } else {
          registrationId = `${registrationId}-V${iss.volume}I${iss.issue}-${serialNumber}`;
        }
      }

      const slugConflict = await prisma.article.findFirst({
        where: { slug, NOT: { paperId } },
        select: { id: true, paperId: true },
      });
      if (slugConflict) {
        if (slugConflict.paperId.startsWith("JRN-")) {
          await prisma.article.delete({ where: { id: slugConflict.id } });
        } else {
          slug = `${slug}-${paperId.toLowerCase()}`;
        }
      }

      const savedArticle = await prisma.article.upsert({
        where: { paperId },
        update: {
          issueId: issueRecord.id,
          serialNumber,
          registrationId,
          title: art.title.trim(),
          slug,
          abstract: abstractText,
          keywords,
          doi,
          publishedPdfUrl,
          pageRange,
          publishedAt: articlePublishedAt,
        },
        create: {
          issueId: issueRecord.id,
          serialNumber,
          paperId,
          registrationId,
          title: art.title.trim(),
          slug,
          abstract: abstractText,
          keywords,
          doi,
          publishedPdfUrl,
          pageRange,
          publishedAt: articlePublishedAt,
        },
      });

      await prisma.articleAuthor.deleteMany({
        where: { articleId: savedArticle.id },
      });
      await prisma.articleAuthor.createMany({
        data: parsedAuthors.map((a) => ({
          articleId: savedArticle.id,
          ...a,
        })),
      });

      importedArticles++;
    }
  }

  if (currentIssueLabel) {
    await prisma.journalSetting.upsert({
      where: { key: "current_issue_label" },
      update: { value: currentIssueLabel },
      create: {
        key: "current_issue_label",
        value: currentIssueLabel,
        description: "Current publication volume and period",
      },
    });
  }

  console.log(
    `Archive import complete: ${volumeByNumber.size} volumes, ${importedIssues} issues, ${importedArticles} articles.`
  );
  console.log(`Current issue: ${currentIssueLabel}`);
}

main()
  .catch((err) => {
    console.error("Archive import failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
