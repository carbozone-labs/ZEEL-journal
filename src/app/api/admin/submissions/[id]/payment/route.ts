import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { notifyAuthor } from "@backend/services/mailer";
import { requirePermission } from "@backend/auth/rbac";
import { paymentVerifySchema } from "@backend/utils/validators";
import { finalizeVerifiedPayment } from "@backend/services/finance";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("FINANCE_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = paymentVerifySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Invalid payment verification data." },
      { status: 400 }
    );
  }

  try {
    const payment = await prisma.$transaction(async (tx) => {
      const record = await tx.submissionPayment.upsert({
        where: { submissionId: id },
        update: {
          currency: parsed.data.currency,
          amount: parsed.data.amount,
          transactionRef: parsed.data.transactionRef || null,
          paymentStatus: parsed.data.paymentStatus,
          copyrightFormReceived: parsed.data.copyrightFormReceived,
          undertakingFormReceived: parsed.data.undertakingFormReceived,
          verifiedById:
            parsed.data.paymentStatus === "VERIFIED" ? auth.user.sub : null,
          verifiedAt:
            parsed.data.paymentStatus === "VERIFIED" ? new Date() : null,
        },
        create: {
          submissionId: id,
          currency: parsed.data.currency,
          amount: parsed.data.amount,
          transactionRef: parsed.data.transactionRef || null,
          paymentStatus: parsed.data.paymentStatus,
          copyrightFormReceived: parsed.data.copyrightFormReceived,
          undertakingFormReceived: parsed.data.undertakingFormReceived,
          verifiedById:
            parsed.data.paymentStatus === "VERIFIED" ? auth.user.sub : null,
          verifiedAt:
            parsed.data.paymentStatus === "VERIFIED" ? new Date() : null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: auth.user.sub,
          entityType: "FINANCE",
          entityId: id,
          action: "VERIFY_PAYMENT_AND_FORMS",
          details: parsed.data,
        },
      });

      return record;
    });

    if (parsed.data.paymentStatus === "VERIFIED") {
      const finalized = await finalizeVerifiedPayment({
        paymentId: payment.id,
        actorId: auth.user.sub,
        transactionRef: parsed.data.transactionRef || undefined,
      });
      return NextResponse.json(
        { success: true, payment: finalized.payment },
        { status: 200 }
      );
    }

    await notifyAuthor(id, "Payment and forms update", `Your payment status is: ${parsed.data.paymentStatus}.`);

    return NextResponse.json({ success: true, payment }, { status: 200 });
  } catch (error) {
    console.error("PATCH payment error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to save payment verification." },
      { status: 500 }
    );
  }
}
