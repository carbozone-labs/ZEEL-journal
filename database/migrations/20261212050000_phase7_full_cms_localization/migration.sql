-- Phase 7: Complete Website CMS, Policies & Multilingual Localization

-- 1. Create new enums
CREATE TYPE "TemplateCategory" AS ENUM ('MANUSCRIPT_TEMPLATE', 'COPYRIGHT_FORM', 'UNDERTAKING_FORM', 'POLICY_DOC');
CREATE TYPE "BlogStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'SCHEDULED');

-- 2. Extend Announcement
ALTER TABLE "Announcement"
  ADD COLUMN IF NOT EXISTS "isArchived" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "startsAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "endsAt" TIMESTAMP(3);

-- 3. Extend DownloadTemplate
ALTER TABLE "DownloadTemplate"
  ADD COLUMN IF NOT EXISTS "versionLabel" TEXT NOT NULL DEFAULT 'v1.0',
  ADD COLUMN IF NOT EXISTS "effectiveDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS "category" "TemplateCategory" NOT NULL DEFAULT 'MANUSCRIPT_TEMPLATE',
  ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;

-- 4. Extend Faq
ALTER TABLE "Faq"
  ADD COLUMN IF NOT EXISTS "questionHi" TEXT,
  ADD COLUMN IF NOT EXISTS "answerHi" TEXT,
  ADD COLUMN IF NOT EXISTS "questionMr" TEXT,
  ADD COLUMN IF NOT EXISTS "answerMr" TEXT,
  ADD COLUMN IF NOT EXISTS "isVisible" BOOLEAN NOT NULL DEFAULT true;

-- 5. Extend BlogPost
ALTER TABLE "BlogPost"
  ADD COLUMN IF NOT EXISTS "authorName" TEXT,
  ADD COLUMN IF NOT EXISTS "seoTitle" TEXT,
  ADD COLUMN IF NOT EXISTS "seoDescription" TEXT,
  ADD COLUMN IF NOT EXISTS "status" "BlogStatus" NOT NULL DEFAULT 'PUBLISHED';

-- 6. Create CmsPageContent
CREATE TABLE IF NOT EXISTS "CmsPageContent" (
  "id" TEXT NOT NULL,
  "pageKey" TEXT NOT NULL,
  "titleEn" TEXT NOT NULL,
  "titleHi" TEXT,
  "titleMr" TEXT,
  "bodyEn" TEXT NOT NULL,
  "bodyHi" TEXT,
  "bodyMr" TEXT,
  "seoTitle" TEXT,
  "seoDescription" TEXT,
  "updatedById" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CmsPageContent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CmsPageContent_pageKey_key" ON "CmsPageContent"("pageKey");

ALTER TABLE "CmsPageContent"
  ADD CONSTRAINT "CmsPageContent_updatedById_fkey"
  FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 7. Create IndexingPartner
CREATE TABLE IF NOT EXISTS "IndexingPartner" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "logoUrl" TEXT,
  "profileUrl" TEXT,
  "badgeNote" TEXT,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "IndexingPartner_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "IndexingPartner_displayOrder_isActive_idx"
  ON "IndexingPartner"("displayOrder", "isActive");
