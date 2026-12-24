import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  ShieldCheck,
  Users,
} from "lucide-react";
import { getDownloadTemplates, getJournalConfig } from "@backend/data/journal-data";
import { SectionHeading } from "@frontend/components/ui/SectionHeading";

export const dynamic = "force-dynamic";

const PREPARATION_RULES = [
  {
    label: "Languages Accepted",
    detail:
      "English, Hindi, and Marathi (other regional languages considered with prior approval).",
  },
  {
    label: "Document Format",
    detail: "Submit in .doc or .docx format (MS Word). PDF not accepted.",
  },
  {
    label: "Word Length",
    detail:
      "Research Articles: 3000–5000 words | Review Papers: up to 5000 words | Short Communications: 1000–1500 words.",
  },
  {
    label: "Originality / Plagiarism Limit",
    detail:
      "Submissions must be original, unpublished, and plagiarism should not exceed 6% (≤6%).",
  },
];

const MANUSCRIPT_STRUCTURE = [
  "Title Page: Title, full name(s), designation(s), affiliation(s), email IDs of all authors, corresponding author details (name, phone, email), acknowledgments/funding support.",
  "Abstract: 150–250 words (purpose, methods, findings, conclusion).",
  "Keywords: 4–6 keywords reflecting the scope of the paper.",
  "Main Content: Introduction, Methodology, Results, Discussion, Conclusion.",
  "References: APA 7th edition preferred (MLA/Chicago/Harvard accepted if consistent).",
  "Tables and Figures: Numbered, titled, and cited.",
];

export default async function AuthorsPage() {
  const [config, templates] = await Promise.all([
    getJournalConfig(),
    getDownloadTemplates(),
  ]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <SectionHeading
        eyebrow="For Authors"
        title="Author Guidelines, Peer Review & Processing Charges"
        subtitle="Complete instructions for preparing and submitting manuscripts to ZEEL MULTIDISCIPLINARY RESEARCH JOURNAL (Zeel Journal)."
      />

      <section className="liquid-glass rounded-2xl p-6 sm:p-8 space-y-3">
        <div className="flex items-center gap-2.5 text-navy">
          <BookOpen className="w-5 h-5 text-gold" aria-hidden="true" />
          <h3 className="text-xl font-serif font-bold">Scope and Focus</h3>
        </div>
        <p className="text-base text-slate-700 leading-relaxed">
          ZEEL MULTIDISCIPLINARY RESEARCH JOURNAL is a peer-reviewed,
          open-access, national-level multidisciplinary and multilingual journal
          publishing high-quality research in English, Hindi, and Marathi. We
          accept original research articles, review papers, case studies, and
          short communications across Arts, Humanities, Science, Commerce,
          Management, Technology, Law, Education, Social Sciences, Agriculture,
          and Medicine, and strictly follow COPE (Committee on Publication
          Ethics) guidelines.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <section className="lg:col-span-6 liquid-glass rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-navy">
            <FileText className="w-5 h-5 text-gold" aria-hidden="true" />
            <h3 className="text-xl font-serif font-bold">
              Manuscript Preparation Rules
            </h3>
          </div>
          <ul className="space-y-3">
            {PREPARATION_RULES.map((rule) => (
              <li
                key={rule.label}
                className="flex items-start gap-2.5 text-sm text-slate-700"
              >
                <CheckCircle2
                  className="w-4 h-4 text-emeraldAction shrink-0 mt-1"
                  aria-hidden="true"
                />
                <span>
                  <strong className="text-navy">{rule.label}:</strong>{" "}
                  {rule.detail}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="lg:col-span-6 liquid-glass rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-navy">
            <ShieldCheck className="w-5 h-5 text-gold" aria-hidden="true" />
            <h3 className="text-xl font-serif font-bold">
              Manuscript Structure
            </h3>
          </div>
          <ul className="space-y-2.5">
            {MANUSCRIPT_STRUCTURE.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 text-sm text-slate-700"
              >
                <CheckCircle2
                  className="w-4 h-4 text-emeraldAction shrink-0 mt-1"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <section className="lg:col-span-5 liquid-glass rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-navy">
            <Users className="w-5 h-5 text-gold" aria-hidden="true" />
            <h3 className="text-xl font-serif font-bold">
              Peer Review &amp; Post-Acceptance Process
            </h3>
          </div>
          <ul className="space-y-3 text-sm text-slate-700">
            <li>• Double-blind peer review process.</li>
            <li>
              • Galley proofs sent after acceptance; authors must return
              corrections within 2–3 days.
            </li>
            <li>
              • 100% Open Access model (supports CC BY 4.0 licensing; authors
              retain copyright).
            </li>
          </ul>
          <div className="bg-navy-50/80 border border-navy-100 rounded-lg p-4 text-sm">
            <p className="font-semibold text-navy">Become a Reviewer</p>
            <p className="text-xs text-slate-600 mt-1">
              Send your CV and subject expertise to{" "}
              <a
                href={`mailto:${config.contactEmail}`}
                className="text-emeraldAction font-semibold underline"
              >
                {config.contactEmail}
              </a>
              .
            </p>
          </div>
          <Link
            href="/submit-paper"
            className="liquid-btn inline-flex items-center justify-center w-full px-5 py-2.5 rounded-full bg-emeraldAction hover:bg-emeraldAction-700 text-white text-sm font-semibold"
          >
            Proceed to Online Paper Submission
          </Link>
        </section>

        <section className="lg:col-span-7 liquid-glass-dark text-white rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2.5 text-gold">
            <CreditCard className="w-5 h-5" aria-hidden="true" />
            <h3 className="text-xl font-serif font-bold text-white">
              Processing Charges (APC) Breakdown
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white/10 border border-white/15 rounded-xl p-4 space-y-1.5">
              <p className="text-xs text-gold uppercase font-bold">
                Indian Authors
              </p>
              <p className="text-2xl font-serif font-bold text-white">
                ₹900 INR
              </p>
              <p className="text-xs text-slate-200 leading-relaxed">
                Includes double-blind peer review, editing/formatting support,
                E-certificate of publication, and PDF version of journal issue.
              </p>
              <p className="text-xs text-gold font-semibold pt-1">
                Optional DOI: ₹300 INR
              </p>
            </div>

            <div className="bg-white/10 border border-white/15 rounded-xl p-4 space-y-1.5">
              <p className="text-xs text-gold uppercase font-bold">
                International Authors
              </p>
              <p className="text-2xl font-serif font-bold text-white">
                $14 USD
              </p>
              <p className="text-xs text-slate-200 leading-relaxed">
                Includes peer review, editing/formatting, E-certificate, and PDF
                issue.
              </p>
              <p className="text-xs text-gold font-semibold pt-1">
                Optional DOI: $5 USD
              </p>
            </div>
          </div>

          <div className="space-y-2 text-xs sm:text-sm text-slate-200 border-t border-white/15 pt-4">
            <p>
              <strong className="text-gold">Page &amp; Author Limits:</strong>{" "}
              Up to 10 pages (single-column format) and up to 5 authors included
              in standard fee; extra charges apply beyond 10 pages or 5 authors.
            </p>
            <p>
              <strong className="text-gold">Revisions:</strong> Minor Revisions:
              No additional charge | Major Revisions (requiring re-review): ₹300.
            </p>
            <p>
              <strong className="text-gold">Payment Process:</strong> Payable
              only after acceptance via UPI / Bank Transfer / Google Pay /
              PhonePe / Paytm (instructions sent via email; share
              screenshot/receipt for confirmation).
            </p>
          </div>
        </section>
      </div>

      <section className="liquid-glass rounded-2xl p-6 sm:p-8">
        <h3 className="text-xl font-serif font-bold text-navy mb-2">
          Official Downloadable Templates &amp; Forms
        </h3>
        <p className="text-sm text-slate-600 mb-6">
          Download the required files directly before submitting your
          manuscript via the{" "}
          <Link
            href="/submit-paper"
            className="text-emeraldAction font-semibold underline"
          >
            Submit Paper
          </Link>{" "}
          portal.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="liquid-glass-card rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="relative z-10">
                <span className="liquid-pill inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-gold-50 text-gold-700 border border-gold-100">
                  {tpl.fileType}
                </span>
                <h4 className="text-base font-serif font-bold text-navy mt-2">
                  {tpl.title}
                </h4>
              </div>
              <a
                href={tpl.fileUrl}
                download
                className="relative z-10 liquid-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-emeraldAction hover:bg-emeraldAction-700 text-white text-sm font-semibold"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download .{tpl.fileType.toLowerCase()}</span>
              </a>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
