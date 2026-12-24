import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { requirePermission } from "@backend/auth/rbac";
import { getJournalConfig } from "@backend/data/journal-data";
import {
  buildBibtex,
  buildCrossrefXml,
  buildJatsXml,
  buildRis,
  buildZenodoJson,
  depositToCrossref,
  depositToZenodo,
  validateExportableArticle,
  type ExportFormat,
} from "@backend/integrations/academic-export";

const VALID_FORMATS = new Set<ExportFormat>([
  "crossref",
  "zenodo",
  "jats",
  "bibtex",
  "ris",
]);

const depositSchema = z.object({
  provider: z.enum(["CROSSREF", "ZENODO"]),
});

async function loadExportableArticle(id: string) {
  const [config, article] = await Promise.all([
    getJournalConfig(),
    prisma.article.findFirst({
      where: {
        OR: [{ id }, { submissionId: id }, { paperId: decodeURIComponent(id) }],
      },
      include: {
        issue: { include: { volume: true } },
        authors: { orderBy: { authorOrder: "asc" } },
      },
    }),
  ]);

  if (!article) return null;

  return {
    article,
    exportable: {
      paperId: article.paperId,
      registrationId: article.registrationId,
      title: article.title,
      abstract: article.abstract,
      keywords: article.keywords,
      doi: article.doi,
      pageRange: article.pageRange,
      publishedAt: article.publishedAt,
      volumeNumber: article.issue.volume.volumeNumber,
      issueNumber: article.issue.issueNumber,
      publicationYear: article.issue.volume.publicationYear,
      journalTitle: config.journalTitle,
      issnOnline: config.issnOnline,
      fundingStatement: article.fundingStatement,
      ethicsApproval: article.ethicsApproval,
      conflictOfInterest: article.conflictOfInterest,
      dataAvailability: article.dataAvailability,
      aiUseDisclosure: article.aiUseDisclosure,
      authors: article.authors.map((a) => ({
        fullName: a.fullName,
        institution: a.institution,
      })),
    },
  };
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("PUBLICATIONS_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const rawFormat = (searchParams.get("format") || "zenodo").toLowerCase();
  const format: ExportFormat = VALID_FORMATS.has(rawFormat as ExportFormat)
    ? (rawFormat as ExportFormat)
    : "zenodo";

  const loaded = await loadExportableArticle(id);
  if (!loaded) {
    return NextResponse.json(
      { error: "Published article not found." },
      { status: 404 }
    );
  }

  const validation = validateExportableArticle(loaded.exportable, format);
  if (!validation.valid) {
    return NextResponse.json(
      {
        success: false,
        message: "Article metadata validation failed for export.",
        errors: validation.errors,
      },
      { status: 422 }
    );
  }

  const provider =
    format === "crossref"
      ? "CROSSREF"
      : format === "zenodo"
      ? "ZENODO"
      : "MANUAL";

  await prisma.doiDepositLog.create({
    data: {
      articleId: loaded.article.id,
      provider,
      doi: loaded.article.doi || `PENDING:${loaded.article.paperId}`,
      depositStatus: "EXPORTED_READY",
      depositedById: auth.user.sub,
      responsePayload: { format, exportedAt: new Date().toISOString() },
    },
  });

  if (format === "crossref") {
    return new NextResponse(buildCrossrefXml(loaded.exportable), {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Content-Disposition": `attachment; filename="${loaded.article.paperId}-crossref.xml"`,
      },
    });
  }

  if (format === "jats") {
    return new NextResponse(buildJatsXml(loaded.exportable), {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Content-Disposition": `attachment; filename="${loaded.article.paperId}-jats.xml"`,
      },
    });
  }

  if (format === "bibtex") {
    return new NextResponse(buildBibtex(loaded.exportable), {
      status: 200,
      headers: {
        "Content-Type": "application/x-bibtex; charset=utf-8",
        "Content-Disposition": `attachment; filename="${loaded.article.paperId}.bib"`,
      },
    });
  }

  if (format === "ris") {
    return new NextResponse(buildRis(loaded.exportable), {
      status: 200,
      headers: {
        "Content-Type": "application/x-research-info-systems; charset=utf-8",
        "Content-Disposition": `attachment; filename="${loaded.article.paperId}.ris"`,
      },
    });
  }

  return new NextResponse(buildZenodoJson(loaded.exportable), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${loaded.article.paperId}-zenodo.json"`,
    },
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("PUBLICATIONS_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const parsed = depositSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Specify provider: CROSSREF or ZENODO." },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  const loaded = await loadExportableArticle(id);
  if (!loaded) {
    return NextResponse.json(
      { success: false, message: "Published article not found." },
      { status: 404 }
    );
  }

  const validation = validateExportableArticle(
    loaded.exportable,
    parsed.data.provider === "CROSSREF" ? "crossref" : "zenodo"
  );
  if (!validation.valid) {
    return NextResponse.json(
      {
        success: false,
        message: "Metadata validation failed.",
        errors: validation.errors,
      },
      { status: 422 }
    );
  }

  const result =
    parsed.data.provider === "CROSSREF"
      ? await depositToCrossref(loaded.exportable)
      : await depositToZenodo(loaded.exportable);

  const log = await prisma.doiDepositLog.create({
    data: {
      articleId: loaded.article.id,
      provider: parsed.data.provider,
      doi: loaded.article.doi || `PENDING:${loaded.article.paperId}`,
      depositStatus: result.depositStatus,
      externalRecordId: result.externalRecordId ?? null,
      responsePayload:
        result.responsePayload === undefined
          ? { mode: result.mode, message: result.message }
          : (result.responsePayload as object),
      depositedById: auth.user.sub,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: auth.user.sub,
      entityType: "ARTICLE",
      entityId: loaded.article.id,
      action: `DOI_DEPOSIT_${parsed.data.provider}`,
      details: {
        paperId: loaded.article.paperId,
        mode: result.mode,
        depositStatus: result.depositStatus,
        depositLogId: log.id,
      },
    },
  });

  return NextResponse.json({
    success: result.depositStatus !== "FAILED",
    depositLogId: log.id,
    ...result,
  });
}
