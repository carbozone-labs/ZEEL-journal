import { Mail, Phone, ShieldCheck } from "lucide-react";
import { LanguageSwitcher } from "@frontend/components/layout/LanguageSwitcher";

interface TopBarProps {
  email: string;
  phone: string;
}

export function TopBar({ email, phone }: TopBarProps) {
  return (
    <div className="bg-navy-900 text-slate-200 text-xs sm:text-sm border-b border-navy-600">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex flex-wrap items-center gap-4">
          <a
            href={`mailto:${email}`}
            className="inline-flex items-center gap-1.5 hover:text-gold transition-colors"
          >
            <Mail className="w-3.5 h-3.5 text-gold" aria-hidden="true" />
            <span>{email}</span>
          </a>
          <span className="inline-flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-gold" aria-hidden="true" />
            <span>{phone}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="hidden sm:inline-flex items-center gap-1.5 text-slate-300 font-medium">
            <ShieldCheck
              className="w-3.5 h-3.5 text-emeraldAction-100 shrink-0"
              aria-hidden="true"
            />
            <span>Open-Access, Transparent Peer-Reviewed, Refereed</span>
          </div>
          <LanguageSwitcher />
        </div>
      </div>
    </div>
  );
}
