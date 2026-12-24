import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { requirePermission } from "@backend/auth/rbac";
import { finalizeVerifiedPayment } from "@backend/services/finance";

export async function POST(
  _request: Request,
  context: { params: Promise<{ paymentId: string }> }
) {
  const auth = await requirePermission("FINANCE_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const { paymentId } = await context.params;

  const payment = await prisma.submissionPayment.findUnique({
    where: { id: paymentId },
  });
  if (!payment) {
    return NextResponse.json(
      { success: false, message: "Payment record not found." },
      { status: 404 }
    );
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (keyId && keySecret && payment.razorpayOrderId) {
    try {
      const basic = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const res = await fetch(
        `https://api.razorpay.com/v1/orders/${encodeURIComponent(payment.razorpayOrderId)}/payments`,
        {
          headers: { Authorization: `Basic ${basic}` },
        }
      );

      if (res.ok) {
        const data = (await res.json()) as {
          items?: { id: string; status: string; method?: string; email?: string }[];
        };
        const captured = data.items?.find((i) => i.status === "captured");
        if (captured) {
          const result = await finalizeVerifiedPayment({
            paymentId: payment.id,
            actorId: auth.user.sub,
            gateway: "RAZORPAY",
            paymentMethod: captured.method
              ? `RAZORPAY_${captured.method.toUpperCase()}`
              : "RAZORPAY",
            razorpayPaymentId: captured.id,
            transactionRef: captured.id,
            payerEmail: captured.email,
            reconciliationNotes: `Reconciled via Razorpay Orders API by ${auth.user.email}`,
          });
          return NextResponse.json({
            success: true,
            status: "VERIFIED",
            invoiceNumber: result.payment.invoiceNumber,
          });
        }
      }
    } catch (err) {
      console.error("Razorpay reconciliation API error:", err);
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const rec = await tx.submissionPayment.update({
      where: { id: payment.id },
      data: {
        reconciledAt: new Date(),
        reconciliationNotes: `Manual reconciliation check by ${auth.user.email}`,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: auth.user.sub,
        entityType: "FINANCE",
        entityId: payment.id,
        action: "RECONCILE_PAYMENT",
        details: {
          status: payment.paymentStatus,
          razorpayOrderId: payment.razorpayOrderId,
          transactionRef: payment.transactionRef,
        },
      },
    });
    return rec;
  });

  return NextResponse.json({
    success: true,
    status: updated.paymentStatus,
    reconciledAt: updated.reconciledAt,
  });
}
