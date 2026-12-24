import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { requirePermission } from "@backend/auth/rbac";
import { uploadPublicAsset } from "@backend/integrations/storage";
import { sanitizeRichText } from "@backend/utils/sanitize";

export async function POST(request: Request) {
  const auth = await requirePermission("CMS_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  try {
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const fd = await request.formData();
      const uploadType = String(fd.get("uploadType") || "");

      if (uploadType === "TEMPLATE") {
        const file = fd.get("file");
        const title = String(fd.get("title") || "");
        const versionLabel = String(fd.get("versionLabel") || "v1.0");
        const category = String(fd.get("category") || "MANUSCRIPT_TEMPLATE") as
          | "MANUSCRIPT_TEMPLATE"
          | "COPYRIGHT_FORM"
          | "UNDERTAKING_FORM"
          | "POLICY_DOC";
        const effectiveDate = String(fd.get("effectiveDate") || "");

        if (!(file instanceof File) || !title) {
          return NextResponse.json(
            { success: false, message: "Title and file are required." },
            { status: 400 }
          );
        }

        const ext = file.name.split(".").pop()?.toUpperCase() || "PDF";
        const buffer = Buffer.from(await file.arrayBuffer());
        const fileUrl = await uploadPublicAsset({
          buffer,
          objectKey: `templates/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`,
          contentType: file.type || "application/octet-stream",
        });

        const created = await prisma.downloadTemplate.create({
          data: {
            title,
            fileType: ext,
            fileUrl,
            versionLabel,
            category,
            effectiveDate: effectiveDate ? new Date(effectiveDate) : new Date(),
            isActive: true,
          },
        });

        await prisma.auditLog.create({
          data: {
            actorId: auth.user.sub,
            entityType: "CMS",
            entityId: created.id,
            action: "UPLOAD_DOWNLOAD_TEMPLATE",
            details: { title, versionLabel, category },
          },
        });

        revalidatePath("/authors");
        return NextResponse.json({ success: true, item: created }, { status: 201 });
      }

      if (uploadType === "BLOG_PDF") {
        const file = fd.get("file");
        if (!(file instanceof File) || file.size === 0) {
          return NextResponse.json(
            { success: false, message: "PDF file required." },
            { status: 400 }
          );
        }
        if (file.size > 10 * 1024 * 1024) {
          return NextResponse.json(
            { success: false, message: "PDF must be 10 MB or smaller." },
            { status: 400 }
          );
        }
        const buffer = Buffer.from(await file.arrayBuffer());
        // Verify real PDF magic bytes (%PDF-), not just the extension.
        if (buffer.subarray(0, 5).toString("latin1") !== "%PDF-") {
          return NextResponse.json(
            { success: false, message: "Only valid PDF files are allowed." },
            { status: 400 }
          );
        }
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const pdfUrl = await uploadPublicAsset({
          buffer,
          objectKey: `blog-pdfs/${Date.now()}-${safeName}`,
          contentType: "application/pdf",
        });
        return NextResponse.json(
          { success: true, pdfUrl, pdfName: file.name },
          { status: 201 }
        );
      }

      if (uploadType === "INDEXING_LOGO") {
        const file = fd.get("file");
        if (!(file instanceof File)) {
          return NextResponse.json(
            { success: false, message: "Logo file required." },
            { status: 400 }
          );
        }
        const buffer = Buffer.from(await file.arrayBuffer());
        const logoUrl = await uploadPublicAsset({
          buffer,
          objectKey: `indexing/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`,
          contentType: file.type || "image/png",
        });
        return NextResponse.json({ success: true, logoUrl }, { status: 201 });
      }
    }

    const body = await request.json();
    const { entity, action, payload, id } = body as {
      entity:
        | "PROFILE"
        | "PAGE_CONTENT"
        | "INDEXING"
        | "ANNOUNCEMENT"
        | "BOARD"
        | "TEMPLATE"
        | "BLOG"
        | "FAQ";
      action: "CREATE" | "UPSERT" | "DELETE" | "TOGGLE";
      payload?: Record<string, unknown>;
      id?: string;
    };

    if (entity === "PROFILE" && action === "UPSERT" && payload) {
      const entries = Object.entries(payload).filter(
        ([k, v]) => typeof k === "string" && typeof v === "string"
      ) as [string, string][];

      await prisma.$transaction(async (tx) => {
        for (const [key, value] of entries) {
          await tx.journalSetting.upsert({
            where: { key },
            update: { value },
            create: { key, value },
          });
        }
        await tx.auditLog.create({
          data: {
            actorId: auth.user.sub,
            entityType: "CMS",
            entityId: "journal_profile",
            action: "UPDATE_JOURNAL_PROFILE",
            details: { keysUpdated: entries.map(([k]) => k) },
          },
        });
      });

      revalidatePath("/");
      revalidatePath("/about");
      revalidatePath("/authors");
      revalidatePath("/contact");
      return NextResponse.json({ success: true });
    }

    if (entity === "PAGE_CONTENT" && action === "UPSERT" && payload) {
      const pageKey = String(payload.pageKey || "");
      const titleEn = sanitizeRichText(String(payload.titleEn || ""));
      const bodyEn = sanitizeRichText(String(payload.bodyEn || ""));
      const bodyHi = payload.bodyHi ? sanitizeRichText(String(payload.bodyHi)) : null;
      const bodyMr = payload.bodyMr ? sanitizeRichText(String(payload.bodyMr)) : null;
      if (!pageKey || !titleEn || !bodyEn) {
        return NextResponse.json(
          { success: false, message: "pageKey, titleEn, and bodyEn are required." },
          { status: 400 }
        );
      }

      const saved = await prisma.$transaction(async (tx) => {
        const rec = await tx.cmsPageContent.upsert({
          where: { pageKey },
          update: {
            titleEn,
            titleHi: payload.titleHi ? String(payload.titleHi) : null,
            titleMr: payload.titleMr ? String(payload.titleMr) : null,
            bodyEn,
            bodyHi,
            bodyMr,
            seoTitle: payload.seoTitle ? String(payload.seoTitle) : null,
            seoDescription: payload.seoDescription
              ? String(payload.seoDescription)
              : null,
            updatedById: auth.user.sub,
          },
          create: {
            pageKey,
            titleEn,
            titleHi: payload.titleHi ? String(payload.titleHi) : null,
            titleMr: payload.titleMr ? String(payload.titleMr) : null,
            bodyEn,
            bodyHi,
            bodyMr,
            seoTitle: payload.seoTitle ? String(payload.seoTitle) : null,
            seoDescription: payload.seoDescription
              ? String(payload.seoDescription)
              : null,
            updatedById: auth.user.sub,
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: auth.user.sub,
            entityType: "CMS",
            entityId: rec.id,
            action: "UPSERT_CMS_PAGE_CONTENT",
            details: { pageKey, titleEn },
          },
        });

        return rec;
      });

      revalidatePath("/");
      revalidatePath("/about");
      revalidatePath("/authors");
      return NextResponse.json({ success: true, item: saved });
    }

    if (entity === "INDEXING") {
      if (action === "CREATE" && payload) {
        const created = await prisma.indexingPartner.create({
          data: {
            name: String(payload.name || ""),
            logoUrl: payload.logoUrl ? String(payload.logoUrl) : null,
            profileUrl: payload.profileUrl ? String(payload.profileUrl) : null,
            badgeNote: payload.badgeNote ? String(payload.badgeNote) : null,
            displayOrder: Number(payload.displayOrder || 1),
            isActive: true,
          },
        });
        revalidatePath("/");
        return NextResponse.json({ success: true, item: created }, { status: 201 });
      }
      if (action === "TOGGLE" && id) {
        const cur = await prisma.indexingPartner.findUnique({ where: { id } });
        if (cur) {
          await prisma.indexingPartner.update({
            where: { id },
            data: { isActive: !cur.isActive },
          });
        }
        revalidatePath("/");
        return NextResponse.json({ success: true });
      }
      if (action === "DELETE" && id) {
        await prisma.indexingPartner.delete({ where: { id } });
        revalidatePath("/");
        return NextResponse.json({ success: true });
      }
    }

    if (entity === "ANNOUNCEMENT") {
      if (action === "CREATE" && payload) {
        const created = await prisma.$transaction(async (tx) => {
          const rec = await tx.announcement.create({
            data: {
              text: String(payload.text || ""),
              ctaLabel: String(payload.ctaLabel || "Submit Paper"),
              ctaUrl: String(payload.ctaUrl || "/submit-paper"),
              startsAt: payload.startsAt ? new Date(String(payload.startsAt)) : null,
              endsAt: payload.endsAt ? new Date(String(payload.endsAt)) : null,
              isActive: true,
            },
          });
          await tx.auditLog.create({
            data: {
              actorId: auth.user.sub,
              entityType: "CMS",
              entityId: rec.id,
              action: "CREATE_ANNOUNCEMENT",
              details: { text: rec.text },
            },
          });
          return rec;
        });
        revalidatePath("/");
        return NextResponse.json({ success: true, item: created }, { status: 201 });
      }
      if (action === "TOGGLE" && id) {
        const current = await prisma.announcement.findUnique({ where: { id } });
        if (current) {
          await prisma.announcement.update({
            where: { id },
            data: { isActive: !current.isActive },
          });
        }
        revalidatePath("/");
        return NextResponse.json({ success: true });
      }
      if (action === "DELETE" && id) {
        await prisma.announcement.delete({ where: { id } });
        revalidatePath("/");
        return NextResponse.json({ success: true });
      }
    }

    if (entity === "BOARD") {
      if (action === "CREATE" && payload) {
        const created = await prisma.editorialBoardMember.create({
          data: {
            fullName: String(payload.fullName || ""),
            boardRole: String(payload.boardRole || "ASSOCIATE_EDITOR") as
              | "EDITOR_IN_CHIEF"
              | "ASSOCIATE_EDITOR"
              | "ADVISORY_BOARD",
            designation: String(payload.designation || ""),
            institution: String(payload.institution || ""),
            specialization: payload.specialization ? String(payload.specialization) : null,
            orcidOrScholarUrl: payload.orcidOrScholarUrl ? String(payload.orcidOrScholarUrl) : null,
            displayOrder: Number(payload.displayOrder || 1),
          },
        });
        revalidatePath("/editorial-board");
        return NextResponse.json({ success: true, item: created }, { status: 201 });
      }
      if (action === "DELETE" && id) {
        await prisma.editorialBoardMember.delete({ where: { id } });
        revalidatePath("/editorial-board");
        return NextResponse.json({ success: true });
      }
    }

    if (entity === "TEMPLATE") {
      if (action === "CREATE" && payload) {
        const created = await prisma.downloadTemplate.create({
          data: {
            title: String(payload.title || ""),
            fileType: String(payload.fileType || "PDF").toUpperCase(),
            fileUrl: String(payload.fileUrl || ""),
            versionLabel: String(payload.versionLabel || "v1.0"),
          },
        });
        revalidatePath("/authors");
        return NextResponse.json({ success: true, item: created }, { status: 201 });
      }
      if (action === "TOGGLE" && id) {
        const cur = await prisma.downloadTemplate.findUnique({ where: { id } });
        if (cur) {
          await prisma.downloadTemplate.update({
            where: { id },
            data: { isActive: !cur.isActive },
          });
        }
        revalidatePath("/authors");
        return NextResponse.json({ success: true });
      }
      if (action === "DELETE" && id) {
        await prisma.downloadTemplate.delete({ where: { id } });
        revalidatePath("/authors");
        return NextResponse.json({ success: true });
      }
    }

    if (entity === "BLOG") {
      if (action === "CREATE" && payload) {
        const title = String(payload.title || "").trim();
        if (!title) {
          return NextResponse.json(
            { success: false, message: "Blog title is required." },
            { status: 400 }
          );
        }
        const slug = String(payload.slug || title)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        const status = String(payload.status || "PUBLISHED") as
          | "DRAFT"
          | "PUBLISHED"
          | "SCHEDULED";

        // Scheduling: requires a valid FUTURE date & time (ISO string from the admin form).
        let scheduledAt: Date | null = null;
        if (status === "SCHEDULED") {
          scheduledAt = payload.scheduledAt
            ? new Date(String(payload.scheduledAt))
            : null;
          if (!scheduledAt || Number.isNaN(scheduledAt.getTime())) {
            return NextResponse.json(
              {
                success: false,
                message: "Please choose the schedule date and time.",
              },
              { status: 400 }
            );
          }
          if (scheduledAt.getTime() <= Date.now()) {
            return NextResponse.json(
              {
                success: false,
                message: "Schedule time must be in the future.",
              },
              { status: 400 }
            );
          }
        }

        const pdfUrl = payload.pdfUrl ? String(payload.pdfUrl) : null;
        const created = await prisma.blogPost.create({
          data: {
            title,
            slug: `${slug}-${Date.now().toString().slice(-4)}`,
            excerpt: sanitizeRichText(String(payload.excerpt || "")),
            content: sanitizeRichText(String(payload.content || "")),
            authorName: payload.authorName ? String(payload.authorName) : null,
            seoTitle: payload.seoTitle ? String(payload.seoTitle) : null,
            seoDescription: payload.seoDescription
              ? String(payload.seoDescription)
              : null,
            status,
            isPublished: status === "PUBLISHED",
            scheduledAt,
            // Scheduled posts show their go-live date as the published date.
            ...(scheduledAt ? { publishedAt: scheduledAt } : {}),
            pdfUrl,
            pdfName: pdfUrl && payload.pdfName ? String(payload.pdfName) : null,
          },
        });
        revalidatePath("/blogs");
        revalidatePath("/sitemap.xml");
        return NextResponse.json({ success: true, item: created }, { status: 201 });
      }
      if (action === "TOGGLE" && id) {
        const cur = await prisma.blogPost.findUnique({ where: { id } });
        if (cur) {
          const dueScheduled =
            cur.status === "SCHEDULED" &&
            !!cur.scheduledAt &&
            cur.scheduledAt.getTime() <= Date.now();
          const liveNow = cur.isPublished || dueScheduled;
          if (liveNow) {
            // Unpublish -> draft
            await prisma.blogPost.update({
              where: { id },
              data: { isPublished: false, status: "DRAFT", scheduledAt: null },
            });
          } else {
            // Draft or not-yet-due scheduled -> publish now
            await prisma.blogPost.update({
              where: { id },
              data: {
                isPublished: true,
                status: "PUBLISHED",
                scheduledAt: null,
                publishedAt: new Date(),
              },
            });
          }
        }
        revalidatePath("/blogs");
        revalidatePath("/sitemap.xml");
        return NextResponse.json({ success: true });
      }
      if (action === "DELETE" && id) {
        await prisma.blogPost.delete({ where: { id } });
        revalidatePath("/blogs");
        return NextResponse.json({ success: true });
      }
    }

    if (entity === "FAQ") {
      if (action === "CREATE" && payload) {
        const created = await prisma.faq.create({
          data: {
            category: String(payload.category || "General"),
            question: sanitizeRichText(String(payload.question || "")),
            answer: sanitizeRichText(String(payload.answer || "")),
            questionHi: payload.questionHi
              ? sanitizeRichText(String(payload.questionHi))
              : null,
            answerHi: payload.answerHi
              ? sanitizeRichText(String(payload.answerHi))
              : null,
            questionMr: payload.questionMr
              ? sanitizeRichText(String(payload.questionMr))
              : null,
            answerMr: payload.answerMr
              ? sanitizeRichText(String(payload.answerMr))
              : null,
            displayOrder: Number(payload.displayOrder || 1),
            isVisible: true,
          },
        });
        revalidatePath("/faqs");
        return NextResponse.json({ success: true, item: created }, { status: 201 });
      }
      if (action === "TOGGLE" && id) {
        const cur = await prisma.faq.findUnique({ where: { id } });
        if (cur) {
          await prisma.faq.update({
            where: { id },
            data: { isVisible: !cur.isVisible },
          });
        }
        revalidatePath("/faqs");
        return NextResponse.json({ success: true });
      }
      if (action === "DELETE" && id) {
        await prisma.faq.delete({ where: { id } });
        revalidatePath("/faqs");
        return NextResponse.json({ success: true });
      }
    }

    return NextResponse.json(
      { success: false, message: "Invalid CMS request." },
      { status: 400 }
    );
  } catch (error) {
    console.error("POST /api/admin/cms error:", error);
    return NextResponse.json(
      { success: false, message: "CMS operation failed." },
      { status: 500 }
    );
  }
}
