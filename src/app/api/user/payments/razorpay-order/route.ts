import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { getUserSession } from "@backend/auth/user-auth";

const orderReqSchema = z.object({
  submissionId: z.string().uuid(),
  currency: z.enum(["INR", "USD"]),
  includeDoi: z.boolean().default(false),
});

export async function POST(request: Request) {
  const session = await getUserSession();
  if (!session) {
    return NextResponse.json(
      { success: false, message: "Author authentication required." },
      { status: 401 }
    );
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return NextResponse.json(
      {
        success: false,
        configured: false,
        message: "Online gateway not configured; please use UPI / Bank Transfer.",
      },
      { status: 200 }
    );
  }

  try {
    const body = await request.json();
    const parsed = orderReqSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Invalid order request." },
        { status: 400 }
      );
    }

    const submission = await prisma.submission.findFirst({
      where: { id: parsed.data.submissionId, authorUserId: session.sub },
    });

    if (!submission || submission.status !== "ACCEPTED") {
      return NextResponse.json(
        { success: false, message: "Accepted submission not found." },
        { status: 404 }
      );
    }

    const base = parsed.data.currency === "INR" ? 900 : 14;
    const addon = parsed.data.includeDoi
      ? parsed.data.currency === "INR"
        ? 300
        : 5
      : 0;
    const total = base + addon;
    const amountMinorUnits = total * 100;

    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountMinorUnits,
        currency: parsed.data.currency,
        receipt: submission.paperId,
      }),
    });

    if (!rzpRes.ok) {
      throw new Error(`Razorpay order error: ${rzpRes.status}`);
    }

    const order = (await rzpRes.json()) as { id: string; amount: number; currency: string };

    await prisma.submissionPayment.upsert({
      where: { submissionId: submission.id },
      update: {
        currency: parsed.data.currency,
        amount: total,
        paymentMethod: "RAZORPAY",
        razorpayOrderId: order.id,
      },
      create: {
        submissionId: submission.id,
        currency: parsed.data.currency,
        amount: total,
        paymentMethod: "RAZORPAY",
        razorpayOrderId: order.id,
        paymentStatus: "PENDING",
      },
    });

    return NextResponse.json({
      success: true,
      configured: true,
      keyId,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
    });
  } catch (error) {
    console.error("POST /api/user/payments/razorpay-order error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to create Razorpay order." },
      { status: 500 }
    );
  }
}
