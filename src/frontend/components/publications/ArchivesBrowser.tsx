"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Layers,
  Search,
} from "lucide-react";
import {
  ArticleCard,
  type ArticleCardData,
} from "@frontend/components/publications/ArticleCard";

export interface ArchiveIssueSummary {
  id: string;
  issueNumber: number;
  issueType: string;
  periodLabel: string;
  isCurrentIssue: boolean;
  _count: { articles: number };
}

export interface ArchiveVolumeSummary {
  id: string;
  volumeNumber: number;
  publicationYear: number;
  title: string;
  issues: ArchiveIssueSummary[];
}

export interface ArchiveSearchArticle extends ArticleCardData {
  issue: {
    issueNumber: number;
    periodLabel: string;
    volume: {
      volumeNumber: number;
      publicationYear: number;
    };
  };
}

interface ArchivesBrowserProps {
  volumes: ArchiveVolumeSummary[];
  articles: ArchiveSearchArticle[];
}

export function ArchivesBrowser({ volumes, articles }: ArchivesBrowserProps) {
  const [selectedVolume, setSelectedVolume] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    setPage(1);
  }, [selectedVolume, query]);

  const filteredVolumes = useMemo(() => {
    if (selectedVolume === "ALL") return volumes;
    const volNum = Number(selectedVolume);
    return volumes.filter((v) => v.volumeNumber === volNum);
  }, [volumes, selectedVolume]);

  const trimmedQuery = query.trim().toLowerCase();
  const showArticleResults = trimmedQuery.length > 0;

  const filteredArticles = useMemo(() => {
    if (!showArticleResults) return [];
    return articles.filter((art) => {
      if (
        selectedVolume !== "ALL" &&
        art.issue.volume.volumeNumber !== Number(selectedVolume)
      ) {
        return false;
      }
      const authorMatch = art.authors.some((a) =>
        a.fullName.toLowerCase().includes(trimmedQuery)
      );
      const keywordMatch = art.keywords.some((k) =>
        k.toLowerCase().includes(trimmedQuery)
      );
      return (
        art.title.toLowerCase().includes(trimmedQuery) ||
        art.paperId.toLowerCase().includes(trimmedQuery) ||
        (art.registrationId?.toLowerCase().includes(trimmedQuery) ?? false) ||
        (art.doi?.toLowerCase().includes(trimmedQuery) ?? false) ||
        authorMatch ||
        keywordMatch
      );
    });
  }, [articles, selectedVolume, trimmedQuery, showArticleResults]);

  const totalPages = Math.max(1, Math.ceil(filteredArticles.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedArticles = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredArticles.slice(start, start + pageSize);
  }, [filteredArticles, safePage]);

  return (
    <div className="space-y-8">
      <div className="liquid-glass rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search all archived articles by title, author, Paper ID, DOI, or keyword..."
            aria-label="Search archived articles"
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300/80 bg-white/80 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
          />
        </div>

        <select
          value={selectedVolume}
          onChange={(e) => setSelectedVolume(e.target.value)}
          aria-label="Filter by volume and year"
          className="rounded-xl border border-slate-300/80 px-3.5 py-2 text-sm bg-white/80 focus:outline-none focus:ring-2 focus:ring-navy"
        >
          <option value="ALL">All Volumes &amp; Years ({articles.length} Articles)</option>
          {volumes.map((vol) => (
            <option key={vol.id} value={String(vol.volumeNumber)}>
              {vol.title} ({vol.issues.reduce((s, i) => s + i._count.articles, 0)} Articles)
            </option>
          ))}
        </select>
      </div>

      {showArticleResults ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h3 className="text-lg font-serif font-bold text-navy">
              Matching Articles ({filteredArticles.length})
            </h3>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-xs font-semibold text-emeraldAction hover:underline"
            >
              Clear search &amp; view issues
            </button>
          </div>

          {filteredArticles.length === 0 ? (
            <div className="liquid-glass rounded-2xl p-10 text-center text-sm text-slate-600">
              No archived articles matched your search criteria.
            </div>
          ) : (
            <>
              <div className="space-y-4">
                {paginatedArticles.map((article) => (
                  <ArticleCard
                    key={article.id}
                    article={article}
                    volumeNumber={article.issue.volume.volumeNumber}
                    issueNumber={article.issue.issueNumber}
                    publicationYear={article.issue.volume.publicationYear}
                  />
                ))}
              </div>

              {totalPages > 1 && (
                <nav
                  aria-label="Archived articles pagination"
                  className="liquid-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <p className="text-xs text-slate-600 font-medium">
                    Showing {(safePage - 1) * pageSize + 1}–
                    {Math.min(safePage * pageSize, filteredArticles.length)} of{" "}
                    {filteredArticles.length} articles
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={safePage <= 1}
                      className="liquid-pill inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/80 text-xs font-semibold text-navy border border-slate-200 disabled:opacity-40 hover:bg-navy-50 transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                      (num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setPage(num)}
                          aria-current={num === safePage ? "page" : undefined}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                            num === safePage
                              ? "bg-navy text-white"
                              : "bg-white/80 text-slate-700 border border-slate-200 hover:bg-navy-50"
                          }`}
                        >
                          {num}
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                      disabled={safePage >= totalPages}
                      className="liquid-pill inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/80 text-xs font-semibold text-navy border border-slate-200 disabled:opacity-40 hover:bg-navy-50 transition-colors"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </nav>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="space-y-10">
          {filteredVolumes.map((vol) => (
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
                          Iss {issue.issueNumber}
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
                          Issue {issue.issueNumber}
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
                      href={`/archives/${vol.volumeNumber}/${issue.issueNumber}`}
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
      )}
    </div>
  );
}
