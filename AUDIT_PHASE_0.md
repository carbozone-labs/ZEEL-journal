# Phase 0: Repository Audit & Baseline Verification

**Repository:** `academic-journal-platform`  
**Audit Date:** 2026-12-12  
**Mode:** Read-Only Audit & Baseline Verification (no application code or schema modified)

---

## 1. Executive Summary & Phase 1 Readiness

The `academic-journal-platform` codebase is a Next.js 15 (`15.5.29` / React 19) + Prisma 6 (`6.3.1`) + PostgreSQL application with a solid foundational structure: all public journal pages, author portal flows, submission wizard, PDF certificate generation, academic metadata exports, and baseline builds pass cleanly (`prisma validate`, `tsc --noEmit`, `next build` all exit `0`).

However, the repository is **NOT production-ready** and has **critical security, double-blind integrity, persistence, and stack-migration blockers** that must be resolved in Phase 1 before deployment:

| Severity | Finding | Location |
|---|---|---|
| **CRITICAL** | **Double-blind peer review identity leak**: Author names, emails, mobile numbers, institutions, and postal addresses are queried and rendered to `REVIEWER` users in both list and detail views. | `src/app/admin/submissions/page.tsx`, `src/app/admin/submissions/[id]/page.tsx`, `src/components/admin/SubmissionDetailClient.tsx` |
| **CRITICAL** | **Hardcoded JWT & CAPTCHA fallback secrets**: `getJwtSecret()`, `getUserJwtSecret()`, and `getSecret()` fall back to hardcoded dev strings (and `CAPTCHA_SECRET` / `DATABASE_URL`) if env vars are missing. | `src/lib/auth.ts`, `src/lib/user-auth.ts`, `src/lib/captcha.ts` |
| **HIGH** | **Local filesystem persistence for published PDFs & fallback private uploads**: `uploadPublicPublishedPdf()` writes exclusively to `public/published-articles/` (no R2/S3 support); `uploadPrivateFile()` falls back to `uploads/private/`. Ephemeral/serverless deployments will lose files. | `src/lib/storage.ts`, `src/app/api/articles/[id]/download/route.ts` |
| **HIGH** | **Silent email fallback**: `sendSingleEmail()` logs to `console.info` and returns `{ sent: true }` when `RESEND_API_KEY` and `SMTP_HOST` are unset. | `src/lib/mailer.ts` |
| **HIGH** | **5+ Prisma models unexposed in Admin**: `ContactInquiry`, `EditorialApplication`, `SubjectArea`, `AuditLog`, `JournalSetting`, and `User` (staff/reviewer management) have no admin UI or APIs. | `prisma/schema.prisma`, `src/components/admin/AdminSidebar.tsx`, `src/components/admin/CmsManagerClient.tsx` |
| **MEDIUM** | **In-memory rate limiting & hardcoded visitor fallback**: `rate-limit.ts` uses an in-memory `Map`; visitor counter falls back to `42500` / `"42,500+"`. | `src/lib/rate-limit.ts`, `src/app/admin/page.tsx`, `src/components/layout/VisitorCounter.tsx` |
| **MEDIUM** | **Missing `RAZORPAY_WEBHOOK_SECRET` in `.env.example`** & dual/legacy payment routes (`/api/user/payments/gateway/*` alongside `/api/user/payments/razorpay-*`). | `.env.example`, `src/app/api/webhooks/razorpay/route.ts` |

**Phase 1 Readiness Status:** **BLOCKED on Security & Persistence Fixes** — Baseline build is green, so Phase 1 can immediately proceed with: (1) fixing double-blind leaks & hardcoded secrets, (2) migrating auth to Better Auth, (3) enforcing Cloudflare R2 for both private and public PDFs, (4) enforcing Resend, and (5) exposing missing Admin/CMS modules.

---

## 2. Four-State Feature Matrix

Legend:
- **IMPLEMENTED**: Complete end-to-end UI + API + DB wiring with proper validation.
- **PARTIAL**: Works in dev/local or covers only part of the lifecycle, missing production hardening or full CRUD.
- **NEEDS REPAIR**: Implemented but has a security, privacy, or correctness defect.
- **MISSING**: Schema/intent exists or is required by target architecture, but UI/API is absent.

### 2.1 Public Portal & Academic Publishing

| Feature / Route | Status | Evidence & Notes |
|---|---|---|
| Home Page (`/`) | **IMPLEMENTED** | `src/app/page.tsx`, `AnnouncementTicker`, `SubjectAreasGrid`, `IndexingStrip`, `PublicationTimeline` |
| About, Authors, Contact, FAQs (`/about`, `/authors`, `/contact`, `/faqs`) | **IMPLEMENTED** | `src/app/about/page.tsx`, `src/app/authors/page.tsx`, `src/app/contact/page.tsx`, `src/app/faqs/page.tsx` |
| Current Issue, Archives, Special Issues (`/current-issue`, `/archives`, `/archives/[volume]/[issue]`, `/special-issues`) | **IMPLEMENTED** | Backed by `Volume`, `Issue`, `Article`, `ArticleAuthor` |
| Article Detail & Google Scholar Meta (`/article/[paperId]`) | **IMPLEMENTED** | `src/app/article/[paperId]/page.tsx` (`citation_*` meta tags, view counter, `CitationWidget`, `CertificateDownloadMenu`) |
| Article PDF Download (`/api/articles/[id]/download`) | **PARTIAL** | `src/app/api/articles/[id]/download/route.ts` — increments `downloadCount`, but reads from local `public/` or redirects to local URL; lacks `s3://` R2 resolution. |
| Editorial Board & Apply (`/editorial-board`, `/api/editorial-apply`) | **PARTIAL** | Public display and application submission work, but submitted `EditorialApplication` records cannot be reviewed in Admin. |
| Blogs (`/blogs`, `/blogs/[slug]`) | **IMPLEMENTED** | `src/app/blogs/page.tsx`, `src/app/blogs/[slug]/page.tsx` |
| SEO (`robots.ts`, `sitemap.ts`) | **IMPLEMENTED** | Dynamic sitemap includes static pages, issues, articles, and published blog posts. |
| Visitor Counter (`/api/visitors`, `VisitorCounter.tsx`) | **PARTIAL** | Persists in `VisitorMetric`, but seeds/falls back to hardcoded `42500` (`VisitorCounter.tsx:45`, `admin/page.tsx:63`). |
| Health Check (`/api/health`) | **PARTIAL** | `src/app/api/health/route.ts` checks DB and S3 `HeadBucketCommand`, reports `"local-fallback"` when S3 is unconfigured; does not check Resend or Razorpay. |

### 2.2 Author Portal & Manuscript Submission

| Feature / Route | Status | Evidence & Notes |
|---|---|---|
| Submission Wizard (`/submit-paper`, `POST /api/submissions`) | **PARTIAL** | 3-step wizard (`SubmissionWizard.tsx`), magic-byte file validation (`verifyFileMagicBytes`), math CAPTCHA, auto `JRN-YYYY-NNNNN` / `RID...` IDs. Uses local fallback storage & silent email fallback when env vars are missing. |
| Author Auth (`/login`, `/register`, `/api/user/*`) | **NEEDS REPAIR** | Custom JWT cookie (`user_session`) with hardcoded fallback secret (`src/lib/user-auth.ts:16`). Target stack requires **Better Auth**. |
| Author Dashboard (`/dashboard`) | **IMPLEMENTED** | `src/app/dashboard/page.tsx` lists author's submissions, statuses, APC status, certificate & PDF downloads. |
| Author APC Payment (`/dashboard/pay/[submissionId]`) | **PARTIAL** | Supports Razorpay (`razorpay-order`, `razorpay-verify`) and manual UPI/UTR (`submit-utr`, `gateway/create-session`, `gateway/confirm`), but mixes Razorpay + custom sandbox gateway in `gateway/create-session`. |

### 2.3 Reviewer Workflow

| Feature / Route | Status | Evidence & Notes |
|---|---|---|
| Reviewer Queue (`/admin/submissions`) | **NEEDS REPAIR** | Filters by `reviews: { some: { reviewerId: user.sub } }`, **but leaks `authors[0].fullName` in the table and allows searching by author name**. |
| Reviewer Detail & Decision (`/admin/submissions/[id]`, `POST /api/admin/submissions/[id]/review`) | **NEEDS REPAIR** | Review submission works (`ReviewAssignment` + `AuditLog`), **but `SubmissionDetailClient` renders full author names, emails, phones, and address to `REVIEWER`**. |
| Private File Download (`/api/admin/files`) | **PARTIAL** | Verifies `REVIEWER` assignment before serving file, but serves raw `.doc`/`.docx` without author-metadata stripping or separate blinded manuscript upload. |

### 2.4 Admin Modules & CMS

| Feature / Route | Status | Evidence & Notes |
|---|---|---|
| Admin Auth (`/admin/login`, `/api/admin/login`, `/api/admin/logout`) | **NEEDS REPAIR** | Custom JWT (`admin_session`) with hardcoded fallback secret (`src/lib/auth.ts:19`). Target stack requires **Better Auth**. |
| Admin Overview (`/admin`) | **PARTIAL** | Real DB KPIs for submissions/revenue, but `Live Visitors` uses `?? 42500` fallback (`src/app/admin/page.tsx:63`). |
| Manuscript Management (`/admin/submissions/[id]`, `assign`, `status`, `payment`, `publish`) | **PARTIAL** | Full editorial workflow works, but `publish` writes final PDF to local `public/published-articles/` (`src/lib/storage.ts:178-182`). |
| Volumes & Issues Manager (`/admin/issues`, `/api/admin/issues`) | **IMPLEMENTED** | Create volumes, create regular/special issues, set active current issue, writes `AuditLog`. |
| CMS Manager (`/admin/cms`, `/api/admin/cms`) | **PARTIAL** | Covers `Announcement`, `EditorialBoardMember`, `DownloadTemplate`, `BlogPost`, `Faq` (create/delete/toggle only — no edit/update). **Missing `SubjectArea` and `JournalSetting`**. |
| Contact Inquiries Admin | **MISSING** | `ContactInquiry` model exists (`prisma/schema.prisma:127-134`), `POST /api/contact` writes to it, **no admin UI or API**. |
| Editorial Applications Admin | **MISSING** | `EditorialApplication` model exists (`prisma/schema.prisma:348-358`), `POST /api/editorial-apply` writes to it, **no admin UI or API**. |
| Audit Log Viewer | **MISSING** | `AuditLog` model exists (`prisma/schema.prisma:248-260`) and 6 routes write to it, **no admin UI or API**. |
| Staff / Reviewer User Management | **MISSING** | `User` model exists (`prisma/schema.prisma:136-150`), **no admin UI or API** to create/edit/deactivate editors or reviewers. |

### 2.5 Payments, Certificates & Integrations

| Feature / Route | Status | Evidence & Notes |
|---|---|---|
| Razorpay Orders & Verification (`/api/user/payments/razorpay-order`, `razorpay-verify`) | **IMPLEMENTED** | HMAC-SHA256 signature verification using `RAZORPAY_KEY_SECRET` and `timingSafeEqual`. |
| Razorpay Webhook (`/api/webhooks/razorpay`) | **PARTIAL** | Verifies `x-razorpay-signature` with `RAZORPAY_WEBHOOK_SECRET`, handles `payment.captured`, **but `RAZORPAY_WEBHOOK_SECRET` is missing from `.env.example`**. |
| Publication Certificates (`/api/articles/[id]/certificate`, `/verify-certificate`) | **IMPLEMENTED** | `pdf-lib` + `fontkit` (NotoSans + Devanagari support) + `qrcode` verification URL. |
| Academic Exports (`/api/admin/articles/[id]/export`) | **IMPLEMENTED** | Generates Zenodo JSON, Crossref XML (`5.3.1`), and BibTeX (`src/lib/academic-export.ts`). |

---

## 3. Security & Production Blockers (Detailed Evidence)

### 3.1 Hardcoded Development Fallback Secrets
1. **Admin JWT Secret (`src/lib/auth.ts:15-21`):**
   ```ts
   function getJwtSecret(): Uint8Array {
     const secret =
       process.env.ADMIN_JWT_SECRET ||
       process.env.JWT_SECRET ||
       "bjmri-dev-admin-jwt-secret-change-in-production";
     return new TextEncoder().encode(secret);
   }
   ```
   If `ADMIN_JWT_SECRET` and `JWT_SECRET` are unset in production, anyone can forge `SUPER_ADMIN` JWTs using the public hardcoded string.
2. **Author User JWT Secret (`src/lib/user-auth.ts:12-18`):**
   Falls back to `process.env.CAPTCHA_SECRET || "bjmri-dev-user-jwt-secret-change-in-production"`. Reusing `CAPTCHA_SECRET` or a hardcoded string is unsafe.
3. **CAPTCHA Secret (`src/lib/captcha.ts:5-11`):**
   Falls back to `process.env.DATABASE_URL || "bjmri-dev-captcha-secret-change-in-prod"`. Using `DATABASE_URL` as an HMAC key is a security anti-pattern.

### 3.2 Local Filesystem Storage Persistence
1. **Private Uploads (`src/lib/storage.ts:158-165`):**
   `uploadPrivateFile()` falls back to writing to `path.join(process.cwd(), "uploads", "private", params.folder)` whenever `S3_BUCKET`, `S3_ACCESS_KEY_ID`, or `S3_SECRET_ACCESS_KEY` is empty.
2. **Published Article PDFs (`src/lib/storage.ts:168-183` & `src/app/api/admin/submissions/[id]/publish/route.ts:75-78`):**
   `uploadPublicPublishedPdf()` **always** writes to `path.join(process.cwd(), "public", "published-articles")` and has **no S3/R2 branch at all**.
3. **Article Download Route (`src/app/api/articles/[id]/download/route.ts:23-43`):**
   Only checks `startsWith("http")` or reads from local `public/`. Does not resolve `s3://` keys via R2/S3.

### 3.3 Silent Email Fallbacks
- **`src/lib/mailer.ts:146-148`:** When neither `RESEND_API_KEY` nor `SMTP_HOST` is configured, `sendSingleEmail()` logs `[Mailer Dev Fallback] To: ...` and resolves without error. Callers (`sendSubmissionEmails`, `sendStatusChangeEmail`, `sendPaymentReceiptEmail`) return `{ sent: true }`, masking broken email delivery in production.

### 3.4 Double-Blind Peer Review Identity Leaks
1. **Submissions List (`src/app/admin/submissions/page.tsx`):**
   - Lines `46-50`: Search query `q` searches `authors: { some: { fullName: { contains: query, mode: "insensitive" } } }` even when `user.role === "REVIEWER"`.
   - Lines `58-60, 131, 151-153`: Includes `authors` and renders `sub.authors[0]?.fullName` in the table for `REVIEWER`.
2. **Submission Detail Server Page (`src/app/admin/submissions/[id]/page.tsx`):**
   - Lines `22, 24, 29-32`: Fetches `authors` (with `fullName`, `designation`, `institution`, `email`, `mobile`), `reviews` (with `reviewer: { fullName, email }`), and all `reviewers`, passing them all into `SubmissionDetailClient`.
3. **Submission Detail Client (`src/components/admin/SubmissionDetailClient.tsx`):**
   - Lines `339-370`: Renders the **"Authors & Communication Address"** card (names, emails, phone numbers, institutions, full street address) unconditionally — **not** gated by `isEditor`.
   - Lines `406-422`: Renders all `submission.reviews` including other reviewers' `fullName`s to `REVIEWER`.

### 3.5 RBAC Gaps & Unexposed Prisma Models
- **Middleware & Sidebar (`src/middleware.ts:6-7, 100-121`, `src/components/admin/AdminSidebar.tsx:20-42`):**
  `REVIEWER` is blocked from `/admin/issues`, `/admin/cms`, `/api/admin/issues`, `/api/admin/cms`, `/api/admin/articles`, and `/api/admin/submissions/[id]/(assign|status|payment|publish)`. However, `EDITOR`, `EDITOR_IN_CHIEF`, and `SUPER_ADMIN` are treated identically (`EDITOR_ROLES`).
- **Unexposed Prisma Models:**
  - `ContactInquiry` (`prisma/schema.prisma:127`)
  - `EditorialApplication` (`prisma/schema.prisma:348`)
  - `SubjectArea` (`prisma/schema.prisma:116`)
  - `AuditLog` (`prisma/schema.prisma:248`)
  - `JournalSetting` (`prisma/schema.prisma:66`)
  - `User` (`prisma/schema.prisma:136`) — no user/reviewer management UI or API.
- **CSRF Origin Check (`src/middleware.ts:10-23`):** `isValidSameOrigin()` returns `true` when `origin` or `host` header is missing.
- **In-Memory Rate Limiter (`src/lib/rate-limit.ts:5-14`):** Uses process-local `Map`; does not share state across serverless functions or containers.

---

## 4. Target Stack Migration Gap

Target Stack: **Neon PostgreSQL + Prisma + Better Auth + Cloudflare R2 + Resend + Razorpay**

| Layer | Current Implementation | Target Stack | Migration Gap |
|---|---|---|---|
| **Database** | PostgreSQL + Prisma 6 (`prisma/schema.prisma`) | Neon PostgreSQL + Prisma | Compatible; ensure Neon pooled + direct connection strings (`DATABASE_URL` / `DIRECT_URL`) and Prisma 6/7 config cleanup. |
| **Authentication** | Custom `jose` HS256 JWTs (`admin_session` in `auth.ts`, `user_session` in `user-auth.ts`) + `bcryptjs` | **Better Auth** | Replace dual custom JWT systems with Better Auth (`better-auth` + Prisma adapter), unified session & RBAC, remove hardcoded JWT fallback secrets. |
| **Object Storage** | `@aws-sdk/client-s3` for private files with local `uploads/private/` fallback; local `public/published-articles/` for published PDFs | **Cloudflare R2** | Remove local disk fallbacks in production; update `uploadPublicPublishedPdf()` and `/api/articles/[id]/download` to store/serve published PDFs via R2. |
| **Transactional Email** | `fetch("https://api.resend.com/emails")` + Nodemailer SMTP + silent console fallback | **Resend** | Remove silent console fallback in production; standardize on Resend SDK/API with explicit failure reporting when `RESEND_API_KEY` is missing. |
| **Payments** | Razorpay (`razorpay-order`, `razorpay-verify`, `webhooks/razorpay`) + custom `gateway/create-session` & `submit-utr` | **Razorpay** | Add `RAZORPAY_WEBHOOK_SECRET` to `.env.example`, consolidate/clarify gateway vs manual UTR flow. |
| **Rate Limiting** | In-memory `Map` (`src/lib/rate-limit.ts`) | Distributed / Edge-safe | Replace with Redis/Upstash or DB-backed rate limiting for serverless deployments. |

---

## 5. Baseline Build & Typecheck Output (Read-Only)

### 5.1 `npx prisma validate`
- **Status:** **PASS** (exit code `0`)
```text
warn The configuration property `package.json#prisma` is deprecated and will be removed in Prisma 7. Please migrate to a Prisma config file (e.g., `prisma.config.ts`).
For more information, see: https://pris.ly/prisma-config

Environment variables loaded from .env
Prisma schema loaded from prisma\schema.prisma
The schema at prisma\schema.prisma is valid 🚀
```

### 5.2 `npx tsc --noEmit`
- **Status:** **PASS** (exit code `0`, no errors)

### 5.3 `npm run build`
- **Status:** **PASS** (exit code `0`)
```text
> academic-journal-platform@1.0.0 build
> next build

   ▲ Next.js 15.5.29
   - Environments: .env

   Creating an optimized production build ...
 ✓ Compiled successfully in 13.3s
   Linting and checking validity of types ...
   Collecting page data ...
   Generating static pages (0/24) ...
   Generating static pages (6/24) 
   Generating static pages (12/24) 
   Generating static pages (18/24) 
 ✓ Generating static pages (24/24)
   Finalizing page optimization ...
   Collecting build traces ...
```
- **Build Summary:** 56 routes compiled (`1` static `/robots.txt`, `55` dynamic `ƒ` routes, `40.6 kB` Middleware).
