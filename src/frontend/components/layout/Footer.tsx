import Link from "next/link";
import { Download, Mail, MapPin, Phone } from "lucide-react";
import type { JournalConfig } from "@backend/data/journal-data";
import { VisitorCounter } from "@frontend/components/layout/VisitorCounter";

interface FooterTemplate {
  id: string;
  title: string;
  fileType: string;
  fileUrl: string;
}

interface FooterProps {
  config: JournalConfig;
  templates: FooterTemplate[];
}

export function Footer({ config, templates }: FooterProps) {
  return (
    <footer className="liquid-glass-dark text-slate-200 border-t-4 border-gold mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        <div className="space-y-3">
          <h2 className="text-base font-serif font-bold text-white">
            {config.journalShortTitle}
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            {config.journalTitle} is a peer-reviewed, open-access,
            national-level multidisciplinary and multilingual journal published
            by Eagle Leap Publication in English, Hindi, and Marathi.
          </p>
          <p className="text-xs text-gold font-medium">
            {config.issnOnline} (Online) | {config.issnPrint} (Print)
          </p>
        </div>

        <div className="space-y-3">
          <h2 className="text-base font-serif font-bold text-white">
            Publisher &amp; Editorial Office
          </h2>
          <ul className="space-y-2.5 text-sm">
            <li className="flex items-start gap-2.5">
              <MapPin
                className="w-4 h-4 text-gold shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>Eagle Leap Publication, {config.officeAddress}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-gold shrink-0" aria-hidden="true" />
              <a
                href={`mailto:${config.contactEmail}`}
                className="hover:text-gold transition-colors"
              >
                {config.contactEmail}
              </a>
            </li>
            <li className="flex items-center gap-2.5">
              <Phone
                className="w-4 h-4 text-gold shrink-0"
                aria-hidden="true"
              />
              <span>{config.contactPhone}</span>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <h2 className="text-base font-serif font-bold text-white">
            Quick Links
          </h2>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/about" className="hover:text-gold transition-colors">
                About the Journal
              </Link>
            </li>
            <li>
              <Link
                href="/about#call-for-papers"
                className="hover:text-gold transition-colors"
              >
                Call for Papers
              </Link>
            </li>
            <li>
              <Link
                href="/about#ethics-policy"
                className="hover:text-gold transition-colors"
              >
                Publication Ethics &amp; Plagiarism
              </Link>
            </li>
            <li>
              <Link
                href="/authors"
                className="hover:text-gold transition-colors"
              >
                Author Guidelines &amp; APC
              </Link>
            </li>
            <li>
              <Link href="/faqs" className="hover:text-gold transition-colors">
                Frequently Asked Questions
              </Link>
            </li>
            <li>
              <Link
                href="/contact"
                className="hover:text-gold transition-colors"
              >
                Contact Editorial Board
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-4">
          <h2 className="text-base font-serif font-bold text-white">
            Author Forms
          </h2>
          <ul className="space-y-2 text-sm">
            {templates.map((tpl) => (
              <li key={tpl.id}>
                <a
                  href={tpl.fileUrl}
                  download
                  className="inline-flex items-center gap-2 text-slate-200 hover:text-gold transition-colors"
                >
                  <Download
                    className="w-4 h-4 text-emeraldAction-100 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {tpl.title} (.{tpl.fileType.toLowerCase()})
                  </span>
                </a>
              </li>
            ))}
          </ul>

          <div className="pt-2">
            <VisitorCounter />
          </div>
        </div>
      </div>

      <div className="bg-navy-900/60 border-t border-white/10 py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-300">
          <p>
            © 2026 ZEEL MULTIDISCIPLINARY RESEARCH JOURNAL (Zeel Journal) | Published
            by Eagle Leap Publication. All Rights Reserved.
          </p>
          <p>Website: bjddjournal.org • English, Hindi &amp; Marathi</p>
        </div>
      </div>
    </footer>
  );
}
