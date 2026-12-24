import Link from "next/link";
import { BookOpenCheck } from "lucide-react";
import type { JournalConfig } from "@backend/data/journal-data";

interface MastheadProps {
  config: JournalConfig;
}

export function Masthead({ config }: MastheadProps) {
  return (
    <div className="liquid-glass border-b border-white/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <Link href="/" className="flex items-center gap-4 group">
          <div className="w-11 h-11 sm:w-16 sm:h-16 rounded-2xl bg-navy/95 text-gold flex items-center justify-center shrink-0 shadow-md border border-gold/40 group-hover:scale-105 transition-transform duration-300">
            <BookOpenCheck className="w-8 h-8" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg sm:text-2xl lg:text-3xl font-serif font-bold text-navy leading-tight">
              {config.journalTitle}
            </h1>
            <p className="hidden sm:block text-sm text-slate-700 font-medium mt-0.5">
              {config.journalSubtitle}
            </p>
          </div>
        </Link>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-xs sm:text-sm">
          <div className="liquid-pill px-3.5 py-1.5 rounded-full bg-navy-50/85 border border-navy-100 text-navy">
            <span className="font-semibold">ISSN (O):</span> {config.issnOnline}
            <span className="mx-1.5 text-slate-400">|</span>
            <span className="font-semibold">(P):</span> {config.issnPrint}
          </div>
          <div className="liquid-pill px-3.5 py-1.5 rounded-full bg-gold-50/90 border border-gold-100 text-gold-700 font-semibold">
            Impact Factor: {config.impactFactor}
          </div>
          <div className="liquid-pill px-3.5 py-1.5 rounded-full bg-emeraldAction-50/90 border border-emeraldAction-100 text-emeraldAction-700 font-semibold">
            ESTD: {config.estdYear}
          </div>
        </div>
      </div>
    </div>
  );
}
