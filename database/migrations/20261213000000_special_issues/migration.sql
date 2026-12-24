-- Special issues / conferences: descriptive metadata on Issue (banner uses coverImageUrl)
ALTER TABLE "Issue"
  ADD COLUMN "slug" TEXT,
  ADD COLUMN "title" TEXT,
  ADD COLUMN "organizer" TEXT,
  ADD COLUMN "eventDate" TIMESTAMP(3),
  ADD COLUMN "description" TEXT;

CREATE UNIQUE INDEX "Issue_slug_key" ON "Issue"("slug");

-- Imported special-issue papers have no registration ID in the source data.
ALTER TABLE "Article" ALTER COLUMN "registrationId" DROP NOT NULL;
