import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { resolveAppMode } from "@backend/utils/app-mode";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { mode } = resolveAppMode(await headers());
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bjddjournal.org";

  // Admin service: never indexable.
  if (mode === "admin") {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
    };
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/uploads/", "/dashboard/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
