import { notFound, redirect } from "next/navigation";
import { getDownloadTemplates, getJournalConfig } from "@backend/data/journal-data";
import { getIssueByVolumeAndNumber } from "@backend/data/publications-data";
import { IssueArticleFeed } from "@frontend/components/publications/IssueArticleFeed";

export const dynamic = "force-dynamic";

export default async function ArchiveIssuePage({
  params,
}: {
  params: Promise<{ volume: string; issue: string }>;
}) {
  const { volume, issue } = await params;
  const volNum = Number(volume);
  const issNum = Number(issue);

  if (!Number.isInteger(volNum) || !Number.isInteger(issNum)) {
    notFound();
  }

  const [config, issueRecord, templates] = await Promise.all([
    getJournalConfig(),
    getIssueByVolumeAndNumber(volNum, issNum),
    getDownloadTemplates(),
  ]);

  if (!issueRecord) {
    notFound();
  }

  if (issueRecord.issueType === "SPECIAL_CONFERENCE" && issueRecord.slug) {
    redirect(`/special-issues/${issueRecord.slug}`);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <IssueArticleFeed
        volumeNumber={issueRecord.volume.volumeNumber}
        publicationYear={issueRecord.volume.publicationYear}
        issueNumber={issueRecord.issueNumber}
        issueType={issueRecord.issueType}
        periodLabel={issueRecord.periodLabel}
        issnOnline={config.issnOnline}
        issnPrint={config.issnPrint}
        journalShortTitle={config.journalShortTitle}
        articles={issueRecord.articles}
        templates={templates}
      />
    </div>
  );
}
