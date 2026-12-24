import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { notifyAuthor } from "@backend/services/mailer";
import { requirePermission } from "@backend/auth/rbac";
import { publishArticleSchema } from "@backend/utils/validators";
import { uploadPublicPublishedPdf } from "@backend/integrations/storage";
import { createInAppNotification } from "@backend/services/notifications";
import { formatSequentialCertificateNumber } from "@backend/services/certificate";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("PUBLICATIONS_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const { id } = await context.params;

  try {
    const formData = await request.formData();
    const rawPayload = formData.get("payload");
    const pdfFile = formData.get("pdfFile");

    if (typeof rawPayload !== "string" || !(pdfFile instanceof File)) {
      return NextResponse.json(
        { success: false, message: "Missing publish metadata or final PDF file." },
        { status: 400 }
      );
    }

    const parsed = publishArticleSchema.safeParse(JSON.parse(rawPayload));
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Invalid publish metadata." },
        { status: 400 }
      );
    }

    const submission = await prisma.submission.findUnique({
      where: { id },
      include: {
        authors: { orderBy: { authorOrder: "asc" } },
        payment: true,
      },
    });

    if (!submission) {
      return NextResponse.json(
        { success: false, message: "Submission not found." },
        { status: 404 }
      );
    }

    if (submission.status !== "ACCEPTED") {
      return NextResponse.json(
        { success: false, message: "Only ACCEPTED manuscripts can be published." },
        { status: 400 }
      );
    }

    const rawAdminOverride = formData.get("adminOverride");
    const adminOverride = rawAdminOverride === "true";

    if (
      !submission.payment ||
      submission.payment.paymentStatus !== "VERIFIED" ||
      !submission.payment.copyrightFormReceived ||
      !submission.payment.undertakingFormReceived
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "APC payment, Copyright Form, and Undertaking Form must all be verified before publishing.",
        },
        { status: 400 }
      );
    }

    if (!submission.authorProofApproved && !adminOverride) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Author Galley Proof approval is required (or pass adminOverride=true to log an editorial override).",
        },
        { status: 400 }
      );
    }

    const publishedPdfUrl = await uploadPublicPublishedPdf(
      pdfFile,
      submission.paperId
    );

    const keywordsArray = parsed.data.keywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);

    const slugBase = submission.paperId.toLowerCase();

    const checklistState = {
      copyrightVerified: submission.payment.copyrightFormReceived,
      paymentVerified: submission.payment.paymentStatus === "VERIFIED",
      plagiarismChecked: Boolean(submission.plagiarismReportUrl) || adminOverride,
      metadataVerified: true,
      proofApproved: submission.authorProofApproved,
    };

    const article = await prisma.$transaction(async (tx) => {
      const created = await tx.article.create({
        data: {
          submissionId: submission.id,
          issueId: parsed.data.issueId,
          serialNumber: parsed.data.serialNumber,
          paperId: submission.paperId,
          registrationId: submission.registrationId,
          title: submission.title,
          slug: `${slugBase}-${Date.now()}`,
          abstract: parsed.data.abstract,
          keywords: keywordsArray,
          doi: parsed.data.doi || null,
          publishedPdfUrl,
          pageRange: parsed.data.pageRange || null,
          fundingStatement: submission.fundingStatement,
          ethicsApproval: submission.ethicsApproval,
          conflictOfInterest: submission.conflictOfInterest,
          dataAvailability: submission.dataAvailability,
          aiUseDisclosure: submission.aiUseDisclosure,
          publishedAt: new Date(),
          authors: {
            create: submission.authors.map((a) => ({
              authorOrder: a.authorOrder,
              isCorresponding: a.isCorresponding,
              fullName: a.fullName,
              designation: a.designation,
              institution: a.institution,
            })),
          },
          versions: {
            create: {
              versionNumber: 1,
              versionLabel: "ORIGINAL",
              pdfUrl: publishedPdfUrl,
              changeSummary: "Initial published version (v1)",
            },
          },
        },
      });

      // Auto-issue a Certificate of Publication to EVERY author at publish time
      // (previously certificates were only created lazily on first download).
      const certYear = new Date().getUTCFullYear();
      for (const a of submission.authors) {
        const seq = await tx.certificateSequence.upsert({
          where: { year: certYear },
          update: { lastNumber: { increment: 1 } },
          create: { year: certYear, lastNumber: 1 },
        });
        await tx.certificateRecord.create({
          data: {
            certificateNumber: formatSequentialCertificateNumber(
              certYear,
              seq.lastNumber
            ),
            certificateType: "AUTHOR",
            recipientName: a.fullName,
            recipientRole: a.designation,
            institution: a.institution,
            articleId: created.id,
            status: "ACTIVE",
          },
        });
      }

      await tx.submission.update({
        where: { id: submission.id },
        data: {
          status: "PUBLISHED",
          productionChecklist: checklistState,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: auth.user.sub,
          entityType: "ARTICLE",
          entityId: created.id,
          action: adminOverride ? "PUBLISH_ARTICLE_OVERRIDE" : "PUBLISH_ARTICLE",
          details: {
            paperId: created.paperId,
            issueId: parsed.data.issueId,
            adminOverride,
            checklistState,
          },
        },
      });

      return created;
    });

    revalidatePath("/current-issue");
    revalidatePath("/archives");
    revalidatePath("/sitemap.xml");

    const rawSite = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
    const site = rawSite.startsWith("http") ? rawSite : `https://${rawSite}`;
    const publicArticle = await prisma.article.findFirst({
      where: { paperId: submission.paperId },
      select: { id: true },
    });
    const links = publicArticle
      ? submission.authors
          .map(
            (x) =>
              `<li><a href="${site}/api/articles/${publicArticle.id}/certificate?authorOrder=${x.authorOrder}">Certificate for author ${x.authorOrder}</a></li>`
          )
          .join("")
      : "";
    await notifyAuthor(
      id,
      "Paper published",
      `Your paper has been published.</p>
<p><a href="${site}/article/${encodeURIComponent(submission.paperId)}">Read your article</a></p>
<p>Download certificates:</p><ul>${links}</ul><p>`
    );

    if (submission.authorUserId) {
      await createInAppNotification({
        recipientType: "AUTHOR",
        authorUserId: submission.authorUserId,
        title: `Article Published: ${article.paperId}`,
        message: `Your manuscript "${submission.title}" is now published. Your Certificate of Publication is ready to download from your dashboard.`,
        linkUrl: `/article/${encodeURIComponent(article.paperId)}`,
      });
    }

    return NextResponse.json(
      { success: true, articleId: article.id, paperId: article.paperId },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to publish article.";
    console.error("POST publish error:", error);
    return NextResponse.json({ success: false, message }, { status: 400 });
  }
}
