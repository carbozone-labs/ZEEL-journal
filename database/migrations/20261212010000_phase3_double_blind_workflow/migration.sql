-- Phase 3: Double-Blind Peer Review & Multi-Round Editorial Workflow

-- 1. Expand SubmissionStatus enum
ALTER TYPE "SubmissionStatus" ADD VALUE IF NOT EXISTS 'SCREENING';
ALTER TYPE "SubmissionStatus" ADD VALUE IF NOT EXISTS 'REVISION_SUBMITTED';

-- 2. Create new enums
CREATE TYPE "FileCategory" AS ENUM (
  'ORIGINAL_MANUSCRIPT',
  'BLINDED_REVIEW_COPY',
  'PLAGIARISM_REPORT',
  'AI_REPORT',
  'REVISED_MANUSCRIPT',
  'RESPONSE_TO_REVIEWERS',
  'GALLEY_PROOF',
  'FINAL_PDF'
);

CREATE TYPE "ReviewInvitationStatus" AS ENUM (
  'INVITED',
  'ACCEPTED',
  'DECLINED',
  'EXPIRED',
  'COMPLETED'
);

CREATE TYPE "EditorialDecisionType" AS ENUM (
  'MOVE_TO_REVIEW',
  'MINOR_REVISION',
  'MAJOR_REVISION',
  'ACCEPT',
  'REJECT'
);

CREATE TYPE "EditorialNoteVisibility" AS ENUM (
  'INTERNAL_ONLY',
  'AUTHOR_VISIBLE'
);

-- 3. Extend User table with reviewer profile fields
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "expertiseKeywords" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "institution" TEXT,
  ADD COLUMN IF NOT EXISTS "orcidUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "isAvailable" BOOLEAN NOT NULL DEFAULT true;

-- 4. Extend Submission table with round & handling editor
ALTER TABLE "Submission"
  ADD COLUMN IF NOT EXISTS "handlingEditorId" TEXT,
  ADD COLUMN IF NOT EXISTS "currentRound" INTEGER NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS "Submission_handlingEditorId_idx" ON "Submission"("handlingEditorId");

ALTER TABLE "Submission"
  ADD CONSTRAINT "Submission_handlingEditorId_fkey"
  FOREIGN KEY ("handlingEditorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 5. Extend ReviewAssignment for multi-round & invitation lifecycle
ALTER TABLE "ReviewAssignment"
  ADD COLUMN IF NOT EXISTS "roundNumber" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "invitationStatus" "ReviewInvitationStatus" NOT NULL DEFAULT 'INVITED',
  ADD COLUMN IF NOT EXISTS "conflictDeclared" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "conflictNotes" TEXT,
  ADD COLUMN IF NOT EXISTS "dueDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS "invitedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS "respondedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "scores" JSONB,
  ADD COLUMN IF NOT EXISTS "commentsForAuthor" TEXT,
  ADD COLUMN IF NOT EXISTS "confidentialCommentsForEditor" TEXT;

DROP INDEX IF EXISTS "ReviewAssignment_submissionId_reviewerId_key";
CREATE UNIQUE INDEX "ReviewAssignment_submissionId_reviewerId_roundNumber_key"
  ON "ReviewAssignment"("submissionId", "reviewerId", "roundNumber");
CREATE INDEX IF NOT EXISTS "ReviewAssignment_reviewerId_invitationStatus_idx"
  ON "ReviewAssignment"("reviewerId", "invitationStatus");

-- 6. Create SubmissionFile table
CREATE TABLE IF NOT EXISTS "SubmissionFile" (
  "id" TEXT NOT NULL,
  "submissionId" TEXT NOT NULL,
  "roundNumber" INTEGER NOT NULL DEFAULT 1,
  "fileCategory" "FileCategory" NOT NULL,
  "storageKey" TEXT NOT NULL,
  "safeDownloadName" TEXT NOT NULL,
  "uploadedByRole" TEXT NOT NULL,
  "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SubmissionFile_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SubmissionFile_submissionId_roundNumber_fileCategory_idx"
  ON "SubmissionFile"("submissionId", "roundNumber", "fileCategory");

ALTER TABLE "SubmissionFile"
  ADD CONSTRAINT "SubmissionFile_submissionId_fkey"
  FOREIGN KEY ("submissionId") REFERENCES "Submission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 7. Create EditorialDecision table
CREATE TABLE IF NOT EXISTS "EditorialDecision" (
  "id" TEXT NOT NULL,
  "submissionId" TEXT NOT NULL,
  "roundNumber" INTEGER NOT NULL,
  "decision" "EditorialDecisionType" NOT NULL,
  "decisionLetter" TEXT NOT NULL,
  "revisionDueDate" TIMESTAMP(3),
  "decidedById" TEXT NOT NULL,
  "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EditorialDecision_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "EditorialDecision_submissionId_roundNumber_idx"
  ON "EditorialDecision"("submissionId", "roundNumber");

ALTER TABLE "EditorialDecision"
  ADD CONSTRAINT "EditorialDecision_submissionId_fkey"
  FOREIGN KEY ("submissionId") REFERENCES "Submission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "EditorialDecision"
  ADD CONSTRAINT "EditorialDecision_decidedById_fkey"
  FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 8. Create EditorialNote table
CREATE TABLE IF NOT EXISTS "EditorialNote" (
  "id" TEXT NOT NULL,
  "submissionId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "visibility" "EditorialNoteVisibility" NOT NULL DEFAULT 'INTERNAL_ONLY',
  "message" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EditorialNote_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "EditorialNote_submissionId_createdAt_idx"
  ON "EditorialNote"("submissionId", "createdAt");

ALTER TABLE "EditorialNote"
  ADD CONSTRAINT "EditorialNote_submissionId_fkey"
  FOREIGN KEY ("submissionId") REFERENCES "Submission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "EditorialNote"
  ADD CONSTRAINT "EditorialNote_authorId_fkey"
  FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
