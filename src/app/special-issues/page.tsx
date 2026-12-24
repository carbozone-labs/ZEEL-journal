import Link from "next/link";
import type { Metadata } from "next";
import { IssueType } from "@prisma/client";
import { ArrowRight, BookOpen, CalendarDays, Layers, Building2 } from "lucide-react";
import { getArchivesByYear } from "@backend/data/publications-data";
import {
  formatEventDate,
  specialIssueHref,
  specialIssueKind,
} from "@backend/data/special-issues";
import { SectionHeading } from "@frontend/components/ui/SectionHeading";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Special Issues & Conferences",
  description:
    "Curated thematic issues and peer-reviewed national/international conference proceedings.",
};

export default async function SpecialIssuesPage() {
  const volumes = await getArchivesByYear(IssueType.SPECIAL_CONFERENCE);
  const items = volumes.flatMap((vol) => vol.issues.map((issue) => ({ vol, issue })));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <SectionHeading
        eyebrow="Themed & Conference Proceedings"
        title="Special Issues & Conferences"
        subtitle="Curated thematic issues and peer-reviewed national/international conference proceedings."
      />

      {items.length === 0 ? (
        <div className="liquid-glass rounded-2xl p-8 text-center text-sm text-slate-600">
          No special issues published yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map(({ vol, issue }) => {
            const title =
              issue.title ?? `Volume ${vol.volumeNumber}, Issue ${issue.issueNumber}`;
            const date = formatEventDate(issue.eventDate);
            const count = issue._count.articles;
            return (
              <div
                key={issue.id}
                className="liquid-glass-card rounded-2xl overflow-hidden flex flex-col"
              >
                {issue.coverImageUrl && (
                  <div className="relative z-10 bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={issue.coverImageUrl}
                      alt={title}
                      loading="lazy"
                      className="w-full h-44 object-cover"
                    />
                  </div>
                )}
                <div className="relative z-10 p-5 flex flex-col justify-between gap-4 flex-1">
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      <span className="liquid-pill inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-gold-50 text-gold-700 border border-gold-100">
                        {specialIssueKind(issue.title)}
                      </span>
                      {count === 0 && (
                        <span className="liquid-pill inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-navy-50 text-navy border border-navy-100">
                          Upcoming
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-serif font-bold text-navy">{title}</h3>
                    {issue.organizer && (
                      <p className="text-xs text-slate-600 flex items-start gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-gold-600 shrink-0 mt-0.5" />
                        <span>{issue.organizer}</span>
                      </p>
                    )}
                    {date && (
                      <p className="text-xs text-slate-600 flex items-center gap-1.5">
                        <CalendarDays className="w-3.5 h-3.5 text-gold-600 shrink-0" />
                        <span>{date}</span>
                      </p>
                    )}
                    <p className="text-xs text-slate-600 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-gold-600 shrink-0" />
                      <span>
                        Volume {vol.volumeNumber} ({vol.publicationYear}) · {issue.periodLabel}
                      </span>
                    </p>
                    <p className="text-xs font-semibold text-navy flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-emeraldAction shrink-0" />
                      <span>
                        {count} {count === 1 ? "Article" : "Articles"}
                      </span>
                    </p>
                  </div>

                  <Link
                    href={specialIssueHref({
                      slug: issue.slug,
                      issueNumber: issue.issueNumber,
                      volumeNumber: vol.volumeNumber,
                    })}
                    className="liquid-btn inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-navy hover:bg-navy-600 text-white text-xs font-semibold"
                  >
                    <span>View Special Issue</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
