import { NextResponse } from "next/server";
import { z } from "zod";
import type { Currency, PaymentGateway, PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@backend/utils/prisma";
import { requirePermission } from "@backend/auth/rbac";
import {
  computeCurrencySeparatedTotals,
  finalizeVerifiedPayment,
} from "@backend/services/finance";

const financeActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("APPROVE_UTR"),
    paymentId: z.string().uuid(),
    notes: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("REJECT_UTR"),
    paymentId: z.string().uuid(),
    notes: z.string().trim().min(3).max(500),
  }),
  z.object({
    action: z.literal("RECORD_REFUND"),
    paymentId: z.string().uuid(),
    refundAmount: z.coerce.number().positive(),
    refundRef: z.string().trim().max(120).optional().or(z.literal("")),
    refundReason: z
      .string()
      .trim()
      .min(5, "Refund reason must be at least 5 characters.")
      .max(1000),
  }),
]);

export async function GET(request: Request) {
  const auth = await requirePermission("FINANCE_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const gateway = searchParams.get("gateway");
  const currency = searchParams.get("currency");
  const q = searchParams.get("q")?.trim();
  const format = searchParams.get("format");

  const where: Prisma.SubmissionPaymentWhereInput = {};
  if (status && status !== "ALL") {
    where.paymentStatus = status as PaymentStatus;
  }
  if (gateway && gateway !== "ALL") {
    where.gateway = gateway as PaymentGateway;
  }
  if (currency && (currency === "INR" || currency === "USD")) {
    where.currency = currency as Currency;
  }
  if (q) {
    where.OR = [
      { invoiceNumber: { contains: q, mode: "insensitive" } },
      { transactionRef: { contains: q, mode: "insensitive" } },
      { razorpayOrderId: { contains: q, mode: "insensitive" } },
      { razorpayPaymentId: { contains: q, mode: "insensitive" } },
      { submission: { paperId: { contains: q, mode: "insensitive" } } },
    ];
  }

  const payments = await prisma.submissionPayment.findMany({
    where,
    orderBy: { submission: { submittedAt: "desc" } },
    include: {
      submission: {
        select: { id: true, paperId: true, title: true, status: true },
      },
      verifiedBy: { select: { fullName: true } },
    },
  });

  if (format === "csv") {
    const header = [
      "InvoiceNumber",
      "PaperID",
      "Currency",
      "Amount",
      "Gateway",
      "Status",
      "TransactionRef",
      "RefundAmount",
      "RefundReason",
      "VerifiedAt",
    ].join(",");

    const rows = payments.map((p) =>
      [
        p.invoiceNumber || "",
        p.submission.paperId,
        p.currency,
        p.amount.toString(),
        p.gateway,
        p.paymentStatus,
        p.razorpayPaymentId || p.transactionRef || "",
        p.refundAmount ? p.refundAmount.toString() : "",
        (p.refundReason || "").replace(/"/g, '""'),
        p.verifiedAt ? p.verifiedAt.toISOString() : "",
      ]
        .map((cell) => `"${cell}"`)
        .join(",")
    );

    return new NextResponse([header, ...rows].join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="bjdd-finance-ledger.csv"`,
      },
    });
  }

  const totals = computeCurrencySeparatedTotals(payments);
  return NextResponse.json({ success: true, payments, totals });
}

export async function POST(request: Request) {
  const auth = await requirePermission("FINANCE_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json();
  const parsed = financeActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        message: parsed.error.issues[0]?.message || "Invalid finance action.",
      },
      { status: 400 }
    );
  }

  if (parsed.data.action === "APPROVE_UTR") {
    const result = await finalizeVerifiedPayment({
      paymentId: parsed.data.paymentId,
      actorId: auth.user.sub,
      reconciliationNotes:
        parsed.data.notes || `UTR approved by ${auth.user.email}`,
    });
    return NextResponse.json({
      success: true,
      invoiceNumber: result.payment.invoiceNumber,
      status: result.payment.paymentStatus,
    });
  }

  if (parsed.data.action === "REJECT_UTR") {
    const rejectData = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      const rec = await tx.submissionPayment.update({
        where: { id: rejectData.paymentId },
        data: {
          paymentStatus: "FAILED",
          reconciledAt: new Date(),
          reconciliationNotes: rejectData.notes,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: auth.user.sub,
          entityType: "FINANCE",
          entityId: rec.id,
          action: "REJECT_PAYMENT",
          details: { notes: rejectData.notes },
        },
      });
      return rec;
    });
    return NextResponse.json({ success: true, status: updated.paymentStatus });
  }

  // RECORD_REFUND
  const refundData = parsed.data;
  const current = await prisma.submissionPayment.findUnique({
    where: { id: refundData.paymentId },
  });
  if (!current) {
    return NextResponse.json(
      { success: false, message: "Payment record not found." },
      { status: 404 }
    );
  }

  const isFull = refundData.refundAmount >= Number(current.amount);
  const newStatus: PaymentStatus = isFull ? "REFUNDED" : "PARTIALLY_REFUNDED";

  const refunded = await prisma.$transaction(async (tx) => {
    const rec = await tx.submissionPayment.update({
      where: { id: current.id },
      data: {
        paymentStatus: newStatus,
        refundAmount: refundData.refundAmount,
        refundRef: refundData.refundRef || null,
        refundReason: refundData.refundReason,
        refundedAt: new Date(),
        reconciledAt: new Date(),
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: auth.user.sub,
        entityType: "FINANCE",
        entityId: rec.id,
        action: "RECORD_REFUND",
        details: {
          currency: rec.currency,
          refundAmount: refundData.refundAmount,
          refundRef: refundData.refundRef || null,
          refundReason: refundData.refundReason,
          status: newStatus,
        },
      },
    });

    return rec;
  });

  return NextResponse.json({
    success: true,
    status: refunded.paymentStatus,
    refundAmount: refunded.refundAmount?.toString(),
  });
}
