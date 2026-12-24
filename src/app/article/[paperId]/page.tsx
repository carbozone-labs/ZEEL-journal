import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Download,
  ExternalLink,
  Eye,
  Unlock,
} from "lucide-react";
import { getJournalConfig } from "@backend/data/journal-data";
import {
  getArticleByPaperId,
  incrementArticleView,
} from "@backend/data/publications-data";
import { CitationWidget } from "@frontend/components/publications/CitationWidget";
import { CertificateDownloadMenu } from "@frontend/components/publications/CertificateDownloadMenu";

export const dynamic = "force-dynamic";

function formatScholarDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}/${m}/${d}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ paperId: string }>;
}): Promise<Metadata> {
  const { paperId } = await params;
  const decodedId = decodeURIComponent(paperId);
  const [config, article] = await Promise.all([
    getJournalConfig(),
    getArticleByPaperId(decodedId),
  ]);

  if (!article) {
    return { title: "Article Not Found" };
  }

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bjddjournal.org";
  const hasPdf = Boolean(article.publishedPdfUrl);
  const pdfUrl = article.publishedPdfUrl.startsWith("http")
    ? article.publishedPdfUrl
    : `${baseUrl}/api/articles/${encodeURIComponent(article.id)}/download`;

  const otherMeta: Record<string, string | string[]> = {
    citation_journal_title: config.journalTitle,
    citation_issn: config.issnOnline,
    citation_title: article.title,
    citation_author: article.authors.map((a) => a.fullName),
    citation_publication_date: formatScholarDate(article.publishedAt),
    citation_volume: String(article.issue.volume.volumeNumber),
  };
  // Special issues have no public issue number (internal numbering only).
  if (article.issue.issueType !== "SPECIAL_CONFERENCE") {
    otherMeta.citation_issue = String(article.issue.issueNumber);
  }
  if (hasPdf) otherMeta.citation_pdf_url = pdfUrl;

  if (article.doi) {
    otherMeta.citation_doi = article.doi;
  }

  return {
    title: `${article.title} | ${config.journalShortTitle}`,
    description: article.abstract.slice(0, 160),
    other: otherMeta,
  };
}

export default async function ArticleDetailPage({
  params,
}: {
  params: Promise<{ paperId: string }>;
}) {
  const { paperId } = await params;
  const decodedId = decodeURIComponent(paperId);
  const [config, article] = await Promise.all([
    getJournalConfig(),
    getArticleByPaperId(decodedId),
  ]);

  if (!article) {
    notFound();
  }

  await incrementArticleView(article.id);
  const displayedViews = article.viewCount + 1;
  const hasPdf = Boolean(article.publishedPdfUrl);
  const isSpecialIssue = article.issue.issueType === "SPECIAL_CONFERENCE";
  const downloadHref = `/api/articles/${encodeURIComponent(article.id)}/download`;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bjddjournal.org";
  const scholarlyJsonLd = {
    "@context": "https://schema.org",
    "@type": "ScholarlyArticle",
    headline: article.title,
    datePublished: article.publishedAt.toISOString(),
    identifier: article.doi || article.paperId,
    author: article.authors.map((a) => ({
      "@type": "Person",
      name: a.fullName,
      ...(a.institution
        ? { affiliation: { "@type": "Organization", name: a.institution } }
        : {}),
    })),
    isPartOf: {
      "@type": "PublicationIssue",
      ...(isSpecialIssue
        ? { name: article.issue.title ?? "Special Issue" }
        : { issueNumber: String(article.issue.issueNumber) }),
      isPartOf: {
        "@type": "PublicationVolume",
        volumeNumber: String(article.issue.volume.volumeNumber),
      },
    },
    publisher: {
      "@type": "Organization",
      name: config.journalTitle,
      url: siteUrl,
    },
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(scholarlyJsonLd) }}
      />
      <Link
        href={
          isSpecialIssue && article.issue.slug
            ? `/special-issues/${article.issue.slug}`
            : `/archives/${article.issue.volume.volumeNumber}/${article.issue.issueNumber}`
        }
        className="liquid-pill inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/80 text-sm font-semibold text-navy hover:text-gold-600"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>
          {isSpecialIssue ? (
            <>Back to {article.issue.title ?? "Special Issue"}</>
          ) : (
            <>
              Back to Volume {article.issue.volume.volumeNumber}, Issue{" "}
              {article.issue.issueNumber}
            </>
          )}
        </span>
      </Link>

      {article.notices && article.notices.length > 0 && (
        <div className="space-y-3">
          {article.notices.map((notice) => {
            const isRetraction = notice.noticeType === "RETRACTION";
            return (
              <div
                key={notice.id}
                role="alert"
                className={`rounded-2xl p-5 border-2 space-y-1.5 ${
                  isRetraction
                    ? "bg-red-50 border-red-400 text-red-900"
                    : "bg-amber-50 border-amber-400 text-amber-900"
                }`}
              >
                <p className="text-xs font-bold uppercase tracking-wider">
                  {notice.noticeType.replace(/_/g, " ")} NOTICE • Effective{" "}
                  {notice.effectiveDate.toISOString().slice(0, 10)}
                </p>
                <h2 className="text-base font-serif font-bold">
                  {notice.noticeTitle}
                </h2>
                <p className="text-sm whitespace-pre-line">
                  {notice.noticeBody}
                </p>
              </div>
            );
          })}
        </div>
      )}

      <article className="liquid-glass rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="liquid-pill px-3 py-0.5 rounded-full bg-navy-50/90 text-navy text-xs font-semibold border border-navy-100">
              Research Article
            </span>
            <span className="liquid-pill inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-emeraldAction-50/90 text-emeraldAction-700 text-xs font-semibold border border-emeraldAction-100">
              <Unlock className="w-3 h-3" aria-hidden="true" />
              Open Access (CC BY 4.0)
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1">
              <Eye className="w-4 h-4 text-navy" aria-hidden="true" />
              {displayedViews} Views
            </span>
            <span className="inline-flex items-center gap-1">
              <Download
                className="w-4 h-4 text-emeraldAction"
                aria-hidden="true"
              />
              {article.downloadCount} Downloads
            </span>
          </div>
        </div>

        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-navy leading-snug">
          {article.title}
        </h1>

        <div className="space-y-2 border-y border-slate-200/70 py-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Authors &amp; Affiliations
          </h2>
          <ul className="space-y-1.5 text-sm">
            {article.authors.map((a) => (
              <li key={a.id} className="text-slate-700">
                <strong className="text-navy">{a.fullName}</strong>
                {a.isCorresponding && (
                  <span className="liquid-pill ml-1.5 px-2 py-0.5 rounded-full text-xs font-bold bg-gold-50 text-gold-700 border border-gold-100">
                    Corresponding Author
                  </span>
                )}
                {[a.designation, a.institution].filter(Boolean).length > 0 && (
                  <>
                    {" "}
                    — {[a.designation, a.institution].filter(Boolean).join(", ")}
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white/60 backdrop-blur-sm rounded-xl p-4 border border-white/80 text-xs sm:text-sm">
          <div>
            <span className="text-slate-500 block">Paper ID</span>
            <strong className="text-navy">{article.paperId}</strong>
          </div>
          {article.registrationId && (
            <div>
              <span className="text-slate-500 block">Registration ID</span>
              <strong className="text-navy">{article.registrationId}</strong>
            </div>
          )}
          <div>
            <span className="text-slate-500 block">Published Date</span>
            <strong className="text-navy inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-gold-600" />
              {article.publishedAt.toISOString().slice(0, 10)}
            </strong>
          </div>
          <div>
            <span className="text-slate-500 block">Pages</span>
            <strong className="text-navy">{article.pageRange ?? "—"}</strong>
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-serif font-bold text-navy leading-snug">
            Abstract
          </h2>
          <p className="text-base text-slate-700 leading-relaxed">
            {article.abstract}
          </p>
        </div>

        {article.keywords.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Keywords
          </h2>
          <div className="flex flex-wrap gap-2">
            {article.keywords.map((kw) => (
              <span
                key={kw}
                className="liquid-pill px-3 py-1 rounded-full bg-white/80 text-navy text-xs font-medium border border-navy-100"
              >
                {kw}
              </span>
            ))}
          </div>
        </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          {hasPdf ? (
            <a
              href={downloadHref}
              target="_blank"
              rel="noopener noreferrer"
              className="liquid-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emeraldAction hover:bg-emeraldAction-700 text-white text-sm font-semibold"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download Full-Text PDF</span>
            </a>
          ) : (
            <span className="text-sm font-medium text-slate-600">
              Full-text PDF is not available online yet.
            </span>
          )}

          {article.doi && (
            <a
              href={`https://doi.org/${article.doi}`}
              target="_blank"
              rel="noopener noreferrer"
              className="liquid-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-slate-300/80 bg-white/85 hover:bg-white text-navy text-sm font-semibold"
            >
              <ExternalLink
                className="w-4 h-4 text-gold-600"
                aria-hidden="true"
              />
              <span>DOI: {article.doi}</span>
            </a>
          )}

          <CertificateDownloadMenu
            articleId={article.id}
            authors={article.authors.map((a) => ({
              authorOrder: a.authorOrder,
              fullName: a.fullName,
            }))}
          />
        </div>

        {article.versions && article.versions.length > 0 && (
          <div className="pt-4 border-t border-slate-200/70 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Published Version History
            </h3>
            <div className="flex flex-wrap gap-2">
              {article.versions.map((ver) => (
                <a
                  key={ver.id}
                  href={ver.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="liquid-pill inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 border border-slate-200 text-xs font-semibold text-navy hover:bg-white"
                >
                  <span>
                    v{ver.versionNumber} ({ver.versionLabel.replace(/_/g, " ")})
                  </span>
                </a>
              ))}
            </div>
          </div>
        )}
      </article>

      <CitationWidget
        title={article.title}
        journalTitle={config.journalTitle}
        authors={article.authors.map((a) => a.fullName)}
        year={article.issue.volume.publicationYear}
        volumeNumber={article.issue.volume.volumeNumber}
        issueNumber={article.issue.issueNumber}
        specialIssue={isSpecialIssue}
        pageRange={article.pageRange}
        doi={article.doi}
        paperId={article.paperId}
      />

      {hasPdf && (
        <section className="liquid-glass rounded-2xl p-5 space-y-3">
          <h2 className="text-lg font-serif font-bold text-navy">
            Article PDF Preview
          </h2>
          <div className="w-full h-[640px] rounded-xl overflow-hidden border border-white/70 bg-slate-100">
            <iframe
              src={article.publishedPdfUrl}
              title={`PDF preview for ${article.paperId}`}
              className="w-full h-full"
            />
          </div>
        </section>
      )}
    </div>
  );
}
