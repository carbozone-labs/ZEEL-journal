import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { resolveAppMode } from "@backend/utils/app-mode";
import { prisma } from "@backend/utils/prisma";
import { publicBlogWhere } from "@backend/data/publications-data";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (resolveAppMode(await headers()).mode === "admin") return [];

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bjddjournal.org";

  const staticRoutes: MetadataRoute.Sitemap = [
    "",
    "/about",
    "/authors",
    "/current-issue",
    "/archives",
    "/special-issues",
    "/editorial-board",
    "/blogs",
    "/faqs",
    "/contact",
    "/submit-paper",
    "/verify-certificate",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: route === "" ? 1.0 : 0.8,
  }));

  try {
    const [issues, articles, blogs] = await Promise.all([
      prisma.issue.findMany({
        include: { volume: true },
      }),
      prisma.article.findMany({
        select: { paperId: true, publishedAt: true },
      }),
      prisma.blogPost.findMany({
        where: publicBlogWhere(),
        select: { slug: true, publishedAt: true },
      }),
    ]);

    const issueRoutes: MetadataRoute.Sitemap = issues.map((iss) => ({
      url:
        iss.issueType === "SPECIAL_CONFERENCE" && iss.slug
          ? `${baseUrl}/special-issues/${iss.slug}`
          : `${baseUrl}/archives/${iss.volume.volumeNumber}/${iss.issueNumber}`,
      lastModified: iss.publishedAt ?? new Date(),
      changeFrequency: "monthly",
      priority: 0.7,
    }));

    const articleRoutes: MetadataRoute.Sitemap = articles.map((art) => ({
      url: `${baseUrl}/article/${encodeURIComponent(art.paperId)}`,
      lastModified: art.publishedAt,
      changeFrequency: "monthly",
      priority: 0.9,
    }));

    const blogRoutes: MetadataRoute.Sitemap = blogs.map((post) => ({
      url: `${baseUrl}/blogs/${post.slug}`,
      lastModified: post.publishedAt,
      changeFrequency: "monthly",
      priority: 0.6,
    }));

    return [...staticRoutes, ...issueRoutes, ...articleRoutes, ...blogRoutes];
  } catch {
    return staticRoutes;
  }
}
