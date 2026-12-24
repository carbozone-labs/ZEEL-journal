import Link from "next/link";
import { getDownloadTemplates, getJournalConfig } from "@backend/data/journal-data";
import { getCurrentIssueWithArticles } from "@backend/data/publications-data";
import { IssueArticleFeed } from "@frontend/components/publications/IssueArticleFeed";

export const dynamic = "force-dynamic";

export default async function CurrentIssuePage() {
  const [config, issue, templates] = await Promise.all([
    getJournalConfig(),
    getCurrentIssueWithArticles(),
    getDownloadTemplates(),
  ]);

  if (!issue) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-serif font-bold text-navy">
          No Current Issue Published Yet
        </h1>
        <p className="text-sm text-slate-600">
          Please check our archives or submit your manuscript for the upcoming
          issue.
        </p>
        <Link
          href="/submit-paper"
          className="liquid-btn inline-block px-5 py-2.5 rounded-full bg-emeraldAction text-white text-sm font-semibold"
        >
          Submit Paper
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <IssueArticleFeed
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
