# Zeel Journal Platform — Production Deployment & Operations Runbook

---

## 0. Two-service topology (read first)

The platform ships as **two independently built and deployed services from the same
repository**. They share `database/` (Prisma + Neon) and `src/backend/` (including
Supabase Storage in `integrations/storage.ts`) but nothing else at runtime.

| | Public website | Admin panel |
|---|---|---|
| `APP_MODE` | `public` | `admin` |
| Domain | `bjddjournal.org` | `admin.bjddjournal.org` |
| Local dev | `npm run dev:web` -> http://localhost:3000 | `npm run dev:admin` -> http://localhost:3001 |
| Build / start | `npm run build:web` / `start:web` | `npm run build:admin` / `start:admin` |
| Build dir | `.next-web` | `.next-admin` |
| Dockerfile | `Dockerfile.web` (port 3000) | `Dockerfile.admin` (port 3001) |
| Serves | public journal, author portal, `/api/*` for authors, Razorpay webhook, `public/` assets | `/admin/*`, `/api/admin/*`, `/api/reviewer/*`, `/api/auth/admin/*`, `/api/health`, `/api/notifications`, `/api/payments/*/invoice` |
| Everything else | hard `404` for `/admin`, `/api/admin`, `/api/reviewer`, `/api/auth/admin` | hard `404` |

Per-service settings: `APP_MODE` and `BETTER_AUTH_URL` (the service's own origin).
Everything else (DB, storage, secrets, `NEXT_PUBLIC_SITE_URL`, `ADMIN_APP_URL`) is identical.
Verify a deployment with `WEB_URL=... ADMIN_URL=... npm run verify:modes`.
See `docs/PUBLIC_ASSET_OWNERSHIP.md` for what lives in `public/`.

> Sections below that mention a single `app` container or webhook host apply to the
> **public** service unless they say otherwise.

## 1. Infrastructure Prerequisites

### A. Neon PostgreSQL
1. Create a Neon project (PostgreSQL 16+, UTF-8).
2. Copy both connection strings:
   - `DATABASE_URL`: **Pooled** connection string (`-pooler...sslmode=require`) for Next.js runtime queries.
   - `DIRECT_URL`: **Direct (non-pooled)** connection string (`sslmode=require`) for `prisma migrate deploy` and `pg_dump`.
3. Enable Neon Point-in-Time Restore (PITR) / branch snapshots before every production release.

### B. Cloudflare R2 Object Storage
Create two R2 buckets and generate an R2 API Token with **Object Read & Write** permissions:
1. **Private Bucket (`R2_PRIVATE_BUCKET`)**:
   - Public access **DISABLED**.
   - Stores original `.doc`/`.docx` manuscripts, blinded review copies, plagiarism/AI reports, galley proofs, and APC PDF invoices.
   - Served exclusively through authorized server routes via 15-minute pre-signed URLs.
2. **Public Bucket (`R2_PUBLIC_BUCKET`)**:
   - Connect a custom domain or R2.dev public domain and set `R2_PUBLIC_BASE_URL` (e.g., `https://cdn.bjddjournal.org`).
   - Stores published article PDFs, issue covers, indexing partner logos, and downloadable templates.
   - Configure bucket CORS policy to allow `GET` / `HEAD` from `https://bjddjournal.org`.

### C. Resend Transactional Email
1. Add and verify your sending domain (`bjddjournal.org`) in Resend (SPF, DKIM, and DMARC DNS records).
2. Set `RESEND_API_KEY` and `RESEND_FROM_EMAIL="Editorial Office <editor@bjddjournal.org>"`.
3. All sends are persisted to `EmailLog` with SHA-256 idempotency keys.

### D. Razorpay Payments & Webhooks
1. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`.
2. In Razorpay Dashboard → **Webhooks**, register:
   - URL: `https://bjddjournal.org/api/webhooks/razorpay`
   - Events: `payment.authorized`, `payment.captured`, `payment.failed`, `refund.processed`, `payment.dispute.created`.
   - Webhook handler verifies `x-razorpay-signature` (HMAC SHA-256) and deduplicates via `PaymentWebhookEvent.eventId`.

### E. Optional Academic Integrations
- **Crossref:** `CROSSREF_USERNAME`, `CROSSREF_PASSWORD` (defaults to Manual Export Mode when unset).
- **Zenodo:** `ZENODO_ACCESS_TOKEN` (defaults to Manual Export Mode when unset).
- **ORCID OAuth:** `ORCID_CLIENT_ID`, `ORCID_CLIENT_SECRET` (defaults to ISO 7064 checksum verification when unset).

---

## 2. Pre-Deployment Backup & Database Migration

Never run `prisma db push --force-reset` on production. Always back up first and apply versioned migrations:

```bash
# 1. Create and verify a custom-format backup with SHA-256 checksum
DIRECT_URL="postgresql://..." ./scripts/backup-db.sh

# 2. Apply reviewed versioned Prisma migrations
npx prisma migrate deploy

# 3. Regenerate Prisma Client
npx prisma generate
```

---

## 3. Build & Container Launch

```bash
# Validate schema, types, lint, and production bundle
npx prisma validate
npx tsc --noEmit
npm run lint
npm run build:web
npm run build:admin

# Per-service env files: .env.web (APP_MODE=public) and .env.admin (APP_MODE=admin)
# Build and start BOTH standalone containers (or deploy each Dockerfile separately)
docker compose -f docker-compose.prod.yml up -d --build
```

---

## 4. Post-Deploy Smoke Test Checklist
1. `GET /api/health` returns `200` with `status: "healthy"`, `database: "ok"`, `storage: "ok"`, `envReady: true`.
2. Public pages return `200`: `/`, `/about`, `/current-issue`, `/archives`, `/editorial-board`, `/authors`, `/submit-paper`, `/blogs`, `/faqs`, `/contact`, `/verify-certificate`.
3. Unauthenticated `/admin` and `/dashboard` redirect (`307`) to `/admin/login` and `/login`.
4. Unauthenticated `/api/admin/*`, `/api/notifications`, and `/api/payments/*/invoice` return `401`.
5. Language switcher (`EN | हिंदी | मराठी`) updates `bjdd_locale` cookie and renders localized CMS content cleanly.
6. Verify `/admin/settings` displays live provider health without exposing secret values.

---

## 5. Google Scholar & Search Console Inclusion Checklist
1. Submit `https://bjddjournal.org/sitemap.xml` in Google Search Console.
2. Verify `/robots.txt` allows crawling of `/article/*`, `/current-issue`, and `/archives` while disallowing `/admin/*` and `/api/*`.
3. Inspect a published `/article/[paperId]` page source to confirm:
   - Highwire Press `<meta name="citation_title">`, `<meta name="citation_author">`, `<meta name="citation_publication_date">`, `<meta name="citation_issn">`, `<meta name="citation_pdf_url">`.
   - Valid `Schema.org` `ScholarlyArticle` JSON-LD `<script type="application/ld+json">`.
4. Verify OAI-PMH 2.0 harvesting endpoint:
   - `GET /api/oai?verb=Identify`
   - `GET /api/oai?verb=ListRecords&metadataPrefix=oai_dc`

---

## 6. Rollback Procedure
1. **Application rollback:** Re-deploy the previous Docker image tag or Git commit (`docker compose -f docker-compose.prod.yml up -d`).
2. **Database rollback:** Restore the pre-deploy Neon branch snapshot or restore the verified `.dump` file to a recovery branch/database:
   ```bash
   sha256sum -c backups/bjdd_YYYYMMDD_HHMMSS.dump.sha256
   pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$TARGET_RESTORE_URL" backups/bjdd_YYYYMMDD_HHMMSS.dump
   ```
   Verify data integrity on the recovery branch before swapping `DATABASE_URL` / `DIRECT_URL`.
