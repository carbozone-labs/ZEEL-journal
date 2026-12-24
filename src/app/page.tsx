import Link from "next/link";
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle,
  FileText,
  Globe2,
  Languages,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { getJournalConfig, getSubjectAreas } from "@backend/data/journal-data";
import { getCurrentIssueWithArticles } from "@backend/data/publications-data";
import { SectionHeading } from "@frontend/components/ui/SectionHeading";
import { LiquidReveal } from "@frontend/components/ui/LiquidMotion";
import { PublicationTimeline } from "@frontend/components/home/PublicationTimeline";
import { SubjectAreasGrid } from "@frontend/components/home/SubjectAreasGrid";
import { IndexingStrip } from "@frontend/components/home/IndexingStrip";

export const dynamic = "force-dynamic";

const VALUE_PILLARS = [
  {
    title: "Peer Reviewed",
    subtitle: "Quality research ensured through rigorous peer review.",
    icon: Award,
  },
  {
    title: "Open Access",
    subtitle: "Research for everyone, without barriers.",
    icon: Globe2,
  },
  {
    title: "Multidisciplinary",
    subtitle: "Exploring knowledge across diverse fields.",
    icon: BookOpen,
  },
  {
    title: "Multiple Languages",
    subtitle: "Publishing in English, Hindi and Marathi.",
    icon: Languages,
  },
];

export default async function HomePage() {
  const [config, subjectAreas, issue] = await Promise.all([
    getJournalConfig(),
    getSubjectAreas(),
    getCurrentIssueWithArticles(),
  ]);

  const journalInfoRows = [
    { label: "Journal Title", value: config.journalTitle },
    {
      label: "ISSN",
      value: `${config.issnOnline} (Online) | ${config.issnPrint} (Print)`,
    },
    { label: "Website", value: "bjddjournal.org" },
    { label: "Email", value: config.contactEmail },
    { label: "Publication Frequency", value: config.publicationFrequency },
    { label: "Language", value: config.languagesAccepted },
    { label: "Publisher", value: "Eagle Leap Publication" },
    { label: "Impact Factor", value: config.impactFactor },
    { label: "Journal Status", value: "National Level Open Access" },
    { label: "Research Availability", value: "Available Online" },
    { label: "Publication Charges", value: "₹900 / $14" },
    { label: "Editor-in-Chief", value: "Dr. Sanket Lodha" },
  ];

  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-br from-navy via-navy-700 to-navy-900 text-white py-12 sm:py-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-gold/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-emeraldAction/20 blur-3xl"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="liquid-pill inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-gold/40 text-gold text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>National Level Open-Access Journal</span>
            </div>

            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-white leading-snug">
              {config.journalTitle}
            </h2>

            <p className="text-slate-200 text-base max-w-2xl leading-relaxed">
              {config.journalSubtitle} — Published by Eagle Leap Publication in
              English, Hindi, and Marathi.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {VALUE_PILLARS.map((pillar, idx) => {
                const Icon = pillar.icon;
                return (
                  <LiquidReveal key={pillar.title} delayMs={idx * 70}>
                    <div className="flex items-start gap-3 p-3.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] hover:bg-white/15 transition-all duration-300">
                      <Icon
                        className="w-5 h-5 text-gold shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-semibold text-sm text-white">
                          {pillar.title}
                        </p>
                        <p className="text-xs text-slate-200">
                          {pillar.subtitle}
                        </p>
                      </div>
                    </div>
                  </LiquidReveal>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/current-issue"
                className="liquid-btn inline-flex items-center gap-2 px-5 py-3 rounded-full bg-gold hover:bg-gold-600 text-white font-semibold text-sm"
              >
                <span>Current Issue</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/submit-paper"
                className="liquid-btn inline-flex items-center gap-2 px-5 py-3 rounded-full bg-emeraldAction hover:bg-emeraldAction-700 text-white font-semibold text-sm"
              >
                <span>Submit Research</span>
                <FileText className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div id="current-issue" className="lg:col-span-5">
            <LiquidReveal delayMs={120}>
              <div className="liquid-glass-card text-slate-800 rounded-2xl overflow-hidden">
                <div className="bg-navy-50/80 px-6 py-4 border-b border-white/60 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-navy">
                    Current Publication
                  </span>
                  <span className="liquid-pill px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emeraldAction-50 text-emeraldAction-700 border border-emeraldAction-100">
                    Call for Papers Open
                  </span>
                </div>

                <div className="p-6 space-y-5 relative z-10">
                  <div className="flex gap-4 items-start">
                    <div className="w-24 h-32 rounded-xl bg-gradient-to-b from-navy to-navy-800 text-white p-3 flex flex-col justify-between shrink-0 border-2 border-gold shadow-md">
                      <span className="text-[10px] font-bold text-gold uppercase">
                        {config.journalShortTitle}
                      </span>
                      <div className="text-center">
                        <p className="text-xs font-serif font-bold leading-tight">
                          {issue ? `Vol. ${issue.volume.volumeNumber}` : "Next"}
                        </p>
                        <p className="text-[11px] text-slate-300">
                          {issue ? `Issue ${issue.issueNumber}` : "Issue"}
                        </p>
                      </div>
                      <span className="text-[9px] text-slate-300 text-center border-t border-white/20 pt-1">
                        ISSN {config.issnOnline}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-lg font-serif font-bold text-navy leading-snug">
                        {config.currentIssueLabel}
                      </h3>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        Authors are invited to submit their research work for
                        consideration in the current issue.
                      </p>
                      <div className="flex items-center gap-1.5 text-xs text-slate-700">
                        <Calendar
                          className="w-4 h-4 text-gold-600 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          Last Submission Date:{" "}
                          <strong className="text-navy">
                            {config.submissionDeadline}
                          </strong>
                        </span>
                      </div>
                      <div className="flex items-start gap-1.5 text-xs text-slate-700">
                        <CheckCircle
                          className="w-4 h-4 text-emeraldAction shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>
                          Paper Processing Charges:{" "}
                          <strong className="text-navy">
                            ₹900 INR (Indian Authors) | $14 (Foreign Authors)
                          </strong>{" "}
                          — Inclusive of Online Publication &amp; Certificate
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between gap-3">
                    <Link
                      href="/current-issue"
                      className="text-xs font-semibold text-navy hover:text-gold-600 transition-colors"
                    >
                      Browse Current Issue →
                    </Link>
                    <Link
                      href="/submit-paper"
                      className="liquid-btn px-4 py-2 rounded-full bg-navy hover:bg-navy-600 text-white text-xs font-semibold"
                    >
                      Submit Now
                    </Link>
                  </div>
                </div>
              </div>
            </LiquidReveal>
          </div>
        </div>
      </section>

      <section
        id="journal-info"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14"
      >
        <LiquidReveal>
          <SectionHeading
            eyebrow="Journal Profile"
            title="Journal Information"
            subtitle="Official bibliographic, editorial, and publication metadata for ZEEL MULTIDISCIPLINARY RESEARCH JOURNAL."
          />

          <div className="liquid-glass rounded-2xl overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200/70">
              <dl className="divide-y divide-slate-200/70">
                {journalInfoRows.slice(0, 6).map((row) => (
                  <div
                    key={row.label}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:justify-between gap-1 hover:bg-white/40 transition-colors"
                  >
                    <dt className="text-sm font-semibold text-navy">
                      {row.label}
                    </dt>
                    <dd className="text-sm text-slate-700 sm:text-right">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
              <dl className="divide-y divide-slate-200/70">
                {journalInfoRows.slice(6).map((row) => (
                  <div
                    key={row.label}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:justify-between gap-1 hover:bg-white/40 transition-colors"
                  >
                    <dt className="text-sm font-semibold text-navy">
                      {row.label}
                    </dt>
                    <dd className="text-sm text-slate-700 sm:text-right">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </LiquidReveal>
      </section>

      <section className="py-14 border-y border-white/50 bg-white/30 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <LiquidReveal>
            <SectionHeading
              eyebrow="Editorial Workflow"
              title="Publication Timeline"
              subtitle="Structured, transparent peer review designed for timely scholarly dissemination."
            />
          </LiquidReveal>
          <PublicationTimeline />
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <LiquidReveal>
          <SectionHeading
            eyebrow="Multidisciplinary Scope"
            title="Related Subjects & Disciplines"
            subtitle="Accepting original research articles, review papers, case studies, and short communications across diverse disciplines."
          />
        </LiquidReveal>
        <SubjectAreasGrid areas={subjectAreas} />
      </section>

      <section className="py-12 border-t border-white/50 bg-navy-50/50 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <LiquidReveal>
            <SectionHeading
              eyebrow="Discoverability"
              title="Indexing Partners"
              subtitle="Ensuring long-term preservation, persistent identifiers, and global visibility for every published paper."
            />
          </LiquidReveal>
          <IndexingStrip />
        </div>
      </section>
    </div>
  );
}
