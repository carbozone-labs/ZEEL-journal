import bcrypt from "bcryptjs";
import {
  BlogStatus,
  PrismaClient,
  UserRole,
} from "@prisma/client";
import { BLOG_POSTS } from "./blog-data";

const prisma = new PrismaClient();

async function main() {
  // First admin account comes from env vars; no accounts are hardcoded.
  const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    await prisma.user.upsert({
      where: { email: adminEmail },
      update: {},
      create: {
        fullName: "System Administrator",
        email: adminEmail,
        passwordHash: await bcrypt.hash(adminPassword, 10),
        role: UserRole.SUPER_ADMIN,
        isActive: true,
      },
    });
  }

  const settings = [
    {
      key: "journal_title",
      value: "ZEEL MULTIDISCIPLINARY RESEARCH JOURNAL",
      description: "Full official journal title",
    },
    {
      key: "journal_short_title",
      value: "Zeel Journal",
      description: "Journal short name",
    },
    {
      key: "journal_subtitle",
      value: "Bi-monthly Multilingual Academic Research Multidisciplinary",
      description: "Masthead tagline / subtitle",
    },
    { key: "issn_online", value: "3139-1486", description: "Online ISSN" },
    { key: "issn_print", value: "3139-9819", description: "Print ISSN" },
    { key: "impact_factor", value: "6.21", description: "Impact Factor" },
    { key: "estd_year", value: "2025", description: "ESTD Year" },
    {
      key: "contact_email",
      value: "editor@bjddjournal.org",
      description: "Official editorial email",
    },
    {
      key: "contact_phone",
      value: "+91 8600071634, +91 98903 82132",
      description: "Editorial office phone numbers",
    },
    {
      key: "office_address",
      value: "Mule Chawl, Dattawadi, Akurdi, Pune – 411033, Maharashtra, India",
      description: "Publisher address",
    },
    { key: "apc_inr", value: "₹900 INR", description: "APC Indian authors" },
    { key: "apc_usd", value: "$14 USD", description: "APC Foreign authors" },
    {
      key: "current_issue_label",
      value: "Call for Papers",
      description: "Current publication volume and period",
    },
    {
      key: "submission_deadline",
      value: "25th December 2026",
      description: "Last submission date",
    },
    {
      key: "publication_frequency",
      value: "Bi-Monthly (6 Issues Per Year)",
      description: "Publication schedule",
    },
    {
      key: "languages_accepted",
      value: "English, Hindi, Marathi",
      description: "Supported manuscript languages",
    },
  ];

  for (const setting of settings) {
    await prisma.journalSetting.upsert({
      where: { key: setting.key },
      update: { value: setting.value, description: setting.description },
      create: setting,
    });
  }

  await prisma.announcement.deleteMany({});
  await prisma.announcement.create({
    data: {
      text: '*** Important Announcement: Call for Papers! Submissions are now open for the upcoming issue. Please visit the "Submit Paper" section to learn more. ***',
      ctaLabel: "Submit Paper",
      ctaUrl: "/submit-paper",
      isActive: true,
    },
  });

  await prisma.downloadTemplate.deleteMany({});
  await prisma.downloadTemplate.createMany({
    data: [
      {
        title: "Manuscript Paper Format",
        fileType: "DOCX",
        fileUrl: "/templates/paper-format.docx",
      },
      {
        title: "Copyright Transfer Form",
        fileType: "PDF",
        fileUrl: "/templates/copyright-form.pdf",
      },
      {
        title: "Author Undertaking Form",
        fileType: "PDF",
        fileUrl: "/templates/undertaking-form.pdf",
      },
    ],
  });

  const subjectAreas = [
    {
      name: "Multidisciplinary Studies",
      code: "MULTI",
      description:
        "Cross-disciplinary empirical studies, policy synthesis, and integrated research.",
      displayOrder: 1,
    },
    {
      name: "Social Sciences",
      code: "SOC-SCI",
      description:
        "Sociology, political science, public administration, and development studies.",
      displayOrder: 2,
    },
    {
      name: "Humanities",
      code: "HUM",
      description:
        "History, philosophy, linguistics, and English, Hindi & Marathi literature.",
      displayOrder: 3,
    },
    {
      name: "Commerce & Management",
      code: "COM-MGT",
      description:
        "Accounting, finance, marketing, HR, and entrepreneurship studies.",
      displayOrder: 4,
    },
    {
      name: "Economics",
      code: "ECO",
      description:
        "Microeconomics, macroeconomics, rural economy, and financial inclusion.",
      displayOrder: 5,
    },
    {
      name: "Education",
      code: "EDU",
      description:
        "Pedagogy, NEP 2020 implementation, curriculum design, and EdTech.",
      displayOrder: 6,
    },
    {
      name: "Arts",
      code: "ARTS",
      description:
        "Visual arts, performing arts, Indian classical traditions, and cultural heritage.",
      displayOrder: 7,
    },
    {
      name: "Science & Technology",
      code: "SCI-TECH",
      description:
        "Physical sciences, computer science, AI, engineering, and applied innovation.",
      displayOrder: 8,
    },
    {
      name: "Law",
      code: "LAW",
      description:
        "Constitutional law, intellectual property rights, cyber law, and jurisprudence.",
      displayOrder: 9,
    },
    {
      name: "Agriculture",
      code: "AGRI",
      description:
        "Agronomy, soil science, sustainable farming, and horticulture.",
      displayOrder: 10,
    },
    {
      name: "Medicine",
      code: "MED",
      description:
        "Public health, clinical sciences, Ayurveda, pharmacy, and allied health.",
      displayOrder: 11,
    },
    {
      name: "Environmental Studies",
      code: "ENV",
      description:
        "Climate resilience, biodiversity, ecology, and sustainable development.",
      displayOrder: 12,
    },
    {
      name: "Hindi & Marathi Literature",
      code: "LIT-DEV",
      description:
        "हिन्दी एवं मराठी साहित्य, भाषाविज्ञान, और तुलनात्मक अध्ययन।",
      displayOrder: 13,
    },
    {
      name: "Psychology & Behavioral Studies",
      code: "PSY",
      description:
        "Cognitive psychology, counseling, and organizational behavior.",
      displayOrder: 14,
    },
    {
      name: "Library & Information Science",
      code: "LIS",
      description:
        "Digital libraries, scientometrics, and knowledge management.",
      displayOrder: 15,
    },
    {
      name: "Mass Communication & Journalism",
      code: "MCJ",
      description:
        "Digital media ethics, journalism, and development communication.",
      displayOrder: 16,
    },
    {
      name: "Life Sciences & Biotechnology",
      code: "BIO",
      description:
        "Botany, zoology, microbiology, and molecular biotechnology.",
      displayOrder: 17,
    },
    {
      name: "Mathematics & Statistics",
      code: "MATH",
      description:
        "Applied mathematics, statistical modeling, and data analytics.",
      displayOrder: 18,
    },
  ];

  for (const area of subjectAreas) {
    await prisma.subjectArea.upsert({
      where: { name: area.name },
      update: area,
      create: area,
    });
  }

  await prisma.faq.deleteMany({});
  await prisma.faq.createMany({
    data: [
      {
        category: "Submission & Languages",
        question: "Which languages are accepted for manuscript submission?",
        answer:
          "We publish in English, Hindi, and Marathi. Other regional languages may be considered with prior editorial approval.",
        displayOrder: 1,
      },
      {
        category: "Submission & Languages",
        question: "What document format and word length are required?",
        answer:
          "Submit in .doc or .docx format (MS Word); PDF is not accepted. Research Articles: 3000–5000 words, Review Papers: up to 5000 words, Short Communications: 1000–1500 words.",
        displayOrder: 2,
      },
      {
        category: "Peer Review & Plagiarism",
        question: "What is the plagiarism limit and review timeline?",
        answer:
          "Submissions must be original and unpublished with plagiarism not exceeding 6% (≤6%). Double-blind peer review takes 7–15 days, final acceptance 15–25 days, and online publication 2–5 days after acceptance.",
        displayOrder: 3,
      },
      {
        category: "Processing Charges (APC)",
        question: "What are the Paper Processing Charges?",
        answer:
          "Indian Authors: ₹900 INR (Optional DOI: ₹300 INR). International Authors: $14 USD (Optional DOI: $5 USD). Standard fee covers up to 10 pages and up to 5 authors, inclusive of Online Publication & E-Certificate.",
        displayOrder: 4,
      },
      {
        category: "Processing Charges (APC)",
        question: "How and when is the processing fee paid?",
        answer:
          "Fees are payable only after manuscript acceptance via UPI, Bank Transfer, Google Pay, PhonePe, or Paytm. Payment instructions are emailed upon acceptance.",
        displayOrder: 5,
      },
    ],
  });

  await prisma.visitorMetric.upsert({
    where: { key: "total_visitors" },
    update: {},
    create: { key: "total_visitors", count: 42500 },
  });

  const currentYear = new Date().getFullYear();
  await prisma.idSequence.upsert({
    where: { year: currentYear },
    update: {},
    create: { year: currentYear, lastNumber: 5 },
  });

  await prisma.blogPost.deleteMany({});
  await prisma.blogPost.createMany({
    data: BLOG_POSTS.map((post) => ({
      ...post,
      status: BlogStatus.PUBLISHED,
      isPublished: true,
    })),
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error("Seed error:", error);
    await prisma.$disconnect();
    process.exit(1);
  });
