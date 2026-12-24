-- CreateEnum
CREATE TYPE "NotificationRecipientType" AS ENUM ('AUTHOR', 'STAFF');

-- CreateEnum
CREATE TYPE "DoiProvider" AS ENUM ('CROSSREF', 'ZENODO', 'MANUAL');

-- CreateEnum
CREATE TYPE "DoiDepositStatus" AS ENUM ('EXPORTED_READY', 'SUBMITTED', 'REGISTERED', 'FAILED');

-- AlterTable
ALTER TABLE "User" ADD COLUMN "orcidId" TEXT,
ADD COLUMN "orcidVerifiedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "AuthorUser" ADD COLUMN "orcidId" TEXT,
ADD COLUMN "orcidVerifiedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Submission" ADD COLUMN "fundingStatement" TEXT,
ADD COLUMN "ethicsApproval" TEXT,
ADD COLUMN "conflictOfInterest" TEXT,
ADD COLUMN "dataAvailability" TEXT,
ADD COLUMN "aiUseDisclosure" TEXT;

-- AlterTable
ALTER TABLE "Article" ADD COLUMN "fundingStatement" TEXT,
ADD COLUMN "ethicsApproval" TEXT,
ADD COLUMN "conflictOfInterest" TEXT,
ADD COLUMN "dataAvailability" TEXT,
ADD COLUMN "aiUseDisclosure" TEXT;

-- CreateTable
CREATE TABLE "InAppNotification" (
    "id" TEXT NOT NULL,
    "recipientType" "NotificationRecipientType" NOT NULL,
    "authorUserId" TEXT,
    "staffUserId" TEXT,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "linkUrl" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "emailLogId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InAppNotification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DoiDepositLog" (
    "id" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "provider" "DoiProvider" NOT NULL,
    "doi" TEXT NOT NULL,
    "depositStatus" "DoiDepositStatus" NOT NULL DEFAULT 'EXPORTED_READY',
    "externalRecordId" TEXT,
    "responsePayload" JSONB,
    "depositedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DoiDepositLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InAppNotification_recipientType_authorUserId_isRead_createdAt_idx" ON "InAppNotification"("recipientType", "authorUserId", "isRead", "createdAt");

-- CreateIndex
CREATE INDEX "InAppNotification_recipientType_staffUserId_isRead_createdAt_idx" ON "InAppNotification"("recipientType", "staffUserId", "isRead", "createdAt");

-- CreateIndex
CREATE INDEX "DoiDepositLog_articleId_provider_createdAt_idx" ON "DoiDepositLog"("articleId", "provider", "createdAt");

-- CreateIndex
CREATE INDEX "DoiDepositLog_depositStatus_idx" ON "DoiDepositLog"("depositStatus");

-- AddForeignKey
ALTER TABLE "InAppNotification" ADD CONSTRAINT "InAppNotification_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "AuthorUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InAppNotification" ADD CONSTRAINT "InAppNotification_staffUserId_fkey" FOREIGN KEY ("staffUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InAppNotification" ADD CONSTRAINT "InAppNotification_emailLogId_fkey" FOREIGN KEY ("emailLogId") REFERENCES "EmailLog"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoiDepositLog" ADD CONSTRAINT "DoiDepositLog_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DoiDepositLog" ADD CONSTRAINT "DoiDepositLog_depositedById_fkey" FOREIGN KEY ("depositedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
