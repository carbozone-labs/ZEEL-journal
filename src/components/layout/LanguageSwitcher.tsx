"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";

const OPTIONS = [
  { code: "en", label: "EN" },
  { code: "hi", label: "हिंदी" },
  { code: "mr", label: "मराठी" },
] as const;

export function LanguageSwitcher({
  initialLocale = "en",
}: {
  initialLocale?: "en" | "hi" | "mr";
}) {
  const router = useRouter();
  const [locale, setLocale] = useState(initialLocale);

  function selectLocale(code: "en" | "hi" | "mr") {
    setLocale(code);
    document.cookie = `bjdd_locale=${code}; path=/; max-age=31536000; SameSite=Lax`;
    router.refresh();
  }

  return (
    <div
      className="inline-flex items-center gap-1 bg-navy-800 border border-navy-600 rounded-full px-2 py-0.5"
      aria-label="Language Switcher"
    >
      <Languages className="w-3 h-3 text-gold mr-0.5" aria-hidden="true" />
      {OPTIONS.map((opt) => (
        <button
          key={opt.code}
          type="button"
          onClick={() => selectLocale(opt.code)}
          className={`px-1.5 py-0.5 rounded-full text-[11px] font-semibold transition-colors ${
            locale === opt.code
              ? "bg-gold text-white"
              : "text-slate-300 hover:text-white"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
