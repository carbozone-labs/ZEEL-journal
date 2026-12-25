import { PUBLISHERS, PUBLISHER_NAMES } from "@backend/data/publishers";
import Link from "next/link";
import {
  BookOpen,
  FileCheck2,
  Megaphone,
  Scale,
  ShieldAlert,
  Users,
} from "lucide-react";
import { getCmsPageContent, getJournalConfig } from "@backend/data/journal-data";
import {
  getActiveLocale,
  resolveLocalizedCmsContent,
  UI_LABELS,
} from "@backend/utils/i18n";
import { SectionHeading } from "@frontend/components/ui/SectionHeading";

export const dynamic = "force-dynamic";

const SECTIONS = [
  { id: "overview", label: "Journal Overview" },
  { id: "call-for-papers", label: "Call for Papers" },
  { id: "ethics-policy", label: "Publication Ethics" },
  { id: "peer-review", label: "Peer Review Process" },
  { id: "plagiarism-policy", label: "Plagiarism Policy" },
  { id: "ai-policy", label: "AI Use Policy" },
  { id: "editorial-board", label: "Editorial Governance" },
];

export default async function AboutPage() {
  const [config, locale, aboutCms] = await Promise.all([
    getJournalConfig(),
    getActiveLocale(),
    getCmsPageContent("ABOUT_JOURNAL"),
  ]);

  const localizedAbout = aboutCms
    ? resolveLocalizedCmsContent(aboutCms, locale)
    : null;
  const labels = UI_LABELS[locale];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <SectionHeading
        eyebrow={labels.aboutEyebrow}
        title={config.journalTitle}
        subtitle="Bi-monthly Multilingual Academic Research Multidisciplinary — Published by Eagle Leap Publication."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="lg:col-span-3">
          <nav
            aria-label="About Sections"
            className="liquid-glass rounded-xl p-4 lg:sticky lg:top-20 space-y-1"
          >
            {SECTIONS.map((sec) => (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-navy-50 hover:text-navy transition-colors"
              >
                {sec.label}
              </a>
            ))}
          </nav>
        </aside>

        <div className="lg:col-span-9 space-y-8">
          <section
            id="overview"
            className="liquid-glass rounded-xl p-6 sm:p-8 scroll-mt-24"
          >
            <div className="flex items-center justify-between gap-2 text-navy mb-3">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-gold" aria-hidden="true" />
                <h3 className="text-xl sm:text-2xl font-serif font-bold leading-snug">
                  {localizedAbout ? localizedAbout.title : "Journal Overview"}
                </h3>
              </div>
              {localizedAbout?.isFallback && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 border border-amber-200 text-amber-800">
                  {labels.availableInEnglish}
                </span>
              )}
            </div>
            <p className="text-base text-slate-700 leading-relaxed whitespace-pre-line">
              {localizedAbout
                ? localizedAbout.body
                : `Published by ${PUBLISHER_NAMES}, ${config.journalTitle} (${config.journalShortTitle}) is a peer-reviewed, open-access, national-level multidisciplinary and multilingual journal publishing high-quality research in English, Hindi, and Marathi.`}
            </p>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-navy-50/80 p-4 rounded-lg border border-navy-100 text-sm">
              <div>
                <span className="text-slate-600 block text-xs">ISSN (Online)</span>
                <strong className="text-navy">{config.issnOnline}</strong>
              </div>
              <div>
                <span className="text-slate-600 block text-xs">ISSN (Print)</span>
                <strong className="text-navy">{config.issnPrint}</strong>
              </div>
              <div>
                <span className="text-slate-600 block text-xs">Impact Factor</span>
                <strong className="text-navy">{config.impactFactor}</strong>
              </div>
              <div>
                <span className="text-slate-600 block text-xs">Publisher &amp; Office</span>
                <strong className="text-navy">
                  {PUBLISHERS.map((publisher) => (
                    <span key={publisher.name} className="block mb-2">
                      {publisher.name}, {publisher.address}
                    </span>
                  ))}
                </strong>
              </div>
            </div>
          </section>

          <section
            id="call-for-papers"
            className="liquid-glass rounded-xl p-6 sm:p-8 scroll-mt-24"
          >
            <div className="flex items-center gap-2.5 text-navy mb-3">
              <Megaphone className="w-5 h-5 text-gold" aria-hidden="true" />
              <h3 className="text-xl font-serif font-bold">Call for Papers</h3>
            </div>
            <p className="text-base text-slate-700 leading-relaxed mb-4">
              Authors are invited to submit their research work for{" "}
              <strong>{config.currentIssueLabel}</strong>. Original research
              articles, review papers, case studies, and short communications are
              welcome.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-navy-50/80 p-4 rounded-lg border border-navy-100 text-sm">
              <div>
                <span className="text-slate-600 block">
                  Last Submission Date
                </span>
                <strong className="text-navy">
                  {config.submissionDeadline}
                </strong>
              </div>
              <div>
                <span className="text-slate-600 block">
                  Paper Processing Charges
                </span>
                <strong className="text-navy">
                  {config.apcInr} / {config.apcUsd}
                </strong>
              </div>
            </div>
            <div className="mt-4">
              <Link
                href="/submit-paper"
                className="liquid-btn inline-flex items-center px-4 py-2 rounded-full bg-emeraldAction hover:bg-emeraldAction-700 text-white text-sm font-semibold"
              >
                Submit Paper Online
              </Link>
            </div>
          </section>

          <section
            id="ethics-policy"
            className="liquid-glass rounded-xl p-6 sm:p-8 scroll-mt-24"
          >
            <div className="flex items-center gap-2.5 text-navy mb-3">
              <Scale className="w-5 h-5 text-gold" aria-hidden="true" />
              <h3 className="text-xl font-serif font-bold">
                Publication Ethics
              </h3>
            </div>
            <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-slate-700">
              <li>
                <strong>COPE Guidelines:</strong> The journal follows COPE
                (Committee on Publication Ethics) guidelines for editorial
                integrity.
              </li>
              <li>
                <strong>Open Access Licensing:</strong> 100% Open Access model
                supporting CC BY 4.0 licensing; authors retain copyright.
              </li>
              <li>
                <strong>Originality:</strong> Manuscripts must be original,
                unpublished, and not under consideration elsewhere.
              </li>
            </ul>
          </section>

          <section
            id="peer-review"
            className="liquid-glass rounded-xl p-6 sm:p-8 scroll-mt-24"
          >
            <div className="flex items-center gap-2.5 text-navy mb-3">
              <FileCheck2 className="w-5 h-5 text-gold" aria-hidden="true" />
              <h3 className="text-xl font-serif font-bold">
                Peer Review Process
              </h3>
            </div>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
              Every manuscript undergoes initial screening (3–5 days) followed
              by a transparent double-blind peer review process (7–15 days).
              Galley proofs are sent after acceptance, and authors must return
              corrections within 2–3 days prior to online publication.
            </p>
          </section>

          <section
            id="plagiarism-policy"
            className="liquid-glass rounded-xl p-6 sm:p-8 scroll-mt-24"
          >
            <div className="flex items-center gap-2.5 text-navy mb-3">
              <ShieldAlert className="w-5 h-5 text-gold" aria-hidden="true" />
              <h3 className="text-xl font-serif font-bold">
                Plagiarism Policy
              </h3>
            </div>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
              Submissions must be original, unpublished, and plagiarism should
              not exceed <strong>6% (≤6%)</strong>. Manuscripts exceeding this
              threshold are returned for revision or rejected.
            </p>
          </section>

          <section
            id="ai-policy"
            className="liquid-glass rounded-xl p-6 sm:p-8 scroll-mt-24"
          >
            <div className="flex items-center gap-2.5 text-navy mb-3">
              <FileCheck2 className="w-5 h-5 text-gold" aria-hidden="true" />
              <h3 className="text-xl font-serif font-bold">
                AI Use &amp; Disclosure Policy
              </h3>
            </div>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
              Generative AI tools cannot be listed as authors. Any use of AI
              assistance for language editing, code generation, or data
              analysis must be transparently disclosed in the manuscript&apos;s
              AI Use Disclosure statement, and authors remain fully accountable
              for accuracy, originality, and ethical compliance.
            </p>
          </section>

          <section
            id="editorial-board"
            className="liquid-glass rounded-xl p-6 sm:p-8 scroll-mt-24"
          >
            <div className="flex items-center gap-2.5 text-navy mb-3">
              <Users className="w-5 h-5 text-gold" aria-hidden="true" />
              <h3 className="text-xl font-serif font-bold">
                Editorial Governance
              </h3>
            </div>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
              Our Editorial Board welcomes qualified reviewers. Send your CV and
              subject expertise to{" "}
              <a
                href={`mailto:${config.contactEmail}`}
                className="text-emeraldAction font-semibold underline"
              >
                {config.contactEmail}
              </a>{" "}
              or visit the{" "}
              <Link
                href="/editorial-board"
                className="text-navy font-semibold underline"
              >
                Editorial Board
              </Link>{" "}
              page.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
