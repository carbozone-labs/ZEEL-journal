import { cookies } from "next/headers";

export type SupportedLocale = "en" | "hi" | "mr";
export const LOCALE_COOKIE_NAME = "bjdd_locale";

export async function getActiveLocale(): Promise<SupportedLocale> {
  try {
    const store = await cookies();
    const raw = store.get(LOCALE_COOKIE_NAME)?.value;
    if (raw === "hi" || raw === "mr" || raw === "en") return raw;
  } catch {
    // Fallback to English if cookies unavailable
  }
  return "en";
}

export function resolveLocalizedCmsContent(
  record: {
    titleEn: string;
    titleHi?: string | null;
    titleMr?: string | null;
    bodyEn: string;
    bodyHi?: string | null;
    bodyMr?: string | null;
  },
  locale: SupportedLocale
): { title: string; body: string; isFallback: boolean } {
  if (locale === "hi") {
    if (record.titleHi?.trim() && record.bodyHi?.trim()) {
      return { title: record.titleHi, body: record.bodyHi, isFallback: false };
    }
    return { title: record.titleEn, body: record.bodyEn, isFallback: true };
  }
  if (locale === "mr") {
    if (record.titleMr?.trim() && record.bodyMr?.trim()) {
      return { title: record.titleMr, body: record.bodyMr, isFallback: false };
    }
    return { title: record.titleEn, body: record.bodyEn, isFallback: true };
  }
  return { title: record.titleEn, body: record.bodyEn, isFallback: false };
}

export const UI_LABELS: Record<
  SupportedLocale,
  {
    availableInEnglish: string;
    aboutEyebrow: string;
    submitPaper: string;
  }
> = {
  en: {
    availableInEnglish: "Available in English",
    aboutEyebrow: "About the Journal",
    submitPaper: "Submit Paper",
  },
  hi: {
    availableInEnglish: "अंग्रेजी में उपलब्ध (Available in English)",
    aboutEyebrow: "पत्रिका के बारे में",
    submitPaper: "शोध पत्र जमा करें",
  },
  mr: {
    availableInEnglish: "इंग्रजीमध्ये उपलब्ध (Available in English)",
    aboutEyebrow: "जर्नलबद्दल माहिती",
    submitPaper: "शोधनिबंध सादर करा",
  },
};
