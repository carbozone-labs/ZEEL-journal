import Link from "next/link";
import { BookOpen, ArrowRight, Layers } from "lucide-react";
import {
  getArchiveFilterOptions,
  getArchivesByYear,
  searchArchiveArticles,
} from "@backend/data/publications-data";
import { ArticleCard } from "@frontend/components/publications/ArticleCard";
import { SectionHeading } from "@frontend/components/ui/SectionHeading";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

function positiveInt(v: string): number | undefined {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export default async function ArchivesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const q = first(sp.q).trim();
  const volumeFilter = positiveInt(first(sp.volume));
  const yearFilter = positiveInt(first(sp.year));
  const pageParam = positiveInt(first(sp.page));
  const browsing = Boolean(q || volumeFilter || yearFilter || pageParam || first(sp.browse));

  const [volumes, options, results] = await Promise.all([
    getArchivesByYear(),
    getArchiveFilterOptions(),
    browsing
      ? searchArchiveArticles({ q, volume: volumeFilter, year: yearFilter, page: pageParam })
      : Promise.resolve(null),
  ]);

  const pageHref = (page: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (volumeFilter) params.set("volume", String(volumeFilter));
    if (yearFilter) params.set("year", String(yearFilter));
    params.set("page", String(page));
    return `/archives?${params.toString()}`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <SectionHeading
        eyebrow="Published Volumes"
        title="Journal Archives"
        subtitle="Browse all published regular and special issues chronologically by year and volume."
      />

      <form
        method="get"
        action="/archives"
        role="search"
        className="liquid-glass rounded-2xl p-4 flex flex-col lg:flex-row gap-3"
      >
        <input type="hidden" name="browse" value="all" />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search all articles by title, author, Paper ID, DOI, or keyword..."
          aria-label="Search all articles"
          className="flex-1 rounded-xl border border-slate-300/80 bg-white/80 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
        />
        <select
          name="year"
          defaultValue={yearFilter ? String(yearFilter) : ""}
          aria-label="Filter by year"
          className="rounded-xl border border-slate-300/80 px-3.5 py-2 text-sm bg-white/80 focus:outline-none focus:ring-2 focus:ring-navy"
        >
          <option value="">All years</option>
          {options.years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        <select
          name="volume"
          defaultValue={volumeFilter ? String(volumeFilter) : ""}
          aria-label="Filter by volume"
          className="rounded-xl border border-slate-300/80 px-3.5 py-2 text-sm bg-white/80 focus:outline-none focus:ring-2 focus:ring-navy"
        >
          <option value="">All volumes</option>
          {options.volumes.map((v) => (
            <option key={v} value={v}>
              Volume {v}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="liquid-btn inline-flex items-center justify-center px-5 py-2 rounded-full bg-navy hover:bg-navy-600 text-white text-sm font-semibold"
        >
          Search
        </button>
      </form>

      {results && (
        <section aria-label="Article search results" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-navy">
              {results.total} {results.total === 1 ? "article" : "articles"} found
            </p>
            <Link
              href="/archives"
              className="text-xs font-semibold text-emeraldAction hover:underline"
            >
              Clear filters
            </Link>
          </div>

          {results.articles.length === 0 ? (
            <div className="liquid-glass rounded-2xl p-8 text-center text-sm text-slate-600">
              No articles matched your search criteria.
            </div>
          ) : (
            <div className="space-y-4">
              {results.articles.map((article) => (
                <ArticleCard
                  key={article.id}
                  article={article}
                  volumeNumber={article.issue.volume.volumeNumber}
                  issueNumber={article.issue.issueNumber}
                  specialIssueTitle={
                    article.issue.issueType === "SPECIAL_CONFERENCE" ? article.issue.title : null
                  }
                  publicationYear={article.issue.volume.publicationYear}
                />
              ))}
            </div>
          )}

          {results.pageCount > 1 && (
            <nav
              aria-label="Search results pagination"
              className="liquid-glass rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 text-sm"
            >
              <span className="text-slate-600">
                Page {results.page} of {results.pageCount}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {results.page > 1 && (
                  <Link
                    href={pageHref(results.page - 1)}
                    rel="prev"
                    className="liquid-pill px-3 py-1.5 rounded-full bg-white/80 text-navy text-xs font-semibold"
                  >
                    Previous
                  </Link>
                )}
                {Array.from({ length: results.pageCount }, (_, i) => i + 1).map((n) => (
                  <Link
                    key={n}
                    href={pageHref(n)}
                    aria-current={n === results.page ? "page" : undefined}
                    className={`liquid-pill px-3 py-1.5 rounded-full text-xs font-semibold ${
                      n === results.page ? "bg-navy text-white" : "bg-white/80 text-navy"
                    }`}
                  >
                    {n}
                  </Link>
                ))}
                {results.page < results.pageCount && (
                  <Link
                    href={pageHref(results.page + 1)}
                    rel="next"
                    className="liquid-pill px-3 py-1.5 rounded-full bg-white/80 text-navy text-xs font-semibold"
                  >
                    Next
                  </Link>
                )}
              </div>
            </nav>
          )}
        </section>
      )}

      {!browsing && (volumes.length === 0 ? (
        <div className="liquid-glass rounded-2xl p-8 text-center text-sm text-slate-600">
          No archived volumes available yet.
        </div>
      ) : (
        <div className="space-y-10">
          {volumes.map((vol) => (
            <section key={vol.id} className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <h3 className="text-xl font-serif font-bold text-navy">
                  {vol.title}
                </h3>
                <span className="liquid-pill text-xs font-semibold px-3 py-1 rounded-full bg-navy-50 text-navy">
                  Year {vol.publicationYear}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {vol.issues.map((issue) => (
                  <div
                    key={issue.id}
                    className="liquid-glass-card rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="relative z-10 flex gap-4">
                      <div className="w-16 h-22 rounded-xl bg-navy text-white p-2 flex flex-col justify-between text-center shrink-0 border border-gold">
                        <span className="text-[10px] font-bold text-gold">
                          Vol {vol.volumeNumber}
                        </span>
                        <span className="text-xs font-serif font-bold">
                          {issue.issueType === "SPECIAL_CONFERENCE"
                            ? "Special"
                            : `Iss ${issue.issueNumber}`}
                        </span>
                        <span className="text-[9px] text-slate-300">
                          {vol.publicationYear}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex flex-wrap gap-1.5">
                          {issue.isCurrentIssue && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emeraldAction-50 text-emeraldAction-700 border border-emeraldAction-100">
                              Current
                            </span>
                          )}
                          {issue.issueType === "SPECIAL_CONFERENCE" && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gold-50 text-gold-700 border border-gold-100">
                              Special Issue
                            </span>
                          )}
                        </div>
                        <h4 className="text-base font-serif font-bold text-navy">
                          {issue.issueType === "SPECIAL_CONFERENCE" && issue.title
                            ? issue.title
                            : `Issue ${issue.issueNumber}`}
                        </h4>
                        <p className="text-xs text-slate-600 flex items-center gap-1">
                          <BookOpen className="w-3.5 h-3.5 text-gold-600 shrink-0" />
                          <span>{issue.periodLabel}</span>
                        </p>
                        <p className="text-xs font-semibold text-navy flex items-center gap-1">
                          <Layers className="w-3.5 h-3.5 text-emeraldAction shrink-0" />
                          <span>{issue._count.articles} Articles</span>
                        </p>
                      </div>
                    </div>

                    <Link
                      href={
                        issue.issueType === "SPECIAL_CONFERENCE" && issue.slug
                          ? `/special-issues/${issue.slug}`
                          : `/archives/${vol.volumeNumber}/${issue.issueNumber}`
                      }
                      className="relative z-10 liquid-btn inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-navy hover:bg-navy-600 text-white text-xs font-semibold"
                    >
                      <span>View Issue Articles</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ))}
    </div>
  );
}
