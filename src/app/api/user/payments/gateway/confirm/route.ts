import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { getUserSession } from "@backend/auth/user-auth";

const confirmSchema = z.object({
  submissionId: z.string().uuid(),
  orderId: z.string().min(6),
  channel: z.enum(["UPI", "NETBANKING"]),
  utrReference: z
    .string()
    .trim()
    .regex(
      /^[A-Za-z0-9]{10,30}$/,
      "Enter a valid 10–30 character UTR / Bank Transaction Reference ID."
    ),
  channelDetail: z.string().trim().max(120).optional().or(z.literal("")),
});

export async function POST(request: Request) {
  const session = await getUserSession();
  if (!session) {
    return NextResponse.json(
      { success: false, message: "Author authentication required." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const parsed = confirmSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            parsed.error.issues[0]?.message ||
            "Please enter a valid 10–30 character UTR / Transaction Reference ID.",
        },
        { status: 400 }
      );
    }

    const submission = await prisma.submission.findFirst({
      where: { id: parsed.data.submissionId, authorUserId: session.sub },
      include: { payment: true },
    });

    if (!submission || !submission.payment) {
      return NextResponse.json(
        { success: false, message: "Payment session not found." },
        { status: 404 }
      );
    }

    if (submission.payment.razorpayOrderId !== parsed.data.orderId) {
      return NextResponse.json(
        { success: false, message: "Order ID mismatch." },
        { status: 400 }
      );
    }

    if (
      !submission.payment.expiresAt ||
      Date.now() > submission.payment.expiresAt.getTime()
    ) {
      return NextResponse.json(
        {
          success: false,
          expired: true,
          message:
            "Your 5-minute payment window has expired. Please start a new payment session.",
        },
        { status: 410 }
      );
    }

    const methodLabel = `GATEWAY_${parsed.data.channel}`;

    // Never auto-verify without cryptographic gateway signature; hold as PENDING until Admin/Bank verification
    await prisma.submissionPayment.update({
      where: { submissionId: submission.id },
      data: {
        paymentMethod: methodLabel,
        transactionRef: parsed.data.utrReference,
        receiptNotes: parsed.data.channelDetail
          ? `${parsed.data.channel} (${parsed.data.channelDetail})`
          : parsed.data.channel,
        paymentStatus: "PENDING",
        submittedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      verified: false,
      status: "PENDING",
      paymentId: parsed.data.utrReference,
      message: `UTR Reference ${parsed.data.utrReference} recorded! Your payment is PENDING verification by the Editorial Office.`,
    });
  } catch (error) {
    console.error("POST /api/user/payments/gateway/confirm error:", error);
    return NextResponse.json(
      { success: false, message: "Payment confirmation failed." },
      { status: 500 }
    );
  }
}
