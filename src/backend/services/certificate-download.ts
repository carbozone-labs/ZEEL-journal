/**
 * Shared handler for publication-certificate PDFs.
 * Mounted by the public site (/api/articles/[id]/certificate) and by the admin
 * service (/api/admin/articles/[id]/certificate) so neither service has to
 * expose the other's URL space.
 */
import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { getJournalConfig } from "@backend/data/journal-data";
import { checkRateLimit, getClientIp } from "@backend/utils/rate-limit";
import {
  formatSequentialCertificateNumber,
  generatePublicationCertificatePdf,
} from "@backend/services/certificate";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ip = getClientIp(request);
  const rate = checkRateLimit({
    key: `certificate:${ip}`,
    maxRequests: 30,
    windowMs: 60 * 1000,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many certificate requests. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const authorOrder = Number(searchParams.get("authorOrder") || "1");

    const [config, article] = await Promise.all([
      getJournalConfig(),
      prisma.article.findFirst({
        where: {
          OR: [{ id }, { paperId: decodeURIComponent(id) }, { submissionId: id }],
        },
        include: {
          issue: { include: { volume: true } },
          authors: { orderBy: { authorOrder: "asc" } },
        },
      }),
    ]);

    if (!article) {
      return NextResponse.json(
        { error: "Published article not found." },
        { status: 404 }
      );
    }

    const author =
      article.authors.find((a) => a.authorOrder === authorOrder) ??
      article.authors[0];

    if (!author) {
      return NextResponse.json(
        { error: "Article author record not found." },
        { status: 404 }
      );
    }

    let certRecord = await prisma.certificateRecord.findFirst({
      where: {
        articleId: article.id,
        certificateType: "AUTHOR",
        recipientName: author.fullName,
      },
      orderBy: { issuedAt: "desc" },
    });

    if (certRecord?.status === "REVOKED") {
      return NextResponse.json(
        {
          error: "This certificate has been revoked.",
          revokedReason: certRecord.revokedReason,
        },
        { status: 403 }
      );
    }

    if (!certRecord) {
      const year = new Date().getUTCFullYear();
      certRecord = await prisma.$transaction(async (tx) => {
        const seq = await tx.certificateSequence.upsert({
          where: { year },
          update: { lastNumber: { increment: 1 } },
          create: { year, lastNumber: 1 },
        });
        return tx.certificateRecord.create({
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
      });
    }

    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
    const certificateId = certRecord.certificateNumber;

    const pdfBytes = await generatePublicationCertificatePdf({
      certificateId,
      certificateType: "AUTHOR",
      journalTitle: config.journalTitle,
      issnOnline: config.issnOnline,
      issnPrint: config.issnPrint,
      authorName: author.fullName,
      authorDesignation: author.designation,
      authorInstitution: author.institution,
      articleTitle: article.title,
      volumeNumber: article.issue.volume.volumeNumber,
      issueNumber: article.issue.issueNumber,
      periodLabel: article.issue.periodLabel,
      paperId: article.paperId,
      registrationId: article.registrationId,
      doi: article.doi,
      publishedAt: article.publishedAt,
      verificationUrl: `${siteUrl}/verify-certificate?code=${encodeURIComponent(certificateId)}`,
    });

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${certificateId}-Author-${author.authorOrder}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/articles/[id]/certificate error:", error);
    return NextResponse.json(
      { error: "Failed to generate publication certificate." },
      { status: 500 }
    );
  }
}
