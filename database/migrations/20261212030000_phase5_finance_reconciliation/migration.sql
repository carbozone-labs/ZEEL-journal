-- Phase 5: Finance, Invoices & Razorpay Reconciliation

-- 1. Expand PaymentStatus enum
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'INITIATED';
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'AUTHORIZED';
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'FAILED';
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'REFUNDED';
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'PARTIALLY_REFUNDED';
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'DISPUTED';

-- 2. Create PaymentGateway enum
CREATE TYPE "PaymentGateway" AS ENUM ('RAZORPAY', 'MANUAL_UTR', 'BANK_TRANSFER');

-- 3. Extend SubmissionPayment table
ALTER TABLE "SubmissionPayment"
  ADD COLUMN IF NOT EXISTS "gateway" "PaymentGateway" NOT NULL DEFAULT 'MANUAL_UTR',
  ADD COLUMN IF NOT EXISTS "payerName" TEXT,
  ADD COLUMN IF NOT EXISTS "payerEmail" TEXT,
  ADD COLUMN IF NOT EXISTS "invoiceNumber" TEXT,
  ADD COLUMN IF NOT EXISTS "invoicePdfKey" TEXT,
  ADD COLUMN IF NOT EXISTS "refundAmount" DECIMAL(10,2),
  ADD COLUMN IF NOT EXISTS "refundRef" TEXT,
  ADD COLUMN IF NOT EXISTS "refundReason" TEXT,
  ADD COLUMN IF NOT EXISTS "refundedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "reconciledAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "reconciliationNotes" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "SubmissionPayment_razorpayOrderId_key"
  ON "SubmissionPayment"("razorpayOrderId");
CREATE UNIQUE INDEX IF NOT EXISTS "SubmissionPayment_razorpayPaymentId_key"
  ON "SubmissionPayment"("razorpayPaymentId");
CREATE UNIQUE INDEX IF NOT EXISTS "SubmissionPayment_invoiceNumber_key"
  ON "SubmissionPayment"("invoiceNumber");
CREATE INDEX IF NOT EXISTS "SubmissionPayment_paymentStatus_currency_idx"
  ON "SubmissionPayment"("paymentStatus", "currency");

-- 4. Create InvoiceSequence table
CREATE TABLE IF NOT EXISTS "InvoiceSequence" (
  "year" INTEGER NOT NULL,
  "lastNumber" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "InvoiceSequence_pkey" PRIMARY KEY ("year")
);

-- 5. Create PaymentWebhookEvent table
CREATE TABLE IF NOT EXISTS "PaymentWebhookEvent" (
  "id" TEXT NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'RAZORPAY',
  "eventId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "razorpayOrderId" TEXT,
  "razorpayPaymentId" TEXT,
  "payload" JSONB NOT NULL,
  "processed" BOOLEAN NOT NULL DEFAULT false,
  "processedAt" TIMESTAMP(3),
  "errorMessage" TEXT,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PaymentWebhookEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PaymentWebhookEvent_eventId_key"
  ON "PaymentWebhookEvent"("eventId");
CREATE INDEX IF NOT EXISTS "PaymentWebhookEvent_eventType_receivedAt_idx"
  ON "PaymentWebhookEvent"("eventType", "receivedAt");
