import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { getUserSession } from "@backend/auth/user-auth";
import { requirePermission } from "@backend/auth/rbac";
import { getJournalConfig } from "@backend/data/journal-data";
import { generateApcInvoicePdf } from "@backend/services/invoice";
import { resolvePrivateFileDownload } from "@backend/integrations/storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ paymentId: string }> }
) {
  const authorSession = await getUserSession();
  const staffAuth = authorSession
    ? null
    : await requirePermission("FINANCE_MANAGE");

  if (!authorSession && staffAuth && "errorResponse" in staffAuth) {
    return staffAuth.errorResponse;
  }

  const { paymentId } = await context.params;

  const payment = await prisma.submissionPayment.findUnique({
    where: { id: paymentId },
    include: {
      submission: {
        include: {
          authors: { where: { isCorresponding: true }, take: 1 },
        },
      },
    },
  });

  if (!payment) {
    return NextResponse.json(
      { success: false, message: "Payment record not found." },
      { status: 404 }
    );
  }

  // Authorize either owning AuthorUser OR staff with FINANCE_MANAGE
  const isOwner =
    Boolean(authorSession) &&
    payment.submission.authorUserId === authorSession?.sub;

  if (!isOwner) {
    const financeAuth = staffAuth ?? (await requirePermission("FINANCE_MANAGE"));
    if ("errorResponse" in financeAuth) {
      return financeAuth.errorResponse;
    }
  }

  if (
    !payment.invoiceNumber ||
    !["VERIFIED", "REFUNDED", "PARTIALLY_REFUNDED"].includes(
      payment.paymentStatus
    )
  ) {
    return NextResponse.json(
      {
        success: false,
        message: "Invoice is available only for verified or refunded payments.",
      },
      { status: 400 }
    );
  }

  if (payment.invoicePdfKey) {
    try {
      const resolved = await resolvePrivateFileDownload(payment.invoicePdfKey);
      if (resolved.mode === "redirect") {
        return NextResponse.redirect(resolved.url);
      }
      return new NextResponse(new Uint8Array(resolved.buffer), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${payment.invoiceNumber}.pdf"`,
          "Cache-Control": "no-store",
        },
      });
    } catch {
      // Regenerate below if object missing
    }
  }

  const config = await getJournalConfig();
  const corr = payment.submission.authors[0];
  const pdfBytes = await generateApcInvoicePdf({
    invoiceNumber: payment.invoiceNumber,
    journalTitle: config.journalTitle,
    publisherAddress: config.officeAddress,
    contactEmail: config.contactEmail,
    issnOnline: config.issnOnline,
    paperId: payment.submission.paperId,
    registrationId: payment.submission.registrationId,
    paperTitle: payment.submission.title,
    authorName: payment.payerName || corr?.fullName || "Corresponding Author",
    authorInstitution: corr?.institution || "Academic Institution",
    currency: payment.currency,
    amount: payment.amount.toString(),
    paymentMode: payment.paymentMethod || payment.gateway,
    transactionId:
      payment.razorpayPaymentId || payment.transactionRef || payment.id,
    statusLabel:
      payment.paymentStatus === "REFUNDED"
        ? "REFUNDED"
        : payment.paymentStatus === "PARTIALLY_REFUNDED"
          ? "PARTIALLY_REFUNDED"
          : "PAID",
    issuedAt: payment.verifiedAt || new Date(),
  });

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${payment.invoiceNumber}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
