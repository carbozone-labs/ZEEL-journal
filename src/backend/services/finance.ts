import crypto from "crypto";
import type { Currency, PaymentGateway, PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@backend/utils/prisma";
import { getJournalConfig } from "@backend/data/journal-data";
import {
  formatInvoiceNumber,
  generateApcInvoicePdf,
  uploadInvoicePdfToR2,
} from "@backend/services/invoice";
import { sendPaymentReceiptEmail } from "@backend/services/mailer";

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string,
  secret: string
): boolean {
  if (!signature || !secret) return false;
  try {
    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex");
    const sigA = Buffer.from(signature, "hex");
    const sigB = Buffer.from(expectedSig, "hex");
    return sigA.length === sigB.length && crypto.timingSafeEqual(sigA, sigB);
  } catch {
    return false;
  }
}

export function computeCurrencySeparatedTotals(
  payments: {
    currency: Currency;
    amount: { toString(): string } | number;
    refundAmount?: { toString(): string } | number | null;
    paymentStatus: PaymentStatus;
  }[]
) {
  let inrVerified = 0;
  let usdVerified = 0;
  let inrRefunded = 0;
  let usdRefunded = 0;
  let pendingCount = 0;
  let failedOrDisputedCount = 0;

  for (const p of payments) {
    const amt = Number(p.amount);
    const refAmt = p.refundAmount ? Number(p.refundAmount) : 0;

    if (p.paymentStatus === "VERIFIED") {
      if (p.currency === "INR") inrVerified += amt;
      else usdVerified += amt;
    } else if (
      p.paymentStatus === "REFUNDED" ||
      p.paymentStatus === "PARTIALLY_REFUNDED"
    ) {
      if (p.currency === "INR") inrRefunded += refAmt || amt;
      else usdRefunded += refAmt || amt;
    } else if (
      p.paymentStatus === "PENDING" ||
      p.paymentStatus === "INITIATED" ||
      p.paymentStatus === "AUTHORIZED"
    ) {
      pendingCount += 1;
    } else if (
      p.paymentStatus === "FAILED" ||
      p.paymentStatus === "DISPUTED"
    ) {
      failedOrDisputedCount += 1;
    }
  }

  return {
    inrVerified,
    usdVerified,
    inrRefunded,
    usdRefunded,
    pendingCount,
    failedOrDisputedCount,
  };
}

export async function finalizeVerifiedPayment(params: {
  paymentId: string;
  actorId?: string;
  gateway?: PaymentGateway;
  paymentMethod?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  transactionRef?: string;
  payerName?: string;
  payerEmail?: string;
  reconciliationNotes?: string;
}) {
  const year = new Date().getUTCFullYear();

  const updated = await prisma.$transaction(async (tx) => {
    const current = await tx.submissionPayment.findUnique({
      where: { id: params.paymentId },
      include: {
        submission: {
          include: {
            authors: { where: { isCorresponding: true }, take: 1 },
          },
        },
      },
    });

    if (!current) {
      throw new Error("Payment record not found.");
    }

    let invoiceNumber = current.invoiceNumber;
    if (!invoiceNumber) {
      const seq = await tx.invoiceSequence.upsert({
        where: { year },
        update: { lastNumber: { increment: 1 } },
        create: { year, lastNumber: 1 },
      });
      invoiceNumber = formatInvoiceNumber(year, seq.lastNumber);
    }

    const rec = await tx.submissionPayment.update({
      where: { id: current.id },
      data: {
        paymentStatus: "VERIFIED",
        invoiceNumber,
        ...(params.gateway ? { gateway: params.gateway } : {}),
        ...(params.paymentMethod ? { paymentMethod: params.paymentMethod } : {}),
        ...(params.razorpayOrderId
          ? { razorpayOrderId: params.razorpayOrderId }
          : {}),
        ...(params.razorpayPaymentId
          ? { razorpayPaymentId: params.razorpayPaymentId }
          : {}),
        ...(params.transactionRef
          ? { transactionRef: params.transactionRef }
          : {}),
        ...(params.payerName ? { payerName: params.payerName } : {}),
        ...(params.payerEmail ? { payerEmail: params.payerEmail } : {}),
        ...(params.reconciliationNotes
          ? { reconciliationNotes: params.reconciliationNotes }
          : {}),
        verifiedById: params.actorId ?? current.verifiedById,
        verifiedAt: current.verifiedAt ?? new Date(),
        reconciledAt: new Date(),
      },
      include: {
        submission: {
          include: {
            authors: { where: { isCorresponding: true }, take: 1 },
          },
        },
      },
    });

    if (params.actorId) {
      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          entityType: "FINANCE",
          entityId: rec.id,
          action: "VERIFY_PAYMENT_AND_INVOICE",
          details: {
            paperId: rec.submission.paperId,
            invoiceNumber,
            currency: rec.currency,
            amount: rec.amount.toString(),
          },
        },
      });
    }

    return rec;
  });

  const config = await getJournalConfig();
  const corr = updated.submission.authors[0];
  const pdfBytes = await generateApcInvoicePdf({
    invoiceNumber: updated.invoiceNumber!,
    journalTitle: config.journalTitle,
    publisherAddress: config.officeAddress,
    contactEmail: config.contactEmail,
    issnOnline: config.issnOnline,
    paperId: updated.submission.paperId,
    registrationId: updated.submission.registrationId,
    paperTitle: updated.submission.title,
    authorName: updated.payerName || corr?.fullName || "Corresponding Author",
    authorInstitution: corr?.institution || "Academic Institution",
    currency: updated.currency,
    amount: updated.amount.toString(),
    paymentMode: updated.paymentMethod || updated.gateway,
    transactionId:
      updated.razorpayPaymentId || updated.transactionRef || updated.id,
    statusLabel: "PAID",
    issuedAt: updated.verifiedAt || new Date(),
  });

  let invoicePdfKey: string | null = null;
  try {
    invoicePdfKey = await uploadInvoicePdfToR2(pdfBytes, updated.invoiceNumber!);
    await prisma.submissionPayment.update({
      where: { id: updated.id },
      data: { invoicePdfKey },
    });
  } catch (err) {
    console.warn("[Finance] Invoice PDF storage skipped:", {
      reason: err instanceof Error ? err.message : "Storage error",
    });
  }

  const recipientEmail = updated.payerEmail || corr?.email;
  if (recipientEmail) {
    await sendPaymentReceiptEmail({
      to: recipientEmail,
      authorName: updated.payerName || corr?.fullName || "Author",
      paperId: updated.submission.paperId,
      title: updated.submission.title,
      currency: updated.currency,
      amount: updated.amount.toString(),
      paymentId:
        updated.razorpayPaymentId || updated.transactionRef || updated.id,
      method: updated.paymentMethod || updated.gateway,
      invoiceNumber: updated.invoiceNumber!,
      invoicePdf: Buffer.from(pdfBytes),
    });
  }

  return { payment: updated, invoicePdfKey };
}

export async function processRazorpayWebhookEvent(params: {
  eventId: string;
  eventType: string;
  payload: Record<string, unknown>;
}): Promise<{ deduplicated: boolean; handled: boolean }> {
  const existing = await prisma.paymentWebhookEvent.findUnique({
    where: { eventId: params.eventId },
  });

  if (existing?.processed) {
    return { deduplicated: true, handled: false };
  }

  const paymentEntity = (
    params.payload.payload as {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          email?: string;
          method?: string;
        };
      };
      refund?: {
        entity?: {
          id?: string;
          payment_id?: string;
          amount?: number;
        };
      };
    }
  )?.payment?.entity;

  const refundEntity = (
    params.payload.payload as {
      refund?: {
        entity?: {
          id?: string;
          payment_id?: string;
          amount?: number;
        };
      };
    }
  )?.refund?.entity;

  const orderId = paymentEntity?.order_id;
  const rzpPaymentId = paymentEntity?.id || refundEntity?.payment_id;

  await prisma.paymentWebhookEvent.upsert({
    where: { eventId: params.eventId },
    update: {
      eventType: params.eventType,
      razorpayOrderId: orderId ?? null,
      razorpayPaymentId: rzpPaymentId ?? null,
      payload: params.payload as Prisma.InputJsonValue,
    },
    create: {
      provider: "RAZORPAY",
      eventId: params.eventId,
      eventType: params.eventType,
      razorpayOrderId: orderId ?? null,
      razorpayPaymentId: rzpPaymentId ?? null,
      payload: params.payload as Prisma.InputJsonValue,
      processed: false,
    },
  });

  const paymentRecord = await prisma.submissionPayment.findFirst({
    where: {
      OR: [
        ...(orderId ? [{ razorpayOrderId: orderId }] : []),
        ...(rzpPaymentId ? [{ razorpayPaymentId: rzpPaymentId }] : []),
      ],
    },
  });

  if (paymentRecord) {
    if (params.eventType === "payment.authorized") {
      await prisma.submissionPayment.update({
        where: { id: paymentRecord.id },
        data: {
          gateway: "RAZORPAY",
          paymentStatus: "AUTHORIZED",
          razorpayPaymentId: rzpPaymentId ?? paymentRecord.razorpayPaymentId,
        },
      });
    } else if (params.eventType === "payment.captured" && rzpPaymentId) {
      await finalizeVerifiedPayment({
        paymentId: paymentRecord.id,
        gateway: "RAZORPAY",
        paymentMethod: paymentEntity?.method
          ? `RAZORPAY_${paymentEntity.method.toUpperCase()}`
          : "RAZORPAY",
        razorpayOrderId: orderId,
        razorpayPaymentId: rzpPaymentId,
        transactionRef: rzpPaymentId,
        payerEmail: paymentEntity?.email,
        reconciliationNotes: `Captured via Razorpay webhook (${params.eventId})`,
      });
    } else if (params.eventType === "payment.failed") {
      await prisma.submissionPayment.update({
        where: { id: paymentRecord.id },
        data: {
          paymentStatus: "FAILED",
          reconciledAt: new Date(),
          reconciliationNotes: `Failed via Razorpay webhook (${params.eventId})`,
        },
      });
    } else if (params.eventType === "refund.processed" && refundEntity) {
      const refundedMajor = (refundEntity.amount || 0) / 100;
      const isFull = refundedMajor >= Number(paymentRecord.amount);
      await prisma.submissionPayment.update({
        where: { id: paymentRecord.id },
        data: {
          paymentStatus: isFull ? "REFUNDED" : "PARTIALLY_REFUNDED",
          refundAmount: refundedMajor,
          refundRef: refundEntity.id ?? null,
          refundedAt: new Date(),
          reconciledAt: new Date(),
        },
      });
    } else if (params.eventType === "payment.dispute.created") {
      await prisma.submissionPayment.update({
        where: { id: paymentRecord.id },
        data: {
          paymentStatus: "DISPUTED",
          reconciledAt: new Date(),
          reconciliationNotes: `Dispute created (${params.eventId})`,
        },
      });
    }
  }

  await prisma.paymentWebhookEvent.update({
    where: { eventId: params.eventId },
    data: {
      processed: true,
      processedAt: new Date(),
    },
  });

  return { deduplicated: false, handled: Boolean(paymentRecord) };
}
