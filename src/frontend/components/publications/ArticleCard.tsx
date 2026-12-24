import Link from "next/link";
import {
  Download,
  ExternalLink,
  Eye,
  FileText,
  Unlock,
} from "lucide-react";

export interface ArticleCardAuthor {
  id: string;
  authorOrder: number;
  isCorresponding: boolean;
  fullName: string;
  designation: string;
  institution: string;
}

export interface ArticleCardData {
  id: string;
  serialNumber: number;
  paperId: string;
  registrationId: string | null;
  title: string;
  abstract: string;
  keywords: string[];
  doi: string | null;
  pageRange: string | null;
  viewCount: number;
  downloadCount: number;
  publishedAt: string | Date;
  /** Empty string / undefined when no PDF is available for the article. */
  publishedPdfUrl?: string;
  authors: ArticleCardAuthor[];
}

interface ArticleCardProps {
  article: ArticleCardData;
  volumeNumber: number;
  issueNumber: number;
  publicationYear: number;
  /** Set for special issues / conferences: shown instead of "Vol. X, Issue Y". */
  specialIssueTitle?: string | null;
}

export function ArticleCard({
  article,
  volumeNumber,
  issueNumber,
  publicationYear,
  specialIssueTitle,
}: ArticleCardProps) {
  const serial = String(article.serialNumber).padStart(2, "0");

  return (
    <article className="liquid-glass-card rounded-2xl p-5 sm:p-6">
      <div className="relative z-10 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="liquid-pill px-2.5 py-0.5 rounded-full bg-navy text-gold font-mono text-xs font-bold">
              #{serial}
            </span>
            <span className="liquid-pill px-2.5 py-0.5 rounded-full bg-navy-50/90 text-navy text-xs font-semibold border border-navy-100">
              Research Article
            </span>
            <span className="liquid-pill inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emeraldAction-50/90 text-emeraldAction-700 text-xs font-semibold border border-emeraldAction-100">
              <Unlock className="w-3 h-3" aria-hidden="true" />
              Open Access
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600 font-medium">
            <span className="inline-flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              {article.viewCount}
            </span>
            <span className="inline-flex items-center gap-1">
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {article.downloadCount}
            </span>
          </div>
        </div>

        <h3 className="text-base sm:text-lg font-serif font-semibold text-navy leading-normal">
          <Link
            href={`/article/${encodeURIComponent(article.paperId)}`}
            className="hover:text-gold-600 transition-colors"
          >
            {article.title}
          </Link>
        </h3>

        <p className="text-sm text-slate-700 font-medium">
          {article.authors.map((a, idx) => (
            <span key={a.id}>
              {a.fullName}
              {a.isCorresponding ? (
                <sup
                  className="text-gold-700 font-bold"
                  title="Corresponding Author"
                >
                  *
                </sup>
              ) : null}
              {idx < article.authors.length - 1 ? ", " : ""}
            </span>
          ))}
        </p>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-700 bg-white/60 backdrop-blur-sm rounded-xl px-3.5 py-2 border border-white/70">
          <span>
            <strong>Year:</strong> {publicationYear}
          </span>
          <span>
            {specialIssueTitle ? (
              <>
                <strong>Vol. {volumeNumber}:</strong> {specialIssueTitle}
              </>
            ) : (
              <>
                <strong>Vol/Issue:</strong> Vol. {volumeNumber}, Issue {issueNumber}
              </>
            )}
          </span>
          <span>
            <strong>Paper ID:</strong> {article.paperId}
          </span>
          {article.registrationId && (
            <span>
              <strong>Reg. ID:</strong> {article.registrationId}
            </span>
          )}
          {article.pageRange && (
            <span>
              <strong>Pages:</strong> {article.pageRange}
            </span>
          )}
          {article.doi && (
            <a
              href={`https://doi.org/${article.doi}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-emeraldAction font-semibold hover:underline"
            >
              DOI: {article.doi}
            </a>
          )}
        </div>

        <p className="text-sm text-slate-700 line-clamp-3 leading-relaxed">
          {article.abstract}
        </p>

        {article.keywords.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {article.keywords.map((kw) => (
              <span
                key={kw}
                className="liquid-pill text-[11px] px-2.5 py-0.5 rounded-full bg-white/75 text-slate-700 border border-slate-200/80"
              >
                {kw}
              </span>
            ))}
          </div>
        )}

        <div className="pt-2 border-t border-slate-200/60 flex flex-wrap items-center gap-2.5">
          <Link
            href={`/article/${encodeURIComponent(article.paperId)}`}
            className="liquid-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-navy hover:bg-navy-600 text-white text-xs font-semibold"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>View Article</span>
          </Link>

          {article.publishedPdfUrl !== "" && (
            <a
              href={`/api/articles/${encodeURIComponent(article.id)}/download`}
              target="_blank"
              rel="noopener noreferrer"
              className="liquid-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emeraldAction hover:bg-emeraldAction-700 text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download PDF</span>
            </a>
          )}

          {article.doi && (
            <a
              href={`https://doi.org/${article.doi}`}
              target="_blank"
              rel="noopener noreferrer"
              className="liquid-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-300/80 bg-white/80 hover:bg-white text-navy text-xs font-semibold"
            >
              <ExternalLink
                className="w-3.5 h-3.5 text-gold-600"
                aria-hidden="true"
              />
              <span>View DOI</span>
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
