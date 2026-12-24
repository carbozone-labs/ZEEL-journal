import { redirect } from "next/navigation";

export default async function ArchiveVolumeIssueRedirectPage({
  params,
}: {
  params: Promise<{ vol: string; issue: string }>;
}) {
  const { vol, issue } = await params;
  redirect(`/archives/${encodeURIComponent(vol)}/${encodeURIComponent(issue)}`);
}
