/**
 * One-time backfill: issue a Certificate of Publication to every author of
 * every ALREADY-published article that has no certificate record yet.
 * Safe to re-run (authors who already have a certificate are skipped).
 *
 * Usage:  npm run db:certs
 */
import { PrismaClient } from "@prisma/client";
import { formatSequentialCertificateNumber } from "../src/backend/services/certificate";

const prisma = new PrismaClient();

async function main() {
  const articles = await prisma.article.findMany({
    include: { authors: { orderBy: { authorOrder: "asc" } } },
    orderBy: { publishedAt: "asc" },
  });

  let issued = 0;
  for (const article of articles) {
    for (const author of article.authors) {
      const existing = await prisma.certificateRecord.findFirst({
        where: {
          articleId: article.id,
          certificateType: "AUTHOR",
          recipientName: author.fullName,
        },
      });
      if (existing) continue;

      const year = new Date().getUTCFullYear();
      await prisma.$transaction(async (tx) => {
        const seq = await tx.certificateSequence.upsert({
          where: { year },
          update: { lastNumber: { increment: 1 } },
          create: { year, lastNumber: 1 },
        });
        const rec = await tx.certificateRecord.create({
          data: {
            certificateNumber: formatSequentialCertificateNumber(
              year,
              seq.lastNumber
            ),
            certificateType: "AUTHOR",
            recipientName: author.fullName,
            recipientRole: author.designation,
            institution: author.institution,
            articleId: article.id,
            status: "ACTIVE",
          },
        });
        console.log(
          `Issued ${rec.certificateNumber} -> ${author.fullName} (${article.paperId})`
        );
      });
      issued++;
    }
  }
  console.log(`Done. Certificates issued: ${issued}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error("Backfill error:", e);
    await prisma.$disconnect();
    process.exit(1);
  });
