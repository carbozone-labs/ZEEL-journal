import Link from "next/link";
import { getFaqs } from "@backend/data/journal-data";
import { getActiveLocale } from "@backend/utils/i18n";
import { SectionHeading } from "@frontend/components/ui/SectionHeading";
import { FaqAccordion } from "@frontend/components/ui/FaqAccordion";

export const dynamic = "force-dynamic";

export default async function FaqsPage() {
  const [rawFaqs, locale] = await Promise.all([getFaqs(), getActiveLocale()]);
  const faqs = rawFaqs
    .filter((f) => (f as { isVisible?: boolean }).isVisible !== false)
    .map((f) => {
      const rec = f as typeof f & {
        questionHi?: string | null;
        answerHi?: string | null;
        questionMr?: string | null;
        answerMr?: string | null;
      };
      return {
        ...f,
        question:
          locale === "hi" && rec.questionHi
            ? rec.questionHi
            : locale === "mr" && rec.questionMr
              ? rec.questionMr
              : f.question,
        answer:
          locale === "hi" && rec.answerHi
            ? rec.answerHi
            : locale === "mr" && rec.answerMr
              ? rec.answerMr
              : f.answer,
      };
    });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <SectionHeading
        eyebrow="Help & Support"
        title="Frequently Asked Questions"
        subtitle="Answers regarding multilingual submissions, double-blind peer review, APC, and open-access licensing."
      />

      <FaqAccordion faqs={faqs} />

      <div className="mt-10 liquid-glass rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-base font-serif font-bold text-navy">
            Still have questions?
          </h3>
          <p className="text-sm text-slate-600">
            Our editorial team is happy to assist with formatting or submission
            queries.
          </p>
        </div>
        <Link
          href="/contact"
          className="liquid-btn inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-navy hover:bg-navy-600 text-white text-sm font-semibold shrink-0"
        >
          Contact Editorial Office
        </Link>
      </div>
    </div>
  );
}
