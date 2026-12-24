import { IssueType, Prisma } from "@prisma/client";
import { prisma } from "@backend/utils/prisma";

export async function getCurrentIssueWithArticles() {
  try {
    return await prisma.issue.findFirst({
      where: { isCurrentIssue: true },
      include: {
        volume: true,
        articles: {
          orderBy: { serialNumber: "asc" },
          include: {
            authors: {
              orderBy: { authorOrder: "asc" },
            },
          },
        },
      },
    });
  } catch {
    return null;
  }
}

export async function getIssueByVolumeAndNumber(
  volumeNumber: number,
  issueNumber: number
) {
  try {
    return await prisma.issue.findFirst({
      where: {
        issueNumber,
        volume: { volumeNumber },
      },
      include: {
        volume: true,
        articles: {
          orderBy: { serialNumber: "asc" },
          include: {
            authors: {
              orderBy: { authorOrder: "asc" },
            },
          },
        },
      },
    });
  } catch {
    return null;
  }
}

/**
 * Volumes with their issues. Defaults to REGULAR issues only, so special issues
 * and conferences appear on /special-issues and never in the archive listing.
 */
export async function getArchivesByYear(issueType: IssueType = IssueType.REGULAR) {
  try {
    const volumes = await prisma.volume.findMany({
      orderBy: [{ publicationYear: "desc" }, { volumeNumber: "desc" }],
      include: {
        issues: {
          where: { issueType },
          orderBy: { issueNumber: "desc" },
          include: {
            _count: {
              select: { articles: true },
            },
          },
        },
      },
    });

    return volumes.filter((v) => v.issues.length > 0);
  } catch {
    return [];
  }
}

export async function getArticleByPaperId(paperId: string) {
  try {
    // Resolve by Paper ID first; fall back to the URL slug so links from the
    // previous site (/article/<slug>) keep working.
    const found = await prisma.article.findUnique({
      where: { paperId },
      select: { id: true },
    });
    const bySlug = found
      ? null
      : await prisma.article.findUnique({
          where: { slug: paperId },
          select: { id: true },
        });
    const id = found?.id ?? bySlug?.id;
    if (!id) return null;

    return await prisma.article.findUnique({
      where: { id },
      include: {
        issue: {
          include: { volume: true },
        },
        authors: {
          orderBy: { authorOrder: "asc" },
        },
        versions: {
          orderBy: { versionNumber: "desc" },
        },
        notices: {
          orderBy: { effectiveDate: "desc" },
        },
      },
    });
  } catch {
    return null;
  }
}

export async function incrementArticleView(articleId: string) {
  try {
    await prisma.article.update({
      where: { id: articleId },
      data: { viewCount: { increment: 1 } },
    });
  } catch {
    // Non-blocking metric update
  }
}

export async function getEditorialBoardMembers() {
  try {
    return await prisma.editorialBoardMember.findMany({
      where: { isActive: true },
      orderBy: [{ boardRole: "asc" }, { displayOrder: "asc" }],
    });
  } catch {
    return [];
  }
}

/**
 * A blog post is publicly visible when it is published, OR it is SCHEDULED and
 * its scheduled time has arrived. No cron job needed: visibility is evaluated
 * on every request.
 */
export function publicBlogWhere(now: Date = new Date()) {
  return {
    OR: [
      { isPublished: true },
      { status: "SCHEDULED" as const, scheduledAt: { lte: now } },
    ],
  };
}

export async function getPublishedBlogs() {
  try {
    return await prisma.blogPost.findMany({
      where: publicBlogWhere(),
      orderBy: { publishedAt: "desc" },
    });
  } catch (error) {
    // Most likely the DB migration / `prisma generate` for scheduling has not been
    // applied yet. Log it (do not hide it) and fall back to the basic query.
    console.error(
      "getPublishedBlogs: schedule-aware query failed. Run `npx prisma migrate deploy` and `npx prisma generate`.",
      error
    );
    try {
      return await prisma.blogPost.findMany({
        where: { isPublished: true },
        orderBy: { publishedAt: "desc" },
      });
    } catch (fallbackError) {
      console.error("getPublishedBlogs fallback failed:", fallbackError);
      return [];
    }
  }
}

export async function getBlogBySlug(slug: string) {
  try {
    return await prisma.blogPost.findFirst({
      where: { slug, ...publicBlogWhere() },
    });
  } catch (error) {
    console.error(
      "getBlogBySlug: schedule-aware query failed; falling back.",
      error
    );
    try {
      return await prisma.blogPost.findFirst({
        where: { slug, isPublished: true },
      });
    } catch (fallbackError) {
      console.error("getBlogBySlug fallback failed:", fallbackError);
      return null;
    }
  }
}

export const ARCHIVE_PAGE_SIZE = 10;

export interface ArchiveSearchParams {
  q?: string;
  volume?: number;
  year?: number;
  page?: number;
}

/** Search/filter every published article across all volumes, newest first. */
export async function searchArchiveArticles(params: ArchiveSearchParams) {
  const q = params.q?.trim() ?? "";
  const page = Math.max(1, Math.floor(params.page ?? 1));

  const empty = {
    articles: [],
    total: 0,
    page: 1,
    pageCount: 1,
    pageSize: ARCHIVE_PAGE_SIZE,
  };

  try {
    // The archive covers regular issues only (special issues live on /special-issues).
    const and: Prisma.ArticleWhereInput[] = [{ issue: { issueType: IssueType.REGULAR } }];
    if (params.volume) {
      and.push({ issue: { volume: { volumeNumber: params.volume } } });
    }
    if (params.year) {
      and.push({ issue: { volume: { publicationYear: params.year } } });
    }
    if (q) {
      // Substring match inside the keywords array needs SQL.
      const kwRows = await prisma.$queryRaw<{ id: string }[]>(
        Prisma.sql`SELECT a.id FROM "Article" a
                   WHERE EXISTS (SELECT 1 FROM unnest(a.keywords) k WHERE k ILIKE ${"%" + q + "%"})`
      );
      const ci = { contains: q, mode: "insensitive" as const };
      and.push({
        OR: [
          { title: ci },
          { paperId: ci },
          { registrationId: ci },
          { doi: ci },
          { abstract: ci },
          { authors: { some: { fullName: ci } } },
          { id: { in: kwRows.map((r) => r.id) } },
        ],
      });
    }
    const where: Prisma.ArticleWhereInput = and.length ? { AND: and } : {};

    const total = await prisma.article.count({ where });
    const pageCount = Math.max(1, Math.ceil(total / ARCHIVE_PAGE_SIZE));
    const safePage = Math.min(page, pageCount);

    const articles = await prisma.article.findMany({
      where,
      orderBy: [
        { issue: { volume: { volumeNumber: "desc" } } },
        { issue: { issueNumber: "desc" } },
        { serialNumber: "asc" },
      ],
      skip: (safePage - 1) * ARCHIVE_PAGE_SIZE,
      take: ARCHIVE_PAGE_SIZE,
      include: {
        authors: { orderBy: { authorOrder: "asc" } },
        issue: { include: { volume: true } },
      },
    });

    return { articles, total, page: safePage, pageCount, pageSize: ARCHIVE_PAGE_SIZE };
  } catch {
    return empty;
  }
}

export async function getArchiveFilterOptions() {
  try {
    const volumes = await prisma.volume.findMany({
      orderBy: { volumeNumber: "desc" },
      select: { volumeNumber: true, publicationYear: true },
    });
    return {
      volumes: volumes.map((v) => v.volumeNumber),
      years: [...new Set(volumes.map((v) => v.publicationYear))].sort((a, b) => b - a),
    };
  } catch {
    return { volumes: [], years: [] };
  }
}

/**
 * Look up a special issue / conference by its slug (preferred) or its id.
 * Returns the issue with its volume and ordered articles; null if not found.
 */
export async function getSpecialIssue(idOrSlug: string) {
  try {
    return await prisma.issue.findFirst({
      where: {
        issueType: IssueType.SPECIAL_CONFERENCE,
        OR: [{ slug: idOrSlug }, { id: idOrSlug }],
      },
      include: {
        volume: true,
        articles: {
          orderBy: { serialNumber: "asc" },
          include: { authors: { orderBy: { authorOrder: "asc" } } },
        },
      },
    });
  } catch {
    return null;
  }
}
