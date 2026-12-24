import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { getUserSession } from "@backend/auth/user-auth";
import { finalizeVerifiedPayment } from "@backend/services/finance";

const verifySchema = z.object({
  submissionId: z.string().uuid(),
  razorpay_order_id: z.string().min(4),
  razorpay_payment_id: z.string().min(4),
  razorpay_signature: z.string().min(10),
});

export async function POST(request: Request) {
  const session = await getUserSession();
  if (!session) {
    return NextResponse.json(
      { success: false, message: "Author authentication required." },
      { status: 401 }
    );
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    return NextResponse.json(
      { success: false, message: "Razorpay secret not configured." },
      { status: 500 }
    );
  }

  try {
    const body = await request.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Invalid payment verification payload." },
        { status: 400 }
      );
    }

    const expectedSig = crypto
      .createHmac("sha256", keySecret)
      .update(`${parsed.data.razorpay_order_id}|${parsed.data.razorpay_payment_id}`)
      .digest("hex");

    const sigA = Buffer.from(parsed.data.razorpay_signature, "hex");
    const sigB = Buffer.from(expectedSig, "hex");
    if (sigA.length !== sigB.length || !crypto.timingSafeEqual(sigA, sigB)) {
      return NextResponse.json(
        { success: false, message: "Payment signature verification failed." },
        { status: 400 }
      );
    }

    const submission = await prisma.submission.findFirst({
      where: { id: parsed.data.submissionId, authorUserId: session.sub },
      include: { payment: true },
    });

    if (!submission || !submission.payment) {
      return NextResponse.json(
        { success: false, message: "Submission payment not found." },
        { status: 404 }
      );
    }

    const { payment } = await finalizeVerifiedPayment({
      paymentId: submission.payment.id,
      gateway: "RAZORPAY",
      paymentMethod: "RAZORPAY",
      razorpayOrderId: parsed.data.razorpay_order_id,
      razorpayPaymentId: parsed.data.razorpay_payment_id,
      transactionRef: parsed.data.razorpay_payment_id,
      payerName: session.fullName,
      payerEmail: session.email,
      reconciliationNotes: "Verified via Razorpay checkout signature",
    });

    return NextResponse.json({
      success: true,
      invoiceNumber: payment.invoiceNumber,
      message: `Payment verified! Invoice ${payment.invoiceNumber} generated.`,
    });
  } catch (error) {
    console.error("POST /api/user/payments/razorpay-verify error:", error);
    return NextResponse.json(
      { success: false, message: "Payment verification failed." },
      { status: 500 }
    );
  }
}
