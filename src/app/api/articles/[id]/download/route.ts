import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { resolvePrivateFileDownload } from "@backend/integrations/storage";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;

    const existing = await prisma.article.findUnique({
      where: { id },
      select: { publishedPdfUrl: true },
    });
    if (!existing || !existing.publishedPdfUrl) {
      return NextResponse.json(
        { error: "Article PDF not found." },
        { status: 404 }
      );
    }

    const article = await prisma.article.update({
      where: { id },
      data: { downloadCount: { increment: 1 } },
      select: {
        id: true,
        paperId: true,
        publishedPdfUrl: true,
      },
    });

    if (article.publishedPdfUrl.startsWith("http")) {
      return NextResponse.redirect(article.publishedPdfUrl);
    }

    if (
      article.publishedPdfUrl.startsWith("s3://") ||
      article.publishedPdfUrl.startsWith("r2-public://") ||
      article.publishedPdfUrl.startsWith("r2-private://")
    ) {
      const resolved = await resolvePrivateFileDownload(article.publishedPdfUrl);
      if (resolved.mode === "redirect") {
        return NextResponse.redirect(resolved.url);
      }
    }

    const relativePath = article.publishedPdfUrl.replace(/^\/+/, "");
    const publicPath = path.join(process.cwd(), "public", relativePath);

    try {
      const fileBuffer = await fs.readFile(publicPath);
      return new NextResponse(fileBuffer, {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `inline; filename="${article.paperId}.pdf"`,
          "Cache-Control": "no-store",
        },
      });
    } catch {
      const origin = new URL(request.url).origin;
      return NextResponse.redirect(`${origin}${article.publishedPdfUrl}`);
    }
  } catch {
    return NextResponse.json(
      { error: "Article PDF not found." },
      { status: 404 }
    );
  }
}
