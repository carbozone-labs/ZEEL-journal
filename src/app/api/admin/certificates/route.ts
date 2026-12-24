import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { requirePermission } from "@backend/auth/rbac";
import { getJournalConfig } from "@backend/data/journal-data";
import {
  formatSequentialCertificateNumber,
  generatePublicationCertificatePdf,
} from "@backend/services/certificate";

const issueCertSchema = z.object({
  certificateType: z.enum(["AUTHOR", "REVIEWER", "EDITOR"]),
  recipientName: z.string().trim().min(2).max(120),
  recipientRole: z.string().trim().min(2).max(120),
  institution: z.string().trim().min(2).max(200),
  articleId: z.string().uuid().optional().or(z.literal("")),
  userId: z.string().uuid().optional().or(z.literal("")),
});

const patchCertSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("REVOKE"),
    certificateId: z.string().uuid(),
    revokedReason: z.string().trim().min(5).max(1000),
  }),
  z.object({
    action: z.literal("REISSUE"),
    certificateId: z.string().uuid(),
  }),
]);

export async function GET(request: Request) {
  const auth = await requirePermission("CERTIFICATES_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const downloadId = searchParams.get("downloadId");

  if (downloadId) {
    const cert = await prisma.certificateRecord.findUnique({
      where: { id: downloadId },
      include: {
        article: { include: { issue: { include: { volume: true } } } },
      },
    });
    if (!cert) {
      return NextResponse.json(
        { success: false, message: "Certificate not found." },
        { status: 404 }
      );
    }
    const config = await getJournalConfig();
    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;

    const pdfBytes = await generatePublicationCertificatePdf({
      certificateId: cert.certificateNumber,
      certificateType: cert.certificateType,
      journalTitle: config.journalTitle,
      issnOnline: config.issnOnline,
      issnPrint: config.issnPrint,
      authorName: cert.recipientName,
      authorDesignation: cert.recipientRole,
      authorInstitution: cert.institution,
      articleTitle:
        cert.article?.title ||
        `${cert.certificateType} Recognition — ${config.journalShortTitle}`,
      volumeNumber: cert.article?.issue.volume.volumeNumber ?? 2,
      issueNumber: cert.article?.issue.issueNumber ?? 6,
      periodLabel: cert.article?.issue.periodLabel ?? config.currentIssueLabel,
      paperId: cert.article?.paperId ?? cert.certificateNumber,
      registrationId: cert.article?.registrationId ?? "OFFICIAL",
      doi: cert.article?.doi ?? null,
      publishedAt: cert.issuedAt,
      verificationUrl: `${siteUrl}/verify-certificate?code=${encodeURIComponent(cert.certificateNumber)}`,
    });

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${cert.certificateNumber}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const q = searchParams.get("q")?.trim();
  const records = await prisma.certificateRecord.findMany({
    where: q
      ? {
          OR: [
            { certificateNumber: { contains: q, mode: "insensitive" } },
            { recipientName: { contains: q, mode: "insensitive" } },
            { institution: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { issuedAt: "desc" },
    take: 100,
    include: { article: { select: { paperId: true } } },
  });

  return NextResponse.json({ success: true, records });
}

export async function POST(request: Request) {
  const auth = await requirePermission("CERTIFICATES_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json();
  const parsed = issueCertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Invalid certificate issuance payload." },
      { status: 400 }
    );
  }

  const year = new Date().getUTCFullYear();
  const record = await prisma.$transaction(async (tx) => {
    const seq = await tx.certificateSequence.upsert({
      where: { year },
      update: { lastNumber: { increment: 1 } },
      create: { year, lastNumber: 1 },
    });

    const created = await tx.certificateRecord.create({
      data: {
        certificateNumber: formatSequentialCertificateNumber(
          year,
          seq.lastNumber
        ),
        certificateType: parsed.data.certificateType,
        recipientName: parsed.data.recipientName,
        recipientRole: parsed.data.recipientRole,
        institution: parsed.data.institution,
        articleId: parsed.data.articleId || null,
        userId: parsed.data.userId || null,
        status: "ACTIVE",
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: auth.user.sub,
        entityType: "ARTICLE",
        entityId: created.id,
        action: "ISSUE_CERTIFICATE",
        details: {
          certificateNumber: created.certificateNumber,
          certificateType: created.certificateType,
          recipientName: created.recipientName,
        },
      },
    });

    return created;
  });

  return NextResponse.json({ success: true, record }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requirePermission("CERTIFICATES_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json();
  const parsed = patchCertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        message: parsed.error.issues[0]?.message || "Invalid certificate action.",
      },
      { status: 400 }
    );
  }

  if (parsed.data.action === "REVOKE") {
    const revokeData = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.certificateRecord.update({
        where: { id: revokeData.certificateId },
        data: {
          status: "REVOKED",
          revokedReason: revokeData.revokedReason,
          revokedAt: new Date(),
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: auth.user.sub,
          entityType: "ARTICLE",
          entityId: rec.id,
          action: "REVOKE_CERTIFICATE",
          details: {
            certificateNumber: rec.certificateNumber,
            revokedReason: revokeData.revokedReason,
          },
        },
      });
      return rec;
    });
    return NextResponse.json({ success: true, record: updated });
  }

  // REISSUE
  const reissueData = parsed.data;
  const old = await prisma.certificateRecord.findUnique({
    where: { id: reissueData.certificateId },
  });
  if (!old) {
    return NextResponse.json(
      { success: false, message: "Certificate not found." },
      { status: 404 }
    );
  }

  const year = new Date().getUTCFullYear();
  const reissued = await prisma.$transaction(async (tx) => {
    const seq = await tx.certificateSequence.upsert({
      where: { year },
      update: { lastNumber: { increment: 1 } },
      create: { year, lastNumber: 1 },
    });

    const created = await tx.certificateRecord.create({
      data: {
        certificateNumber: formatSequentialCertificateNumber(
          year,
          seq.lastNumber
        ),
        certificateType: old.certificateType,
        recipientName: old.recipientName,
        recipientRole: old.recipientRole,
        institution: old.institution,
        articleId: old.articleId,
        userId: old.userId,
        status: "ACTIVE",
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: auth.user.sub,
        entityType: "ARTICLE",
        entityId: created.id,
        action: "REISSUE_CERTIFICATE",
        details: {
          previousCertificateNumber: old.certificateNumber,
          newCertificateNumber: created.certificateNumber,
        },
      },
    });

    return created;
  });

  return NextResponse.json({ success: true, record: reissued });
}
