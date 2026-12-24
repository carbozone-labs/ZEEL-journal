import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getDownloadTemplates, getJournalConfig } from "@backend/data/journal-data";
import { getSpecialIssue } from "@backend/data/publications-data";
import { formatEventDate, specialIssueKind } from "@backend/data/special-issues";
import { IssueArticleFeed } from "@frontend/components/publications/IssueArticleFeed";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const issue = await getSpecialIssue(decodeURIComponent(id));
  if (!issue) return { title: "Special Issue Not Found" };
  return {
    title: issue.title ?? "Special Issue",
    description: issue.organizer
      ? `${issue.title} - hosted by ${issue.organizer}`
      : (issue.title ?? undefined),
  };
}

export default async function SpecialIssueDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [config, issue, templates] = await Promise.all([
    getJournalConfig(),
    getSpecialIssue(decodeURIComponent(id)),
    getDownloadTemplates(),
  ]);

  if (!issue) notFound();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-5">
      <Link
        href="/special-issues"
        className="liquid-pill inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/80 text-sm font-semibold text-navy hover:text-gold-600"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>All Special Issues & Conferences</span>
      </Link>

      <IssueArticleFeed
        special={{
          title: issue.title ?? `Special Issue ${issue.issueNumber}`,
          kind: specialIssueKind(issue.title),
          organizer: issue.organizer,
          eventDateLabel: formatEventDate(issue.eventDate),
          bannerUrl: issue.coverImageUrl,
          description: issue.description,
        }}
        volumeNumber={issue.volume.volumeNumber}
        publicationYear={issue.volume.publicationYear}
        issueNumber={issue.issueNumber}
        issueType={issue.issueType}
        periodLabel={issue.periodLabel}
        issnOnline={config.issnOnline}
        issnPrint={config.issnPrint}
        journalShortTitle={config.journalShortTitle}
        articles={issue.articles}
        templates={templates}
      />
    </div>
  );
}
