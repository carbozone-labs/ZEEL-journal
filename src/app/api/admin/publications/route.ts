import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { requirePermission } from "@backend/auth/rbac";
import { uploadPublicPublishedPdf } from "@backend/integrations/storage";

const updateMetadataSchema = z.object({
  articleId: z.string().uuid(),
  title: z.string().trim().min(5).max(350).optional(),
  abstract: z.string().trim().min(20).max(8000).optional(),
  pageRange: z.string().trim().max(30).optional().or(z.literal("")),
  doi: z.string().trim().max(120).optional().or(z.literal("")),
  keywords: z.string().trim().optional(),
});

const issueNoticeSchema = z.object({
  action: z.literal("ISSUE_NOTICE"),
  articleId: z.string().uuid(),
  noticeType: z.enum(["CORRECTION", "EXPRESSION_OF_CONCERN", "RETRACTION"]),
  noticeTitle: z.string().trim().min(5).max(200),
  noticeBody: z.string().trim().min(15).max(5000),
});

export async function GET(request: Request) {
  const auth = await requirePermission("PUBLICATIONS_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();

  const articles = await prisma.article.findMany({
    where: q
      ? {
          OR: [
            { paperId: { contains: q, mode: "insensitive" } },
            { title: { contains: q, mode: "insensitive" } },
            { doi: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { publishedAt: "desc" },
    take: 100,
    include: {
      issue: { include: { volume: true } },
      versions: { orderBy: { versionNumber: "desc" } },
      notices: { orderBy: { effectiveDate: "desc" } },
    },
  });

  return NextResponse.json({ success: true, articles });
}

export async function PATCH(request: Request) {
  const auth = await requirePermission("PUBLICATIONS_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json();
  const parsed = updateMetadataSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Invalid metadata update payload." },
      { status: 400 }
    );
  }

  const { articleId, keywords, ...rest } = parsed.data;
  const updated = await prisma.$transaction(async (tx) => {
    const rec = await tx.article.update({
      where: { id: articleId },
      data: {
        ...rest,
        ...(keywords !== undefined
          ? {
              keywords: keywords
                .split(",")
                .map((k) => k.trim())
                .filter(Boolean),
            }
          : {}),
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: auth.user.sub,
        entityType: "ARTICLE",
        entityId: articleId,
        action: "UPDATE_ARTICLE_METADATA",
        details: parsed.data,
      },
    });
    return rec;
  });

  revalidatePath(`/article/${encodeURIComponent(updated.paperId)}`);
  revalidatePath("/sitemap.xml");
  return NextResponse.json({ success: true, article: updated });
}

export async function POST(request: Request) {
  const auth = await requirePermission("PUBLICATIONS_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const articleId = String(formData.get("articleId") || "");
    const versionLabel = String(
      formData.get("versionLabel") || "CORRECTED_VERSION"
    ) as "ORIGINAL" | "CORRECTED_VERSION" | "RETRACTED_WATERMARKED";
    const changeSummary = String(formData.get("changeSummary") || "");
    const pdfFile = formData.get("pdfFile");

    if (!articleId || !(pdfFile instanceof File)) {
      return NextResponse.json(
        { success: false, message: "articleId and pdfFile are required." },
        { status: 400 }
      );
    }

    const article = await prisma.article.findUnique({
      where: { id: articleId },
      include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
    });
    if (!article) {
      return NextResponse.json(
        { success: false, message: "Article not found." },
        { status: 404 }
      );
    }

    const nextVersion = (article.versions[0]?.versionNumber ?? 1) + 1;
    const pdfUrl = await uploadPublicPublishedPdf(
      pdfFile,
      `${article.paperId}-v${nextVersion}`
    );

    const version = await prisma.$transaction(async (tx) => {
      const created = await tx.articleVersion.create({
        data: {
          articleId: article.id,
          versionNumber: nextVersion,
          versionLabel,
          pdfUrl,
          changeSummary: changeSummary || null,
        },
      });

      await tx.article.update({
        where: { id: article.id },
        data: { publishedPdfUrl: pdfUrl },
      });

      await tx.auditLog.create({
        data: {
          actorId: auth.user.sub,
          entityType: "ARTICLE",
          entityId: article.id,
          action: "UPLOAD_ARTICLE_VERSION",
          details: { versionNumber: nextVersion, versionLabel, changeSummary },
        },
      });

      return created;
    });

    revalidatePath(`/article/${encodeURIComponent(article.paperId)}`);
    revalidatePath("/sitemap.xml");
    return NextResponse.json({ success: true, version }, { status: 201 });
  }

  const body = await request.json();
  const parsed = issueNoticeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        message: parsed.error.issues[0]?.message || "Invalid notice payload.",
      },
      { status: 400 }
    );
  }

  const notice = await prisma.$transaction(async (tx) => {
    const created = await tx.articleNotice.create({
      data: {
        articleId: parsed.data.articleId,
        noticeType: parsed.data.noticeType,
        noticeTitle: parsed.data.noticeTitle,
        noticeBody: parsed.data.noticeBody,
        issuedById: auth.user.sub,
      },
      include: { article: { select: { paperId: true } } },
    });

    await tx.auditLog.create({
      data: {
        actorId: auth.user.sub,
        entityType: "ARTICLE",
        entityId: parsed.data.articleId,
        action: `ISSUE_${parsed.data.noticeType}`,
        details: {
          noticeTitle: parsed.data.noticeTitle,
          noticeType: parsed.data.noticeType,
        },
      },
    });

    return created;
  });

  revalidatePath(`/article/${encodeURIComponent(notice.article.paperId)}`);
  revalidatePath("/sitemap.xml");
  return NextResponse.json({ success: true, notice }, { status: 201 });
}
