import { prisma } from "@backend/utils/prisma";

export type AnalyticsRange = "7d" | "30d" | "90d" | "1y" | "all";

export function parseAnalyticsRange(raw: string | null | undefined): AnalyticsRange {
  if (raw === "7d" || raw === "30d" || raw === "90d" || raw === "1y" || raw === "all") {
    return raw;
  }
  return "30d";
}

export function getRangeStartDate(range: AnalyticsRange): Date | null {
  const now = new Date();
  switch (range) {
    case "7d":
      return new Date(now.getTime() - 7 * 86400_000);
    case "30d":
      return new Date(now.getTime() - 30 * 86400_000);
    case "90d":
      return new Date(now.getTime() - 90 * 86400_000);
    case "1y":
      return new Date(now.getTime() - 365 * 86400_000);
    case "all":
      return null;
  }
}

export interface AnalyticsSnapshot {
  range: AnalyticsRange;
  generatedAt: string;
  funnel: {
    totalSubmissions: number;
    submitted: number;
    screening: number;
    underReview: number;
    revisionRequired: number;
    revisionSubmitted: number;
    accepted: number;
    rejected: number;
    published: number;
    acceptanceRatePct: number | null;
    rejectionRatePct: number | null;
  };
  turnaroundDays: {
    avgSubmissionToFirstDecision: number | null;
    avgSubmissionToAcceptance: number | null;
    avgAcceptanceToPublication: number | null;
  };
  revenue: {
    inrTotal: number;
    usdTotal: number;
  };
  reviewerWorkload: {
    reviewerId: string;
    reviewerName: string;
    totalAssigned: number;
    completedCount: number;
    declinedCount: number;
    onTimeCount: number;
    avgReviewDays: number | null;
  }[];
  topArticles: {
    id: string;
    paperId: string;
    title: string;
    viewCount: number;
    downloadCount: number;
    issueLabel: string;
  }[];
  issueReadership: {
    issueId: string;
    label: string;
    articleCount: number;
    totalViews: number;
    totalDownloads: number;
  }[];
}

function avgDays(values: number[]): number | null {
  if (values.length === 0) return null;
  const sum = values.reduce((a, b) => a + b, 0);
  return Math.round((sum / values.length) * 10) / 10;
}

export async function computeJournalAnalytics(
  range: AnalyticsRange
): Promise<AnalyticsSnapshot> {
  const since = getRangeStartDate(range);
  const dateFilter = since ? { gte: since } : undefined;

  const [
    submissions,
    decisions,
    articles,
    reviews,
    inrAgg,
    usdAgg,
    issues,
  ] = await Promise.all([
    prisma.submission.findMany({
      where: dateFilter ? { submittedAt: dateFilter } : undefined,
      select: {
        id: true,
        paperId: true,
        status: true,
        submittedAt: true,
      },
    }),
    prisma.editorialDecision.findMany({
      where: dateFilter ? { decidedAt: dateFilter } : undefined,
      select: {
        submissionId: true,
        decision: true,
        decidedAt: true,
        submission: {
          select: { submittedAt: true },
        },
      },
      orderBy: { decidedAt: "asc" },
    }),
    prisma.article.findMany({
      where: dateFilter ? { publishedAt: dateFilter } : undefined,
      select: {
        id: true,
        submissionId: true,
        paperId: true,
        title: true,
        viewCount: true,
        downloadCount: true,
        publishedAt: true,
        issue: {
          select: {
            issueNumber: true,
            volume: { select: { volumeNumber: true } },
          },
        },
      },
      orderBy: [{ viewCount: "desc" }, { downloadCount: "desc" }],
    }),
    prisma.reviewAssignment.findMany({
      where: dateFilter ? { assignedAt: dateFilter } : undefined,
      select: {
        reviewerId: true,
        invitationStatus: true,
        status: true,
        assignedAt: true,
        dueDate: true,
        reviewedAt: true,
        reviewer: {
          select: { fullName: true },
        },
      },
    }),
    prisma.submissionPayment.aggregate({
      where: {
        paymentStatus: "VERIFIED",
        currency: "INR",
        ...(dateFilter ? { verifiedAt: dateFilter } : {}),
      },
      _sum: { amount: true },
    }),
    prisma.submissionPayment.aggregate({
      where: {
        paymentStatus: "VERIFIED",
        currency: "USD",
        ...(dateFilter ? { verifiedAt: dateFilter } : {}),
      },
      _sum: { amount: true },
    }),
    prisma.issue.findMany({
      include: {
        volume: { select: { volumeNumber: true, publicationYear: true } },
        articles: {
          select: { viewCount: true, downloadCount: true },
        },
      },
      orderBy: [{ volume: { volumeNumber: "desc" } }, { issueNumber: "desc" }],
      take: 12,
    }),
  ]);

  const countByStatus = new Map<string, number>();
  for (const s of submissions) {
    countByStatus.set(s.status, (countByStatus.get(s.status) ?? 0) + 1);
  }

  const accepted =
    (countByStatus.get("ACCEPTED") ?? 0) + (countByStatus.get("PUBLISHED") ?? 0);
  const rejected = countByStatus.get("REJECTED") ?? 0;
  const decidedTotal = accepted + rejected;

  // Turnaround calculations
  const firstDecisionBySub = new Map<string, number>();
  const acceptanceDateBySub = new Map<string, Date>();

  for (const d of decisions) {
    if (!firstDecisionBySub.has(d.submissionId)) {
      const days =
        (d.decidedAt.getTime() - d.submission.submittedAt.getTime()) / 86400_000;
      if (days >= 0) firstDecisionBySub.set(d.submissionId, days);
    }
    if (d.decision === "ACCEPT" && !acceptanceDateBySub.has(d.submissionId)) {
      acceptanceDateBySub.set(d.submissionId, d.decidedAt);
    }
  }

  const subToAcceptDays: number[] = [];
  for (const d of decisions) {
    if (d.decision === "ACCEPT") {
      const days =
        (d.decidedAt.getTime() - d.submission.submittedAt.getTime()) / 86400_000;
      if (days >= 0) subToAcceptDays.push(days);
    }
  }

  const acceptToPublishDays: number[] = [];
  for (const a of articles) {
    if (a.submissionId && acceptanceDateBySub.has(a.submissionId)) {
      const accAt = acceptanceDateBySub.get(a.submissionId)!;
      const days = (a.publishedAt.getTime() - accAt.getTime()) / 86400_000;
      if (days >= 0) acceptToPublishDays.push(days);
    }
  }

  // Reviewer workload aggregation (blinded: no submission/author links exposed)
  const reviewerMap = new Map<
    string,
    {
      reviewerId: string;
      reviewerName: string;
      totalAssigned: number;
      completedCount: number;
      declinedCount: number;
      onTimeCount: number;
      reviewDurations: number[];
    }
  >();

  for (const r of reviews) {
    const existing = reviewerMap.get(r.reviewerId) ?? {
      reviewerId: r.reviewerId,
      reviewerName: r.reviewer.fullName,
      totalAssigned: 0,
      completedCount: 0,
      declinedCount: 0,
      onTimeCount: 0,
      reviewDurations: [],
    };

    existing.totalAssigned += 1;
    if (r.invitationStatus === "DECLINED") {
      existing.declinedCount += 1;
    }
    if (r.status === "COMPLETED" && r.reviewedAt) {
      existing.completedCount += 1;
      if (r.reviewedAt.getTime() <= r.dueDate.getTime()) {
        existing.onTimeCount += 1;
      }
      const d = (r.reviewedAt.getTime() - r.assignedAt.getTime()) / 86400_000;
      if (d >= 0) existing.reviewDurations.push(d);
    }
    reviewerMap.set(r.reviewerId, existing);
  }

  return {
    range,
    generatedAt: new Date().toISOString(),
    funnel: {
      totalSubmissions: submissions.length,
      submitted: countByStatus.get("SUBMITTED") ?? 0,
      screening: countByStatus.get("SCREENING") ?? 0,
      underReview: countByStatus.get("UNDER_REVIEW") ?? 0,
      revisionRequired: countByStatus.get("REVISION_REQUIRED") ?? 0,
      revisionSubmitted: countByStatus.get("REVISION_SUBMITTED") ?? 0,
      accepted: countByStatus.get("ACCEPTED") ?? 0,
      rejected,
      published: countByStatus.get("PUBLISHED") ?? 0,
      acceptanceRatePct:
        decidedTotal > 0 ? Math.round((accepted / decidedTotal) * 1000) / 10 : null,
      rejectionRatePct:
        decidedTotal > 0 ? Math.round((rejected / decidedTotal) * 1000) / 10 : null,
    },
    turnaroundDays: {
      avgSubmissionToFirstDecision: avgDays(Array.from(firstDecisionBySub.values())),
      avgSubmissionToAcceptance: avgDays(subToAcceptDays),
      avgAcceptanceToPublication: avgDays(acceptToPublishDays),
    },
    revenue: {
      inrTotal: Number(inrAgg._sum.amount ?? 0),
      usdTotal: Number(usdAgg._sum.amount ?? 0),
    },
    reviewerWorkload: Array.from(reviewerMap.values())
      .map((rw) => ({
        reviewerId: rw.reviewerId,
        reviewerName: rw.reviewerName,
        totalAssigned: rw.totalAssigned,
        completedCount: rw.completedCount,
        declinedCount: rw.declinedCount,
        onTimeCount: rw.onTimeCount,
        avgReviewDays: avgDays(rw.reviewDurations),
      }))
      .sort((a, b) => b.totalAssigned - a.totalAssigned),
    topArticles: articles.slice(0, 10).map((a) => ({
      id: a.id,
      paperId: a.paperId,
      title: a.title,
      viewCount: a.viewCount,
      downloadCount: a.downloadCount,
      issueLabel: `Vol ${a.issue.volume.volumeNumber}, Issue ${a.issue.issueNumber}`,
    })),
    issueReadership: issues.map((iss) => ({
      issueId: iss.id,
      label: `Vol ${iss.volume.volumeNumber}, Issue ${iss.issueNumber} (${iss.volume.publicationYear})`,
      articleCount: iss.articles.length,
      totalViews: iss.articles.reduce((acc, a) => acc + a.viewCount, 0),
      totalDownloads: iss.articles.reduce((acc, a) => acc + a.downloadCount, 0),
    })),
  };
}
