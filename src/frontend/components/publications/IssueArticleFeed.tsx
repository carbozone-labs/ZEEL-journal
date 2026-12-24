"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  Layers,
} from "lucide-react";
import {
  ArticleCard,
  type ArticleCardData,
} from "@frontend/components/publications/ArticleCard";
import { LiquidReveal } from "@frontend/components/ui/LiquidMotion";

export interface SpecialIssueInfo {
  title: string;
  kind: "Conference" | "Special Issue";
  organizer: string | null;
  /** Pre-formatted, e.g. "20 Oct 2026"; null when not announced. */
  eventDateLabel: string | null;
  bannerUrl: string | null;
  description: string | null;
}

interface IssueArticleFeedProps {
  /** Present only for special issues / conferences. */
  special?: SpecialIssueInfo;
  volumeNumber: number;
  publicationYear: number;
  issueNumber: number;
  issueType: string;
  periodLabel: string;
  issnOnline: string;
  issnPrint: string;
  journalShortTitle: string;
  articles: ArticleCardData[];
  templates: { id: string; title: string; fileType: string; fileUrl: string }[];
}

type SortKey = "order" | "title" | "year";

const PAGE_SIZE = 10;

const INDEXING_MINI = [
  "Google Scholar",
  "Zenodo",
  "ORCID",
  "ISSN",
  "ROAD",
  "ResearchGate",
];

export function IssueArticleFeed({
  special,
  volumeNumber,
  publicationYear,
  issueNumber,
  issueType,
  periodLabel,
  issnOnline,
  issnPrint,
  journalShortTitle,
  articles,
  templates,
}: IssueArticleFeedProps) {
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("order");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? articles.filter((art) => {
          const authorMatch = art.authors.some((a) =>
            a.fullName.toLowerCase().includes(q)
          );
          const keywordMatch = art.keywords.some((k) =>
            k.toLowerCase().includes(q)
          );
          return (
            art.title.toLowerCase().includes(q) ||
            art.paperId.toLowerCase().includes(q) ||
            (art.doi?.toLowerCase().includes(q) ?? false) ||
            authorMatch ||
            keywordMatch
          );
        })
      : [...articles];

    if (sortBy === "title") {
      list.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === "year") {
      list.sort(
        (a, b) =>
          new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
    } else {
      list.sort((a, b) => a.serialNumber - b.serialNumber);
    }

    return list;
  }, [articles, query, sortBy]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const visible = filtered.slice(pageStart, pageStart + PAGE_SIZE);

  function goToPage(next: number) {
    setPage(next);
    document
      .getElementById("issue-article-list")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <aside className="lg:col-span-3 space-y-6">
        <div className="liquid-glass rounded-2xl p-4 space-y-2">
          <h2 className="text-sm font-serif font-bold text-navy border-b border-slate-200/70 pb-2">
            Journal Navigation
          </h2>
          <nav aria-label="Publication Sidebar" className="space-y-1 text-sm">
            <Link
              href="/current-issue"
              className="block px-3 py-2 rounded-xl hover:bg-white/70 text-slate-700 hover:text-navy font-medium transition-colors"
            >
              Current Issue
            </Link>
            <Link
              href="/archives"
              className="block px-3 py-2 rounded-xl hover:bg-white/70 text-slate-700 hover:text-navy font-medium transition-colors"
            >
              Volume Archives
            </Link>
            <Link
              href="/special-issues"
              className="block px-3 py-2 rounded-xl hover:bg-white/70 text-slate-700 hover:text-navy font-medium transition-colors"
            >
              Special Issues
            </Link>
            <Link
              href="/submit-paper"
              className="liquid-pill block px-3 py-2 rounded-xl bg-emeraldAction-50/90 text-emeraldAction-700 font-semibold"
            >
              Submit Manuscript
            </Link>
          </nav>
        </div>

        <div className="liquid-glass rounded-2xl p-4 space-y-3">
          <h2 className="text-sm font-serif font-bold text-navy border-b border-slate-200/70 pb-2">
            Indexing Partners
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {INDEXING_MINI.map((partner) => (
              <div
                key={partner}
                className="liquid-pill text-[11px] font-semibold text-navy bg-white/75 border border-white/80 rounded-lg px-2 py-1.5 text-center"
              >
                {partner}
              </div>
            ))}
          </div>
        </div>

        <div className="liquid-glass rounded-2xl p-4 space-y-3">
          <h2 className="text-sm font-serif font-bold text-navy border-b border-slate-200/70 pb-2">
            Quick Downloads
          </h2>
          <ul className="space-y-2 text-xs">
            {templates.map((tpl) => (
              <li key={tpl.id}>
                <a
                  href={tpl.fileUrl}
                  download
                  className="inline-flex items-center gap-2 text-slate-700 hover:text-emeraldAction font-medium transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-gold-600 shrink-0" />
                  <span>
                    {tpl.title} (.{tpl.fileType.toLowerCase()})
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <div className="lg:col-span-9 space-y-6">
        {special?.bannerUrl && (
          <div className="rounded-2xl overflow-hidden border border-white/70 shadow-md bg-slate-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={special.bannerUrl}
              alt={special.title}
              className="w-full h-44 sm:h-64 object-cover"
            />
          </div>
        )}
        <div className="liquid-glass-dark text-white rounded-2xl p-6 border border-gold/40 flex flex-col sm:flex-row sm:items-center gap-6">
          <div className="w-24 h-32 rounded-xl bg-navy-900/90 border-2 border-gold p-3 flex flex-col justify-between shrink-0 text-center shadow-md">
            <span className="text-[10px] font-bold text-gold uppercase">
              {journalShortTitle}
            </span>
            <div>
              <p className="text-sm font-serif font-bold">Vol. {volumeNumber}</p>
              <p className="text-xs text-slate-300">
                {special ? special.kind : `Issue ${issueNumber}`}
              </p>
            </div>
            <span className="text-[9px] text-slate-400 border-t border-white/15 pt-1">
              {publicationYear}
            </span>
          </div>

          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="liquid-pill px-3 py-0.5 rounded-full text-xs font-semibold bg-gold text-white">
                {special
                  ? special.kind
                  : issueType === "SPECIAL_CONFERENCE"
                    ? "Special / Conference Issue"
                    : "Regular Issue"}
              </span>
              <span className="liquid-pill inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-semibold bg-emeraldAction text-white">
                <Layers className="w-3 h-3" aria-hidden="true" />
                Total Articles: {articles.length}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-white">
              {special
                ? special.title
                : `Volume ${volumeNumber}, Issue ${issueNumber} (${publicationYear})`}
            </h1>
            <p className="text-sm text-slate-200 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-gold shrink-0" />
              <span>
                {special
                  ? `Volume ${volumeNumber} (${publicationYear}) · ${periodLabel}`
                  : periodLabel}
              </span>
            </p>
            {special?.organizer && (
              <p className="text-sm text-slate-200">
                <span className="font-semibold text-gold">Hosted by:</span>{" "}
                {special.organizer}
              </p>
            )}
            {special?.eventDateLabel && (
              <p className="text-sm text-slate-200">
                <span className="font-semibold text-gold">Date:</span>{" "}
                {special.eventDateLabel}
              </p>
            )}
            {special?.description && (
              <p className="text-sm text-slate-200">{special.description}</p>
            )}
            <p className="text-xs text-slate-300">
              ISSN (Online): {issnOnline} | ISSN (Print): {issnPrint}
            </p>
          </div>
        </div>

        {articles.length === 0 ? (
          <div className="liquid-glass rounded-2xl p-10 text-center space-y-2">
            <p className="text-lg font-serif font-bold text-navy">
              {special ? "Coming Soon" : "No articles yet"}
            </p>
            <p className="text-sm text-slate-600">
              {special
                ? "Papers for this special issue will appear here once they are published."
                : "Articles for this issue will appear here once they are published."}
            </p>
          </div>
        ) : (
          <>
        <div className="liquid-glass rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search by title, author, Paper ID, DOI, or keyword..."
              aria-label="Search articles in this issue"
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300/80 bg-white/80 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as SortKey);
              setPage(1);
            }}
            aria-label="Sort articles"
            className="rounded-xl border border-slate-300/80 px-3.5 py-2 text-sm bg-white/80 focus:outline-none focus:ring-2 focus:ring-navy"
          >
            <option value="order">Sort: Article Order</option>
            <option value="title">Sort: Title A–Z</option>
            <option value="year">Sort: Publication Date</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="liquid-glass rounded-2xl p-10 text-center text-sm text-slate-600">
            No articles matched your search criteria.
          </div>
        ) : (
          <div id="issue-article-list" className="space-y-4 scroll-mt-24">
            {visible.map((article, idx) => (
              <LiquidReveal key={article.id} delayMs={idx * 60}>
                <ArticleCard
                  article={article}
                  volumeNumber={volumeNumber}
                  issueNumber={issueNumber}
                  publicationYear={publicationYear}
                  specialIssueTitle={special?.title}
                />
              </LiquidReveal>
            ))}

            {pageCount > 1 && (
              <nav
                aria-label="Article pagination"
                className="liquid-glass rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <span className="text-slate-600">
                  Showing {pageStart + 1}–
                  {Math.min(pageStart + PAGE_SIZE, filtered.length)} of{" "}
                  {filtered.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    aria-label="Previous page"
                    className="liquid-pill inline-flex items-center px-2.5 py-1.5 rounded-full bg-white/80 text-navy font-semibold disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => goToPage(n)}
                      aria-current={n === currentPage ? "page" : undefined}
                      className={`liquid-pill px-3 py-1.5 rounded-full text-xs font-semibold ${
                        n === currentPage
                          ? "bg-navy text-white"
                          : "bg-white/80 text-navy"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={currentPage === pageCount}
                    aria-label="Next page"
                    className="liquid-pill inline-flex items-center px-2.5 py-1.5 rounded-full bg-white/80 text-navy font-semibold disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </nav>
            )}
          </div>
        )}
          </>
        )}
      </div>
    </div>
  );
}
