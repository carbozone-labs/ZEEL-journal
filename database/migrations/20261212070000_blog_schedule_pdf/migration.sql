-- Blog scheduling (date + time) and optional PDF attachment
ALTER TABLE "BlogPost" ADD COLUMN IF NOT EXISTS "scheduledAt" TIMESTAMP(3);
ALTER TABLE "BlogPost" ADD COLUMN IF NOT EXISTS "pdfUrl" TEXT;
ALTER TABLE "BlogPost" ADD COLUMN IF NOT EXISTS "pdfName" TEXT;

CREATE INDEX IF NOT EXISTS "BlogPost_status_scheduledAt_idx"
  ON "BlogPost"("status", "scheduledAt");
