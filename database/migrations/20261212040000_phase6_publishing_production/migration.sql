-- Phase 6: Publishing Production, File Versioning & Corrections/Retractions

-- 1. Create new enums
CREATE TYPE "ArticleVersionLabel" AS ENUM ('ORIGINAL', 'CORRECTED_VERSION', 'RETRACTED_WATERMARKED');
CREATE TYPE "ArticleNoticeType" AS ENUM ('CORRECTION', 'EXPRESSION_OF_CONCERN', 'RETRACTION');
CREATE TYPE "CertificateType" AS ENUM ('AUTHOR', 'REVIEWER', 'EDITOR');
CREATE TYPE "CertificateStatus" AS ENUM ('ACTIVE', 'REVOKED');

-- 2. Extend Submission with galley proofing & production checklist
ALTER TABLE "Submission"
  ADD COLUMN IF NOT EXISTS "galleyProofUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "proofSentAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "authorProofApproved" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "authorProofNotes" TEXT,
  ADD COLUMN IF NOT EXISTS "productionChecklist" JSONB;

-- 3. Create ArticleVersion table
CREATE TABLE IF NOT EXISTS "ArticleVersion" (
  "id" TEXT NOT NULL,
  "articleId" TEXT NOT NULL,
  "versionNumber" INTEGER NOT NULL,
  "versionLabel" "ArticleVersionLabel" NOT NULL DEFAULT 'ORIGINAL',
  "pdfUrl" TEXT NOT NULL,
  "changeSummary" TEXT,
  "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ArticleVersion_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ArticleVersion_articleId_versionNumber_key"
  ON "ArticleVersion"("articleId", "versionNumber");
CREATE INDEX IF NOT EXISTS "ArticleVersion_articleId_publishedAt_idx"
  ON "ArticleVersion"("articleId", "publishedAt");

ALTER TABLE "ArticleVersion"
  ADD CONSTRAINT "ArticleVersion_articleId_fkey"
  FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 4. Create ArticleNotice table
CREATE TABLE IF NOT EXISTS "ArticleNotice" (
  "id" TEXT NOT NULL,
  "articleId" TEXT NOT NULL,
  "noticeType" "ArticleNoticeType" NOT NULL,
  "noticeTitle" TEXT NOT NULL,
  "noticeBody" TEXT NOT NULL,
  "effectiveDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "issuedById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ArticleNotice_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ArticleNotice_articleId_effectiveDate_idx"
  ON "ArticleNotice"("articleId", "effectiveDate");

ALTER TABLE "ArticleNotice"
  ADD CONSTRAINT "ArticleNotice_articleId_fkey"
  FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ArticleNotice"
  ADD CONSTRAINT "ArticleNotice_issuedById_fkey"
  FOREIGN KEY ("issuedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 5. Create CertificateSequence & CertificateRecord tables
CREATE TABLE IF NOT EXISTS "CertificateSequence" (
  "year" INTEGER NOT NULL,
  "lastNumber" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "CertificateSequence_pkey" PRIMARY KEY ("year")
);

CREATE TABLE IF NOT EXISTS "CertificateRecord" (
  "id" TEXT NOT NULL,
  "certificateNumber" TEXT NOT NULL,
  "certificateType" "CertificateType" NOT NULL,
  "recipientName" TEXT NOT NULL,
  "recipientRole" TEXT NOT NULL,
  "institution" TEXT NOT NULL,
  "articleId" TEXT,
  "userId" TEXT,
  "status" "CertificateStatus" NOT NULL DEFAULT 'ACTIVE',
  "revokedReason" TEXT,
  "revokedAt" TIMESTAMP(3),
  "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CertificateRecord_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CertificateRecord_certificateNumber_key"
  ON "CertificateRecord"("certificateNumber");
CREATE INDEX IF NOT EXISTS "CertificateRecord_certificateType_status_idx"
  ON "CertificateRecord"("certificateType", "status");
CREATE INDEX IF NOT EXISTS "CertificateRecord_articleId_idx"
  ON "CertificateRecord"("articleId");

ALTER TABLE "CertificateRecord"
  ADD CONSTRAINT "CertificateRecord_articleId_fkey"
  FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CertificateRecord"
  ADD CONSTRAINT "CertificateRecord_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
