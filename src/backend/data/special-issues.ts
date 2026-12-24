/** Small presentation helpers shared by the Special Issues / Conferences pages. */

/** "2026-10-20T00:00:00Z" -> "20 Oct 2026" (dates are stored as UTC midnight). */
export function formatEventDate(d: Date | string | null | undefined): string | null {
  if (!d) return null;
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "Conference" for conference proceedings, otherwise "Special Issue". */
export function specialIssueKind(title: string | null | undefined): "Conference" | "Special Issue" {
  return title && /conference/i.test(title) ? "Conference" : "Special Issue";
}

/** Public URL of a special issue's page (falls back to the generic issue page). */
export function specialIssueHref(issue: {
  slug: string | null;
  issueNumber: number;
  volumeNumber: number;
}): string {
  return issue.slug
    ? `/special-issues/${issue.slug}`
    : `/archives/${issue.volumeNumber}/${issue.issueNumber}`;
}
