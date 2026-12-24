import { NextResponse } from "next/server";
import { requirePermission } from "@backend/auth/rbac";
import { computeJournalAnalytics, parseAnalyticsRange } from "@backend/integrations/analytics";

function csvEscape(val: string | number | null): string {
  const s = val === null ? "" : String(val);
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  const auth = await requirePermission("ANALYTICS_VIEW");
  if ("errorResponse" in auth) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const range = parseAnalyticsRange(searchParams.get("range"));
  const format = (searchParams.get("format") || "json").toLowerCase();

  const snapshot = await computeJournalAnalytics(range);

  if (format === "csv") {
    const lines = [
      ["Section", "Metric", "Value", "Extra"].map(csvEscape).join(","),
      ["Funnel", "Range", snapshot.range, snapshot.generatedAt].map(csvEscape).join(","),
      ["Funnel", "Total Submissions", snapshot.funnel.totalSubmissions, ""].map(csvEscape).join(","),
      ["Funnel", "Under Review", snapshot.funnel.underReview, ""].map(csvEscape).join(","),
      ["Funnel", "Revision Required", snapshot.funnel.revisionRequired, ""].map(csvEscape).join(","),
      ["Funnel", "Accepted", snapshot.funnel.accepted, ""].map(csvEscape).join(","),
      ["Funnel", "Rejected", snapshot.funnel.rejected, ""].map(csvEscape).join(","),
      ["Funnel", "Published", snapshot.funnel.published, ""].map(csvEscape).join(","),
      ["Revenue", "Verified INR", snapshot.revenue.inrTotal, "INR"].map(csvEscape).join(","),
      ["Revenue", "Verified USD", snapshot.revenue.usdTotal, "USD"].map(csvEscape).join(","),
      ...snapshot.topArticles.map((a) =>
        ["Top Article", a.paperId, a.viewCount, `Downloads: ${a.downloadCount}`]
          .map(csvEscape)
          .join(",")
      ),
    ];

    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="bjdd-analytics-${range}.csv"`,
      },
    });
  }

  return NextResponse.json({ success: true, analytics: snapshot });
}
