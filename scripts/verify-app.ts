import { spawn } from "child_process";
import assert from "assert";
import fs from "fs";
import path from "path";
import JSZip from "jszip";
import {
  SubmissionStatus,
  ReviewInvitationStatus,
  PaymentStatus,
  ArticleVersionLabel,
  ArticleNoticeType,
  CertificateType,
  CertificateStatus,
  TemplateCategory,
  BlogStatus,
  DoiProvider,
  DoiDepositStatus,
  NotificationRecipientType,
} from "@prisma/client";
import { getJwtSecret, signSessionToken } from "../src/backend/auth/auth";
import { getUserJwtSecret } from "../src/backend/auth/user-auth";
import { getBetterAuthSecret } from "../src/backend/auth/better-auth";
import { getR2Config, resolvePrivateFileDownload, uploadPrivateFile } from "../src/backend/integrations/storage";
import { sendSingleEmail } from "../src/backend/services/mailer";
import {
  sanitizeDocxMetadata,
  stripAuthorPiiForReviewer,
} from "../src/backend/services/blind-review";
import { hasPermission } from "../src/backend/auth/rbac";
import {
  computeCurrencySeparatedTotals,
  verifyRazorpayWebhookSignature,
} from "../src/backend/services/finance";
import {
  formatInvoiceNumber,
  generateApcInvoicePdf,
} from "../src/backend/services/invoice";
import {
  formatSequentialCertificateNumber,
  generatePublicationCertificatePdf,
} from "../src/backend/services/certificate";
import { resolveLocalizedCmsContent } from "../src/backend/utils/i18n";
import {
  buildCrossrefXml,
  buildJatsXml,
  buildRis,
  buildZenodoJson,
  validateExportableArticle,
} from "../src/backend/integrations/academic-export";
import { isValidOrcidId } from "../src/backend/integrations/orcid";
import { getRangeStartDate, parseAnalyticsRange } from "../src/backend/integrations/analytics";
import { sanitizeRichText } from "../src/backend/utils/sanitize";
import { assertProductionEnvReady } from "../src/backend/utils/env-guard";

// Load .env for tsx test process if present
try {
  const envPath = path.join(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !(m[1] in process.env)) {
        process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
      }
    }
  }
} catch {
  // Ignore
}

const BASE_URL = "http://127.0.0.1:3099";

function testFailClosedSecrets() {
  const prevEnv = {
    NODE_ENV: process.env.NODE_ENV,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    ADMIN_JWT_SECRET: process.env.ADMIN_JWT_SECRET,
    USER_JWT_SECRET: process.env.USER_JWT_SECRET,
    JWT_SECRET: process.env.JWT_SECRET,
  };

  try {
    const mutableEnv = process.env as Record<string, string | undefined>;
    mutableEnv.NODE_ENV = "production";
    delete mutableEnv.BETTER_AUTH_SECRET;
    delete mutableEnv.ADMIN_JWT_SECRET;
    delete mutableEnv.USER_JWT_SECRET;
    delete mutableEnv.JWT_SECRET;

    assert.throws(() => getBetterAuthSecret(), /must be set/i);
    assert.throws(() => getJwtSecret(), /must be set/i);
    assert.throws(() => getUserJwtSecret(), /must be set/i);

    mutableEnv.BETTER_AUTH_SECRET = "short";
    mutableEnv.ADMIN_JWT_SECRET = "short";
    mutableEnv.USER_JWT_SECRET = "short";

    assert.throws(() => getBetterAuthSecret(), /at least 32 characters/i);
    assert.throws(() => getJwtSecret(), /at least 32 characters/i);
    assert.throws(() => getUserJwtSecret(), /at least 32 characters/i);

    console.log("PASS Fail-closed Better Auth & JWT secret validation in production");
  } finally {
    const mutableEnv = process.env as Record<string, string | undefined>;
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete mutableEnv[k];
      else mutableEnv[k] = v;
    }
  }
}

async function testR2StorageAdapter() {
  const prevEnv = {
    NODE_ENV: process.env.NODE_ENV,
    R2_ACCOUNT_ID: process.env.R2_ACCOUNT_ID,
    R2_ACCESS_KEY_ID: process.env.R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY: process.env.R2_SECRET_ACCESS_KEY,
    R2_PRIVATE_BUCKET: process.env.R2_PRIVATE_BUCKET,
  };

  try {
    const mutableEnv = process.env as Record<string, string | undefined>;
    mutableEnv.R2_ACCOUNT_ID = "test-account-id";
    mutableEnv.R2_ACCESS_KEY_ID = "test-access-key";
    mutableEnv.R2_SECRET_ACCESS_KEY = "test-secret-key";
    mutableEnv.R2_PRIVATE_BUCKET = "bjdd-private";

    const cfg = getR2Config();
    assert.strictEqual(
      cfg.endpoint,
      "https://test-account-id.r2.cloudflarestorage.com"
    );

    const signed = await resolvePrivateFileDownload(
      "r2-private://bjdd-private/manuscripts/2026/sample.docx"
    );
    assert.strictEqual(signed.mode, "redirect");
    assert.ok(
      signed.url.includes("test-account-id.r2.cloudflarestorage.com") &&
        signed.url.includes("X-Amz-Expires=900"),
      `Expected 15-min pre-signed R2 URL, got ${signed.url}`
    );

    mutableEnv.NODE_ENV = "production";
    delete mutableEnv.R2_ACCOUNT_ID;
    delete mutableEnv.R2_ACCESS_KEY_ID;
    delete mutableEnv.R2_SECRET_ACCESS_KEY;
    delete mutableEnv.R2_PRIVATE_BUCKET;

    const fakePdf = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], "test.pdf");
    await assert.rejects(
      () =>
        uploadPrivateFile({
          file: fakePdf,
          folder: "plagiarism-reports",
          allowedTypes: ["pdf"],
        }),
      /must be configured in production/i
    );

    console.log("PASS Cloudflare R2 15-min pre-signed URL & production fail-closed guard");
  } finally {
    const mutableEnv = process.env as Record<string, string | undefined>;
    mutableEnv.NODE_ENV = prevEnv.NODE_ENV;
    mutableEnv.R2_ACCOUNT_ID = prevEnv.R2_ACCOUNT_ID;
    mutableEnv.R2_ACCESS_KEY_ID = prevEnv.R2_ACCESS_KEY_ID;
    mutableEnv.R2_SECRET_ACCESS_KEY = prevEnv.R2_SECRET_ACCESS_KEY;
    mutableEnv.R2_PRIVATE_BUCKET = prevEnv.R2_PRIVATE_BUCKET;
  }
}

async function testMailerUnconfiguredGraceful() {
  const prevKey = process.env.RESEND_API_KEY;
  delete process.env.RESEND_API_KEY;
  try {
    const res = await sendSingleEmail({
      to: "author@example.com",
      subject: "Phase 2 Verification",
      html: "<p>Test</p>",
      templateKey: "phase2_verify",
    });
    assert.strictEqual(res.sent, false);
    assert.strictEqual(res.configured, false);
    console.log("PASS Resend mailer returns { sent: false, configured: false } without crashing");
  } finally {
    if (prevKey !== undefined) process.env.RESEND_API_KEY = prevKey;
  }
}

async function testDoubleBlindSanitizationAndEnums() {
  // 1. Verify DOCX metadata stripping removes author PII
  const zip = new JSZip();
  zip.file(
    "docProps/core.xml",
    `<?xml version="1.0" encoding="UTF-8"?><cp:coreProperties><dc:creator>Dr. Secret Author</dc:creator><cp:lastModifiedBy>Secret Coauthor</cp:lastModifiedBy></cp:coreProperties>`
  );
  zip.file(
    "docProps/app.xml",
    `<?xml version="1.0" encoding="UTF-8"?><Properties><Company>Secret University</Company><Manager>Dean</Manager></Properties>`
  );
  const dirtyDocx = await zip.generateAsync({ type: "nodebuffer" });
  const cleanDocx = await sanitizeDocxMetadata(dirtyDocx);
  const cleanZip = await JSZip.loadAsync(cleanDocx);
  const coreXml = await cleanZip.file("docProps/core.xml")?.async("string");
  const appXml = await cleanZip.file("docProps/app.xml")?.async("string");

  assert.ok(coreXml && !coreXml.includes("Secret Author"), "dc:creator was not stripped");
  assert.ok(coreXml && !coreXml.includes("Secret Coauthor"), "cp:lastModifiedBy was not stripped");
  assert.ok(appXml && !appXml.includes("Secret University"), "Company was not stripped");

  // 2. Verify stripAuthorPiiForReviewer removes all PII keys
  const blinded = stripAuthorPiiForReviewer({
    id: "sub-1",
    paperId: "JRN-2026-00099",
    registrationId: "RID2026JRN099",
    title: "Blinded Paper Title",
    researchArea: "Science & Technology",
    language: "English",
    status: "UNDER_REVIEW",
    currentRound: 2,
    submittedAt: new Date("2026-12-01T00:00:00Z"),
    authors: [{ fullName: "Dr. Secret Author", email: "secret@uni.edu", mobile: "9999999999" }],
    addressLine1: "123 Secret Street",
  } as Parameters<typeof stripAuthorPiiForReviewer>[0]);

  const jsonStr = JSON.stringify(blinded);
  assert.ok(!jsonStr.includes("Secret Author"), "Author name leaked in blinded view");
  assert.ok(!jsonStr.includes("secret@uni.edu"), "Author email leaked in blinded view");
  assert.ok(!jsonStr.includes("9999999999"), "Author phone leaked in blinded view");
  assert.ok(!jsonStr.includes("Secret Street"), "Author address leaked in blinded view");

  // 3. Verify multi-round & invitation lifecycle enums exist
  for (const st of [
    "SUBMITTED",
    "SCREENING",
    "UNDER_REVIEW",
    "REVISION_REQUIRED",
    "REVISION_SUBMITTED",
    "ACCEPTED",
    "REJECTED",
    "PUBLISHED",
  ]) {
    assert.ok(st in SubmissionStatus, `Missing SubmissionStatus.${st}`);
  }
  for (const inv of ["INVITED", "ACCEPTED", "DECLINED", "EXPIRED", "COMPLETED"]) {
    assert.ok(inv in ReviewInvitationStatus, `Missing ReviewInvitationStatus.${inv}`);
  }

  console.log("PASS Double-blind DOCX metadata stripping, PII redaction & multi-round enums");
}

function testRbacMatrix() {
  assert.strictEqual(hasPermission("SUPER_ADMIN", "USERS_MANAGE"), true);
  assert.strictEqual(hasPermission("SUPER_ADMIN", "SETTINGS_MANAGE"), true);
  assert.strictEqual(hasPermission("FINANCE", "FINANCE_MANAGE"), true);
  assert.strictEqual(hasPermission("FINANCE", "USERS_MANAGE"), false);
  assert.strictEqual(hasPermission("CONTENT", "CMS_MANAGE"), true);
  assert.strictEqual(hasPermission("CONTENT", "AUDIT_VIEW"), false);
  assert.strictEqual(hasPermission("REVIEWER", "MANUSCRIPTS_MANAGE"), false);
  assert.strictEqual(hasPermission("REVIEWER", "USERS_MANAGE"), false);
  assert.strictEqual(hasPermission("PUBLICATION", "PUBLICATIONS_MANAGE"), true);
  assert.strictEqual(hasPermission("PUBLICATION", "FINANCE_MANAGE"), false);
  console.log("PASS Granular RBAC permission matrix (7 roles x 17 permissions)");
}

async function testFinanceInvoiceAndWebhook() {
  // 1. Webhook HMAC signature verification
  const secret = "rzp_test_webhook_secret_32_chars_min";
  const body = JSON.stringify({ event: "payment.captured" });
  const crypto = await import("crypto");
  const validSig = crypto.createHmac("sha256", secret).update(body).digest("hex");

  assert.strictEqual(verifyRazorpayWebhookSignature(body, validSig, secret), true);
  assert.strictEqual(verifyRazorpayWebhookSignature(body, "deadbeef", secret), false);
  assert.strictEqual(verifyRazorpayWebhookSignature(body, validSig, ""), false);

  // 2. Invoice number & PDF generation (%PDF header)
  const invNo = formatInvoiceNumber(2026, 1);
  assert.strictEqual(invNo, "INV-2026-00001");
  const pdfBytes = await generateApcInvoicePdf({
    invoiceNumber: invNo,
    journalTitle: "ZEEL MULTIDISCIPLINARY RESEARCH JOURNAL",
    publisherAddress: "Pune, Maharashtra, India",
    contactEmail: "editor@bjddjournal.org",
    issnOnline: "3139-1486",
    paperId: "JRN-2026-00001",
    registrationId: "RID2026JRN001",
    paperTitle: "Sample Verification Manuscript",
    authorName: "Dr. Test Author",
    authorInstitution: "COEP Technological University",
    currency: "INR",
    amount: "900.00",
    paymentMode: "RAZORPAY",
    transactionId: "pay_test123",
    statusLabel: "PAID",
    issuedAt: new Date("2026-12-12T00:00:00Z"),
  });
  const header = Buffer.from(pdfBytes.slice(0, 5)).toString("ascii");
  assert.strictEqual(header, "%PDF-");

  // 3. Currency-separated totals (INR & USD never mixed)
  const totals = computeCurrencySeparatedTotals([
    { currency: "INR", amount: 900, paymentStatus: "VERIFIED" },
    { currency: "INR", amount: 1200, paymentStatus: "VERIFIED" },
    { currency: "USD", amount: 14, paymentStatus: "VERIFIED" },
    { currency: "INR", amount: 900, refundAmount: 450, paymentStatus: "PARTIALLY_REFUNDED" },
    { currency: "USD", amount: 14, refundAmount: 14, paymentStatus: "REFUNDED" },
    { currency: "INR", amount: 900, paymentStatus: "PENDING" },
    { currency: "USD", amount: 19, paymentStatus: "DISPUTED" },
  ]);
  assert.strictEqual(totals.inrVerified, 2100);
  assert.strictEqual(totals.usdVerified, 14);
  assert.strictEqual(totals.inrRefunded, 450);
  assert.strictEqual(totals.usdRefunded, 14);
  assert.strictEqual(totals.pendingCount, 1);
  assert.strictEqual(totals.failedOrDisputedCount, 1);

  for (const st of [
    "PENDING",
    "INITIATED",
    "AUTHORIZED",
    "VERIFIED",
    "FAILED",
    "EXPIRED",
    "CANCELLED",
    "REFUNDED",
    "PARTIALLY_REFUNDED",
    "DISPUTED",
  ]) {
    assert.ok(st in PaymentStatus, `Missing PaymentStatus.${st}`);
  }

  console.log("PASS Razorpay HMAC check, PDF invoice generation, currency separation & PaymentStatus enums");
}

async function testPublishingAndCertificateRegistry() {
  for (const lbl of ["ORIGINAL", "CORRECTED_VERSION", "RETRACTED_WATERMARKED"]) {
    assert.ok(lbl in ArticleVersionLabel, `Missing ArticleVersionLabel.${lbl}`);
  }
  for (const nt of ["CORRECTION", "EXPRESSION_OF_CONCERN", "RETRACTION"]) {
    assert.ok(nt in ArticleNoticeType, `Missing ArticleNoticeType.${nt}`);
  }
  for (const ct of ["AUTHOR", "REVIEWER", "EDITOR"]) {
    assert.ok(ct in CertificateType, `Missing CertificateType.${ct}`);
  }
  for (const cs of ["ACTIVE", "REVOKED"]) {
    assert.ok(cs in CertificateStatus, `Missing CertificateStatus.${cs}`);
  }

  const certNo = formatSequentialCertificateNumber(2026, 42);
  assert.strictEqual(certNo, "CERT-2026-00042");

  for (const certType of ["AUTHOR", "REVIEWER", "EDITOR"] as const) {
    const bytes = await generatePublicationCertificatePdf({
      certificateId: certNo,
      certificateType: certType,
      journalTitle: "ZEEL MULTIDISCIPLINARY RESEARCH JOURNAL",
      issnOnline: "3139-1486",
      issnPrint: "3139-9819",
      authorName: "Dr. Test Recipient",
      authorDesignation: "Professor",
      authorInstitution: "COEP Technological University",
      articleTitle: "Sample Verification Title",
      volumeNumber: 2,
      issueNumber: 6,
      periodLabel: "November-December 2026",
      paperId: "JRN-2026-00001",
      registrationId: "RID2026JRN001",
      doi: null,
      publishedAt: new Date("2026-12-12T00:00:00Z"),
      verificationUrl: "https://bjddjournal.org/verify-certificate?code=CERT-2026-00042",
    });
    assert.strictEqual(Buffer.from(bytes.slice(0, 5)).toString("ascii"), "%PDF-");
  }

  console.log("PASS Publishing versioning enums & Author/Reviewer/Editor certificate PDF generation");
}

function testLocalizationAndCmsEnums() {
  for (const cat of [
    "MANUSCRIPT_TEMPLATE",
    "COPYRIGHT_FORM",
    "UNDERTAKING_FORM",
    "POLICY_DOC",
  ]) {
    assert.ok(cat in TemplateCategory, `Missing TemplateCategory.${cat}`);
  }
  for (const st of ["DRAFT", "PUBLISHED", "SCHEDULED"]) {
    assert.ok(st in BlogStatus, `Missing BlogStatus.${st}`);
  }

  const sample = {
    titleEn: "Publication Ethics",
    titleHi: "प्रकाशन नैतिकता",
    titleMr: null,
    bodyEn: "We follow COPE guidelines.",
    bodyHi: "हम COPE दिशानिर्देशों का पालन करते हैं।",
    bodyMr: null,
  };

  const en = resolveLocalizedCmsContent(sample, "en");
  assert.strictEqual(en.title, "Publication Ethics");
  assert.strictEqual(en.isFallback, false);

  const hi = resolveLocalizedCmsContent(sample, "hi");
  assert.strictEqual(hi.title, "प्रकाशन नैतिकता");
  assert.strictEqual(hi.isFallback, false);

  const mr = resolveLocalizedCmsContent(sample, "mr");
  assert.strictEqual(mr.title, "Publication Ethics");
  assert.strictEqual(mr.isFallback, true);

  console.log("PASS Multilingual CMS resolution (EN/HI/MR + fallback) & CMS enums");
}

function testPhase8Integrations() {
  for (const p of ["CROSSREF", "ZENODO", "MANUAL"]) {
    assert.ok(p in DoiProvider, `Missing DoiProvider.${p}`);
  }
  for (const s of ["EXPORTED_READY", "SUBMITTED", "REGISTERED", "FAILED"]) {
    assert.ok(s in DoiDepositStatus, `Missing DoiDepositStatus.${s}`);
  }
  for (const r of ["AUTHOR", "STAFF"]) {
    assert.ok(r in NotificationRecipientType, `Missing NotificationRecipientType.${r}`);
  }

  const sampleArticle = {
    paperId: "JRN-2026-00099",
    registrationId: "RID2026JRN099",
    title: "Interdisciplinary Research in Rural Governance",
    abstract: "An empirical study across Maharashtra districts.",
    keywords: ["Governance", "Rural Policy"],
    doi: null as string | null,
    pageRange: "12-24",
    publishedAt: new Date("2026-12-01T00:00:00Z"),
    volumeNumber: 2,
    issueNumber: 6,
    publicationYear: 2026,
    journalTitle: "ZEEL MULTIDISCIPLINARY RESEARCH JOURNAL",
    issnOnline: "3139-1486",
    authors: [{ fullName: "Dr. Asha Kulkarni", institution: "Pune University" }],
  };

  const invalidCrossref = validateExportableArticle(sampleArticle, "crossref");
  assert.strictEqual(invalidCrossref.valid, false);

  sampleArticle.doi = "10.5281/zenodo.1234567";
  const validCrossref = validateExportableArticle(sampleArticle, "crossref");
  assert.strictEqual(validCrossref.valid, true);

  assert.ok(buildCrossrefXml(sampleArticle).includes("<doi_batch"));
  assert.ok(buildZenodoJson(sampleArticle).includes('"upload_type": "publication"'));
  assert.ok(buildJatsXml(sampleArticle).includes("<article "));
  assert.ok(buildRis(sampleArticle).includes("TY  - JOUR"));

  assert.strictEqual(isValidOrcidId("0000-0002-1825-0097"), true);
  assert.strictEqual(isValidOrcidId("https://orcid.org/0000-0002-1825-0097"), true);
  assert.strictEqual(isValidOrcidId("0000-0002-1825-0098"), false);

  assert.strictEqual(parseAnalyticsRange("90d"), "90d");
  assert.strictEqual(parseAnalyticsRange("invalid"), "30d");
  assert.ok(getRangeStartDate("7d") instanceof Date);
  assert.strictEqual(getRangeStartDate("all"), null);

  // Phase 9 XSS sanitization & production env guard
  const dirty = '<script>alert(1)</script><p onclick="evil()">Clean</p><a href="javascript:alert(2)">Link</a>';
  const cleaned = sanitizeRichText(dirty);
  assert.ok(!cleaned.includes("<script"), "Script tag should be stripped");
  assert.ok(!cleaned.includes("onclick"), "Event handler should be stripped");
  assert.ok(!cleaned.includes("javascript:"), "javascript: URI should be neutralized");
  assert.ok(cleaned.includes("Clean"), "Safe content should be preserved");

  const prevEnv = process.env.NODE_ENV;
  const prevResend = process.env.RESEND_API_KEY;
  (process.env as Record<string, string | undefined>).NODE_ENV = "production";
  delete process.env.RESEND_API_KEY;
  let envThrew = false;
  try {
    assertProductionEnvReady();
  } catch {
    envThrew = true;
  } finally {
    (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
    if (prevResend !== undefined) process.env.RESEND_API_KEY = prevResend;
  }
  assert.ok(envThrew, "assertProductionEnvReady must fail closed in production");

  console.log("PASS Phase 8/9 exports, ORCID checksum, analytics ranges, XSS sanitization & prod env guard");
}

async function waitForServer(url: string, timeoutMs = 20000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
      if (res.status < 500) return;
    } catch {
      // Server not ready yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Server did not become ready within ${timeoutMs}ms`);
}

async function runTests() {
  testFailClosedSecrets();
  testRbacMatrix();
  await testFinanceInvoiceAndWebhook();
  await testPublishingAndCertificateRegistry();
  testLocalizationAndCmsEnums();
  testPhase8Integrations();
  await testR2StorageAdapter();
  await testMailerUnconfiguredGraceful();
  await testDoubleBlindSanitizationAndEnums();

  const server = spawn("npx", ["next", "start", "-p", "3099", "-H", "127.0.0.1"], {
    stdio: "pipe",
    shell: true,
    env: { ...process.env, PORT: "3099" },
  });

  try {
    await waitForServer(`${BASE_URL}/api/captcha`);

    // 1. Health check (determines whether live DB is available)
    const healthRes = await fetch(`${BASE_URL}/api/health`, {
      signal: AbortSignal.timeout(10000),
    });
    const healthJson = (await healthRes.json()) as {
      status?: string;
      database?: string;
      storage?: string;
    };
    const dbOnline = healthJson.database === "ok";
    console.log(
      `INFO GET /api/health -> ${healthRes.status} (status=${healthJson.status}, db=${healthJson.database}, storage=${healthJson.storage})`
    );

    // 2. /api/captcha
    const captchaRes = await fetch(`${BASE_URL}/api/captcha`, {
      signal: AbortSignal.timeout(10000),
    });
    const captchaJson = (await captchaRes.json()) as {
      question?: string;
      token?: string;
    };
    if (captchaRes.status !== 200 || !captchaJson.question || !captchaJson.token) {
      throw new Error("Invalid response from /api/captcha");
    }
    console.log(`PASS GET /api/captcha -> 200`);

    // 3. Unauthenticated /dashboard -> /login redirect & /admin -> /admin/login redirect
    const dashRes = await fetch(`${BASE_URL}/dashboard`, {
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    const dashLoc = dashRes.headers.get("location") || "";
    if ((dashRes.status !== 307 && dashRes.status !== 302) || !dashLoc.includes("/login")) {
      throw new Error(
        `Expected redirect to /login for unauthenticated /dashboard, got ${dashRes.status} (${dashLoc})`
      );
    }
    console.log(`PASS GET /dashboard (unauthenticated) -> ${dashRes.status} -> ${dashLoc}`);

    const adminRes = await fetch(`${BASE_URL}/admin`, {
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    const adminLoc = adminRes.headers.get("location") || "";
    if (
      (adminRes.status !== 307 && adminRes.status !== 302) ||
      !adminLoc.includes("/admin/login")
    ) {
      throw new Error(
        `Expected redirect to /admin/login for unauthenticated /admin, got ${adminRes.status} (${adminLoc})`
      );
    }
    console.log(`PASS GET /admin (unauthenticated) -> ${adminRes.status} -> ${adminLoc}`);

    // 4. Protected /api/admin/* and /api/reviewer/* return 401/403
    for (const api of [
      { method: "POST", path: "/api/admin/cms" },
      { method: "POST", path: "/api/admin/issues" },
      { method: "GET", path: "/api/admin/files?submissionId=test&key=test" },
      { method: "GET", path: "/api/admin/users" },
      { method: "GET", path: "/api/admin/authors" },
      { method: "GET", path: "/api/admin/editorial-board" },
      { method: "GET", path: "/api/admin/subjects" },
      { method: "GET", path: "/api/admin/inbox" },
      { method: "GET", path: "/api/admin/audit" },
      { method: "GET", path: "/api/admin/settings" },
      { method: "GET", path: "/api/admin/finance" },
      { method: "POST", path: "/api/admin/finance/reconcile/test" },
      { method: "GET", path: "/api/admin/publications" },
      { method: "GET", path: "/api/admin/certificates" },
      { method: "GET", path: "/api/reviewer/assignments" },
    ]) {
      const apiRes = await fetch(`${BASE_URL}${api.path}`, {
        method: api.method,
        signal: AbortSignal.timeout(10000),
      });
      if (apiRes.status !== 401 && apiRes.status !== 403) {
        throw new Error(
          `Expected 401/403 for unauthenticated ${api.method} ${api.path}, got ${apiRes.status}`
        );
      }
      console.log(`PASS ${api.method} ${api.path} (unauthenticated) -> ${apiRes.status}`);
    }

    // 4b. REVIEWER, CONTENT, and FINANCE negative RBAC checks (403 Forbidden)
    const reviewerToken = await signSessionToken({
      sub: "00000000-0000-0000-0000-000000000099",
      email: "reviewer@journal.org",
      fullName: "Test Reviewer",
      role: "REVIEWER",
    });
    const contentToken = await signSessionToken({
      sub: "00000000-0000-0000-0000-000000000098",
      email: "content@journal.org",
      fullName: "Test Content",
      role: "CONTENT",
    });
    const financeToken = await signSessionToken({
      sub: "00000000-0000-0000-0000-000000000097",
      email: "finance@journal.org",
      fullName: "Test Finance",
      role: "FINANCE",
    });

    const rbacDeniedChecks = [
      { role: "REVIEWER", token: reviewerToken, method: "GET", path: "/api/admin/files?submissionId=test&key=test" },
      { role: "REVIEWER", token: reviewerToken, method: "POST", path: "/api/admin/submissions/test/assign" },
      { role: "REVIEWER", token: reviewerToken, method: "POST", path: "/api/admin/submissions/test/decision" },
      { role: "REVIEWER", token: reviewerToken, method: "GET", path: "/api/admin/users" },
      { role: "REVIEWER", token: reviewerToken, method: "GET", path: "/api/admin/audit" },
      { role: "CONTENT", token: contentToken, method: "GET", path: "/api/admin/users" },
      { role: "CONTENT", token: contentToken, method: "GET", path: "/api/admin/audit" },
      { role: "FINANCE", token: financeToken, method: "POST", path: "/api/admin/users" },
      { role: "FINANCE", token: financeToken, method: "PATCH", path: "/api/admin/users" },
      { role: "CONTENT", token: contentToken, method: "GET", path: "/api/admin/publications" },
      { role: "CONTENT", token: contentToken, method: "GET", path: "/api/admin/certificates" },
      { role: "REVIEWER", token: reviewerToken, method: "GET", path: "/api/admin/publications" },
    ];

    for (const chk of rbacDeniedChecks) {
      const res = await fetch(`${BASE_URL}${chk.path}`, {
        method: chk.method,
        headers: { Cookie: `admin_session=${chk.token}` },
        signal: AbortSignal.timeout(10000),
      });
      if (res.status !== 403) {
        throw new Error(
          `Expected 403 for ${chk.role} ${chk.method} ${chk.path}, got ${res.status}`
        );
      }
      console.log(`PASS ${chk.role} ${chk.method} ${chk.path} -> 403`);
    }

    // 4c. Razorpay webhook rejects missing/invalid signature with 401
    const webhookRes = await fetch(`${BASE_URL}/api/webhooks/razorpay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": "invalid",
      },
      body: JSON.stringify({ event: "payment.captured" }),
      signal: AbortSignal.timeout(10000),
    });
    if (webhookRes.status !== 401) {
      throw new Error(
        `Expected 401 for invalid Razorpay webhook signature, got ${webhookRes.status}`
      );
    }
    console.log(`PASS POST /api/webhooks/razorpay (invalid signature) -> 401`);

    // 4d. Phase 8 OAI-PMH, Notifications & Analytics guards
    const oaiIdRes = await fetch(`${BASE_URL}/api/oai?verb=Identify`, {
      signal: AbortSignal.timeout(10000),
    });
    const oaiIdXml = await oaiIdRes.text();
    if (
      oaiIdRes.status !== 200 ||
      !oaiIdXml.includes("<OAI-PMH") ||
      !oaiIdXml.includes("<protocolVersion>2.0</protocolVersion>")
    ) {
      throw new Error(`OAI-PMH Identify failed: status=${oaiIdRes.status}`);
    }
    console.log("PASS GET /api/oai?verb=Identify -> 200 OAI-PMH 2.0 XML");

    const oaiFmtRes = await fetch(`${BASE_URL}/api/oai?verb=ListMetadataFormats`, {
      signal: AbortSignal.timeout(10000),
    });
    const oaiFmtXml = await oaiFmtRes.text();
    if (oaiFmtRes.status !== 200 || !oaiFmtXml.includes("<metadataPrefix>oai_dc</metadataPrefix>")) {
      throw new Error(`OAI-PMH ListMetadataFormats failed: status=${oaiFmtRes.status}`);
    }
    console.log("PASS GET /api/oai?verb=ListMetadataFormats -> 200 oai_dc");

    const notifUnauth = await fetch(`${BASE_URL}/api/notifications`, {
      signal: AbortSignal.timeout(10000),
    });
    if (notifUnauth.status !== 401) {
      throw new Error(`Expected 401 for unauthenticated /api/notifications, got ${notifUnauth.status}`);
    }
    console.log("PASS GET /api/notifications (unauthenticated) -> 401");

    const analyticsUnauth = await fetch(`${BASE_URL}/api/admin/analytics`, {
      signal: AbortSignal.timeout(10000),
    });
    if (analyticsUnauth.status !== 401) {
      throw new Error(`Expected 401 for unauthenticated /api/admin/analytics, got ${analyticsUnauth.status}`);
    }
    console.log("PASS GET /api/admin/analytics (unauthenticated) -> 401");

    // 4e. Phase 9 Security Headers & IDOR / Author API Guards
    const robotsRes = await fetch(`${BASE_URL}/robots.txt`, {
      signal: AbortSignal.timeout(10000),
    });
    if (robotsRes.status !== 200) {
      throw new Error(`Expected 200 for /robots.txt, got ${robotsRes.status}`);
    }
    for (const hdr of [
      "content-security-policy",
      "x-frame-options",
      "x-content-type-options",
      "referrer-policy",
      "strict-transport-security",
      "permissions-policy",
    ]) {
      if (!robotsRes.headers.get(hdr)) {
        throw new Error(`Missing required security header: ${hdr}`);
      }
    }
    console.log("PASS GET /robots.txt -> 200 + all 6 HTTP security headers present");

    for (const userApi of [
      { method: "GET", path: "/api/payments/test-id/invoice" },
      { method: "POST", path: "/api/user/payments/submit-utr" },
      { method: "POST", path: "/api/user/submissions/test-id/galley-proof" },
      { method: "POST", path: "/api/user/submissions/test-id/revise" },
    ]) {
      const res = await fetch(`${BASE_URL}${userApi.path}`, {
        method: userApi.method,
        signal: AbortSignal.timeout(10000),
      });
      if (res.status !== 401) {
        throw new Error(`Expected 401 for unauthenticated ${userApi.method} ${userApi.path}, got ${res.status}`);
      }
      console.log(`PASS ${userApi.method} ${userApi.path} (unauthenticated) -> 401`);
    }

    // Public route regression sweep (logs SKIP if DB is offline for SSR routes)
    const publicRoutes = [
      "/",
      "/about",
      "/current-issue",
      "/archives",
      "/special-issues",
      "/editorial-board",
      "/authors",
      "/submit-paper",
      "/blogs",
      "/faqs",
      "/contact",
      "/verify-certificate",
      "/sitemap.xml",
    ];
    for (const route of publicRoutes) {
      if (!dbOnline) {
        console.log(`SKIP (DB offline) GET ${route}`);
        continue;
      }
      const res = await fetch(`${BASE_URL}${route}`, {
        signal: AbortSignal.timeout(15000),
      });
      if (res.status !== 200) {
        throw new Error(`Expected 200 for ${route}, got ${res.status}`);
      }
      console.log(`PASS GET ${route} -> 200`);
    }

    // 5. Better Auth & UI routes (DB-dependent if layout/session queries DB)
    for (const authPath of [
      "/api/auth/author/get-session",
      "/api/auth/admin/get-session",
    ]) {
      if (!dbOnline) {
        console.log(`SKIP (DB offline) GET ${authPath}`);
        continue;
      }
      const res = await fetch(`${BASE_URL}${authPath}`, {
        signal: AbortSignal.timeout(10000),
      });
      if (res.status >= 500) {
        throw new Error(`Unexpected 5xx for ${authPath}: ${res.status}`);
      }
      console.log(`PASS GET ${authPath} -> ${res.status}`);
    }

    for (const route of ["/login", "/register", "/admin/login"]) {
      if (!dbOnline) {
        console.log(`SKIP (DB offline) GET ${route}`);
        continue;
      }
      const res = await fetch(`${BASE_URL}${route}`, {
        signal: AbortSignal.timeout(20000),
      });
      if (res.status !== 200) {
        throw new Error(`Expected 200 for ${route}, got ${res.status}`);
      }
      console.log(`PASS GET ${route} -> 200`);
    }

    console.log("\nPhase 2 verification checks completed!");
  } finally {
    if (process.platform === "win32" && server.pid) {
      spawn("taskkill", ["/pid", String(server.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    } else {
      server.kill("SIGTERM");
    }
  }
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Verification failed:", err);
    process.exit(1);
  });
