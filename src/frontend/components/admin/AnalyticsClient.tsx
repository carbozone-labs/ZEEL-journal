"use client";

import { useState } from "react";
import { BarChart3, Download } from "lucide-react";
import type { AnalyticsRange, AnalyticsSnapshot } from "@backend/integrations/analytics";

const RANGES: { id: AnalyticsRange; label: string }[] = [
  { id: "7d", label: "7 Days" },
  { id: "30d", label: "30 Days" },
  { id: "90d", label: "90 Days" },
  { id: "1y", label: "1 Year" },
  { id: "all", label: "All Time" },
];

export function AnalyticsClient({
  initial,
}: {
  initial: AnalyticsSnapshot;
}) {
  const [data, setData] = useState<AnalyticsSnapshot>(initial);
  const [loading, setLoading] = useState(false);

  async function selectRange(range: AnalyticsRange) {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/analytics?range=${range}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        success: boolean;
        analytics?: AnalyticsSnapshot;
      };
      if (json.success && json.analytics) {
        setData(json.analytics);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-navy flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-gold" />
            <span>Analytics &amp; Transparency Reports</span>
          </h1>
          <p className="text-sm text-slate-600">
            Real PostgreSQL pipeline, turnaround, reviewer workload, and readership metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              disabled={loading}
              onClick={() => selectRange(r.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                data.range === r.id
                  ? "bg-navy text-white border-navy"
                  : "bg-white text-navy border-slate-300 hover:bg-slate-50"
              }`}
            >
              {r.label}
            </button>
          ))}
          <a
            href={`/api/admin/analytics?range=${data.range}&format=csv`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emeraldAction text-white text-xs font-semibold hover:bg-emeraldAction-700"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </a>
        </div>
      </div>

      {/* Funnel & Rates */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-4">
        {[
          { label: "Total Submissions", val: data.funnel.totalSubmissions },
          { label: "Under Review", val: data.funnel.underReview },
          { label: "Revision Stage", val: data.funnel.revisionRequired + data.funnel.revisionSubmitted },
          { label: "Accepted", val: data.funnel.accepted },
          { label: "Rejected", val: data.funnel.rejected },
          { label: "Published", val: data.funnel.published },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm"
          >
            <p className="text-[11px] font-semibold uppercase text-slate-500">
              {card.label}
            </p>
            <p className="text-2xl font-serif font-bold text-navy mt-1">
              {card.val}
            </p>
          </div>
        ))}
      </div>

      {/* Turnaround, Rates & Currency-Separated Revenue */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2">
          <h2 className="text-sm font-serif font-bold text-navy">
            Decision Rates
          </h2>
          <p className="text-xs text-slate-600">
            Acceptance Rate:{" "}
            <strong className="text-emeraldAction-700">
              {data.funnel.acceptanceRatePct !== null
                ? `${data.funnel.acceptanceRatePct}%`
                : "Not recorded"}
            </strong>
          </p>
          <p className="text-xs text-slate-600">
            Rejection Rate:{" "}
            <strong className="text-red-700">
              {data.funnel.rejectionRatePct !== null
                ? `${data.funnel.rejectionRatePct}%`
                : "Not recorded"}
            </strong>
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2">
          <h2 className="text-sm font-serif font-bold text-navy">
            Average Turnaround (Days)
          </h2>
          <p className="text-xs text-slate-600">
            Submission → First Decision:{" "}
            <strong className="text-navy">
              {data.turnaroundDays.avgSubmissionToFirstDecision !== null
                ? `${data.turnaroundDays.avgSubmissionToFirstDecision}d`
                : "Not recorded"}
            </strong>
          </p>
          <p className="text-xs text-slate-600">
            Submission → Acceptance:{" "}
            <strong className="text-navy">
              {data.turnaroundDays.avgSubmissionToAcceptance !== null
                ? `${data.turnaroundDays.avgSubmissionToAcceptance}d`
                : "Not recorded"}
            </strong>
          </p>
          <p className="text-xs text-slate-600">
            Acceptance → Publication:{" "}
            <strong className="text-navy">
              {data.turnaroundDays.avgAcceptanceToPublication !== null
                ? `${data.turnaroundDays.avgAcceptanceToPublication}d`
                : "Not recorded"}
            </strong>
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2">
          <h2 className="text-sm font-serif font-bold text-navy">
            Verified APC Revenue (Currency Separated)
          </h2>
          <p className="text-sm font-bold text-navy">
            INR ₹{data.revenue.inrTotal.toLocaleString("en-IN")}
          </p>
          <p className="text-sm font-bold text-emeraldAction-700">
            USD ${data.revenue.usdTotal.toLocaleString("en-US")}
          </p>
        </div>
      </div>

      {/* Reviewer Workload */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-serif font-bold text-navy">
            Reviewer Workload &amp; On-Time Completion (Blinded)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-surface text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Reviewer</th>
                <th className="px-4 py-3">Assigned</th>
                <th className="px-4 py-3">Completed</th>
                <th className="px-4 py-3">Declined</th>
                <th className="px-4 py-3">On-Time</th>
                <th className="px-4 py-3">Avg Days</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.reviewerWorkload.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                    No reviewer assignments in this period.
                  </td>
                </tr>
              ) : (
                data.reviewerWorkload.map((rw) => (
                  <tr key={rw.reviewerId}>
                    <td className="px-4 py-3 font-semibold text-navy">
                      {rw.reviewerName}
                    </td>
                    <td className="px-4 py-3">{rw.totalAssigned}</td>
                    <td className="px-4 py-3">{rw.completedCount}</td>
                    <td className="px-4 py-3">{rw.declinedCount}</td>
                    <td className="px-4 py-3">{rw.onTimeCount}</td>
                    <td className="px-4 py-3">
                      {rw.avgReviewDays !== null ? `${rw.avgReviewDays}d` : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Top Articles & Issue Readership */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-serif font-bold text-navy">
              Top Viewed &amp; Downloaded Articles
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {data.topArticles.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">
                No published articles in this period.
              </p>
            ) : (
              data.topArticles.map((art) => (
                <div key={art.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-mono font-bold text-navy">
                      {art.paperId} • {art.issueLabel}
                    </p>
                    <p className="text-xs text-slate-700 truncate">{art.title}</p>
                  </div>
                  <div className="text-right shrink-0 text-xs">
                    <p className="font-semibold text-navy">{art.viewCount} views</p>
                    <p className="text-slate-500">{art.downloadCount} downloads</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-serif font-bold text-navy">
              Issue Readership Metrics
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {data.issueReadership.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">
                No issues recorded yet.
              </p>
            ) : (
              data.issueReadership.map((iss) => (
                <div key={iss.issueId} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-navy">{iss.label}</p>
                    <p className="text-[11px] text-slate-500">
                      {iss.articleCount} article(s)
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <p className="font-semibold text-navy">{iss.totalViews} views</p>
                    <p className="text-slate-500">{iss.totalDownloads} downloads</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
