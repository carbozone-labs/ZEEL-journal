import Link from "next/link";
import { Megaphone, ArrowRight } from "lucide-react";

interface AnnouncementTickerProps {
  text: string;
  ctaLabel: string;
  ctaUrl: string;
}

export function AnnouncementTicker({
  text,
  ctaLabel,
  ctaUrl,
}: AnnouncementTickerProps) {
  return (
    <div className="bg-gold-50/75 backdrop-blur-md border-b border-gold/30 text-navy shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs sm:text-sm">
        <div className="flex items-start sm:items-center gap-2.5">
          <span className="liquid-pill inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gold text-white font-semibold text-xs shrink-0">
            <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />
            CFP
          </span>
          <p className="font-medium text-navy-800">{text}</p>
        </div>
        <Link
          href={ctaUrl}
          className="liquid-pill inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/80 text-emeraldAction hover:text-emeraldAction-700 font-semibold shrink-0"
        >
          <span>{ctaLabel}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
