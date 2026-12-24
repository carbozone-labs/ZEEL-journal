-- Phase 4: Full Admin Control Panel & Granular RBAC Expansion

-- 1. Expand UserRole and AuditEntityType enums
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'FINANCE';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'PUBLICATION';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'CONTENT';

ALTER TYPE "AuditEntityType" ADD VALUE IF NOT EXISTS 'USER';
ALTER TYPE "AuditEntityType" ADD VALUE IF NOT EXISTS 'FINANCE';
ALTER TYPE "AuditEntityType" ADD VALUE IF NOT EXISTS 'INQUIRY';
ALTER TYPE "AuditEntityType" ADD VALUE IF NOT EXISTS 'SETTINGS';

-- 2. Create InquiryStatus and ApplicationStatus enums
CREATE TYPE "InquiryStatus" AS ENUM ('NEW', 'IN_PROGRESS', 'RESOLVED', 'ARCHIVED');
CREATE TYPE "ApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- 3. Extend User table
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "lastLoginAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "deactivatedReason" TEXT;

-- 4. Extend SubjectArea and EditorialBoardMember
ALTER TABLE "SubjectArea"
  ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "EditorialBoardMember"
  ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;

-- 5. Extend ContactInquiry
ALTER TABLE "ContactInquiry"
  ADD COLUMN IF NOT EXISTS "status" "InquiryStatus" NOT NULL DEFAULT 'NEW',
  ADD COLUMN IF NOT EXISTS "assignedToId" TEXT,
  ADD COLUMN IF NOT EXISTS "adminReply" TEXT,
  ADD COLUMN IF NOT EXISTS "repliedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "ContactInquiry_status_createdAt_idx"
  ON "ContactInquiry"("status", "createdAt");

ALTER TABLE "ContactInquiry"
  ADD CONSTRAINT "ContactInquiry_assignedToId_fkey"
  FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 6. Extend EditorialApplication
ALTER TABLE "EditorialApplication"
  ADD COLUMN IF NOT EXISTS "status" "ApplicationStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS "assignedBoardRole" TEXT,
  ADD COLUMN IF NOT EXISTS "reviewedById" TEXT,
  ADD COLUMN IF NOT EXISTS "reviewNotes" TEXT,
  ADD COLUMN IF NOT EXISTS "reviewedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "EditorialApplication_status_createdAt_idx"
  ON "EditorialApplication"("status", "createdAt");

ALTER TABLE "EditorialApplication"
  ADD CONSTRAINT "EditorialApplication_reviewedById_fkey"
  FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
