import { prisma } from "@backend/utils/prisma";
import {
  CANONICAL_INDEXING_PARTNERS,
  findCanonicalPartner,
} from "@backend/data/indexing-partners";

export interface JournalConfig {
  journalTitle: string;
  journalShortTitle: string;
  journalSubtitle: string;
  issnOnline: string;
  issnPrint: string;
  impactFactor: string;
  estdYear: string;
  contactEmail: string;
  contactPhone: string;
  officeAddress: string;
  apcInr: string;
  apcUsd: string;
  currentIssueLabel: string;
  submissionDeadline: string;
  publicationFrequency: string;
  languagesAccepted: string;
}

// Fixed values: these win over the database settings.
// Delete a line to control that field from the admin CMS again.
const OVERRIDES: Partial<JournalConfig> = {
  contactEmail: "sanketrl1008@gmail.com",
  contactPhone: "9689153939",
  issnOnline: "",
  issnPrint: "",
  impactFactor: "",
  estdYear: "",
  officeAddress:
    "Mule Chawl, Dattawadi, Akurdi, Pune – 411033, Maharashtra, India",
};

const DEFAULT_CONFIG: JournalConfig = {
  journalTitle: "ZEEL MULTIDISCIPLINARY RESEARCH JOURNAL",
  journalShortTitle: "Zeel Journal",
  journalSubtitle: "Bi-monthly Multilingual Academic Research Multidisciplinary",
  issnOnline: "3139-1486",
  issnPrint: "3139-9819",
  impactFactor: "6.21",
  estdYear: "2025",
  contactEmail: "editor@bjddjournal.org",
  contactPhone: "+91 8600071634, +91 98903 82132",
  officeAddress:
    "Mule Chawl, Dattawadi, Akurdi, Pune – 411033, Maharashtra, India",
  apcInr: "₹900 INR",
  apcUsd: "$14 USD",
  currentIssueLabel: "Call for Papers",
  submissionDeadline: "25th December 2026",
  publicationFrequency: "Bi-Monthly (6 Issues Per Year)",
  languagesAccepted: "English, Hindi, Marathi",
};

export async function getJournalConfig(): Promise<JournalConfig> {
  try {
    const rows = await prisma.journalSetting.findMany();
    // Settings saved before the rename may still hold the old journal name.
    const map = new Map(
      rows.map((r) => [
        r.key,
        r.value
          .replace(/BODHIVRUKSHA JOURNAL( OF DIVERSE DISCIPLINE)?/gi, "Zeel Multidisciplinary Research Journal")
          .replace(/Bodhivruksha/gi, "Zeel")
          .replace(/BJDD( Journal| JOURNAL)?(?![A-Za-z_])/g, "Zeel Journal"),
      ])
    );
    // The issue marked "current" in admin wins over the static settings.
    const issue = await prisma.issue.findFirst({
      where: { isCurrentIssue: true },
      include: { volume: true },
    });

    return {
      journalTitle: map.get("journal_title") ?? DEFAULT_CONFIG.journalTitle,
      journalShortTitle:
        map.get("journal_short_title") ?? DEFAULT_CONFIG.journalShortTitle,
      journalSubtitle:
        map.get("journal_subtitle") ?? DEFAULT_CONFIG.journalSubtitle,
      issnOnline: map.get("issn_online") ?? DEFAULT_CONFIG.issnOnline,
      issnPrint: map.get("issn_print") ?? DEFAULT_CONFIG.issnPrint,
      impactFactor: map.get("impact_factor") ?? DEFAULT_CONFIG.impactFactor,
      estdYear: map.get("estd_year") ?? DEFAULT_CONFIG.estdYear,
      contactEmail: map.get("contact_email") ?? DEFAULT_CONFIG.contactEmail,
      contactPhone: map.get("contact_phone") ?? DEFAULT_CONFIG.contactPhone,
      officeAddress: map.get("office_address") ?? DEFAULT_CONFIG.officeAddress,
      apcInr: map.get("apc_inr") ?? DEFAULT_CONFIG.apcInr,
      apcUsd: map.get("apc_usd") ?? DEFAULT_CONFIG.apcUsd,
      currentIssueLabel: issue
        ? `Volume ${issue.volume.volumeNumber}, Issue ${issue.issueNumber} (${issue.periodLabel})`
        : map.get("current_issue_label") ?? DEFAULT_CONFIG.currentIssueLabel,
      submissionDeadline:
        issue?.submissionDeadline?.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        }) ??
        map.get("submission_deadline") ??
        DEFAULT_CONFIG.submissionDeadline,
      publicationFrequency:
        map.get("publication_frequency") ??
        DEFAULT_CONFIG.publicationFrequency,
      languagesAccepted:
        map.get("languages_accepted") ?? DEFAULT_CONFIG.languagesAccepted,
      ...OVERRIDES,
    };
  } catch {
    return { ...DEFAULT_CONFIG, ...OVERRIDES };
  }
}

export async function getActiveAnnouncement() {
  try {
    const now = new Date();
    return await prisma.announcement.findFirst({
      where: {
        isActive: true,
        isArchived: false,
        OR: [{ startsAt: null }, { startsAt: { lte: now } }],
        AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: now } }] }],
      },
      orderBy: { updatedAt: "desc" },
    });
  } catch {
    return null;
  }
}

export async function getDownloadTemplates() {
  try {
    return await prisma.downloadTemplate.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "asc" },
    });
  } catch {
    return [
      {
        id: "default-docx",
        title: "Manuscript Paper Format",
        fileType: "DOCX",
        fileUrl: "/templates/paper-format.docx",
      },
      {
        id: "default-copyright",
        title: "Copyright Transfer Form",
        fileType: "PDF",
        fileUrl: "/templates/copyright-form.pdf",
      },
      {
        id: "default-undertaking",
        title: "Author Undertaking Form",
        fileType: "PDF",
        fileUrl: "/templates/undertaking-form.pdf",
      },
    ];
  }
}

export async function getCmsPageContent(pageKey: string) {
  try {
    return await prisma.cmsPageContent.findUnique({
      where: { pageKey },
    });
  } catch {
    return null;
  }
}

export interface IndexingPartnerView {
  id: string;
  name: string;
  badgeNote: string | null;
  logoUrl: string | null;
  profileUrl: string | null;
}

/**
 * Active indexing partners for the homepage and footer. Rows maintained in
 * Admin -> CMS take priority; a missing logo / verification link is filled in
 * from the canonical list. With no rows at all, the canonical 12 are returned.
 */
export async function getActiveIndexingPartners(): Promise<IndexingPartnerView[]> {
  try {
    const rows = await prisma.indexingPartner.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: "asc" },
    });
    if (rows.length > 0) {
      return rows.map((row) => {
        const canon = findCanonicalPartner(row.name);
        return {
          id: row.id,
          name: row.name,
          badgeNote: row.badgeNote ?? canon?.badgeNote ?? null,
          logoUrl: row.logoUrl || canon?.logoUrl || null,
          profileUrl: row.profileUrl || canon?.profileUrl || null,
        };
      });
    }
  } catch {
    // Fallback below
  }
  return CANONICAL_INDEXING_PARTNERS.map((p, idx) => ({
    id: `canonical-${idx + 1}`,
    name: p.name,
    badgeNote: p.badgeNote,
    logoUrl: p.logoUrl,
    profileUrl: p.profileUrl,
  }));
}

export async function getSubjectAreas() {
  try {
    return await prisma.subjectArea.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: "asc" },
    });
  } catch {
    return [];
  }
}

export async function getFaqs() {
  try {
    return await prisma.faq.findMany({
      orderBy: [{ category: "asc" }, { displayOrder: "asc" }],
    });
  } catch {
    return [];
  }
}
