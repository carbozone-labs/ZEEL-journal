import crypto from "crypto";
import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { getUserSession } from "@backend/auth/user-auth";

const createSessionSchema = z.object({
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

  try {
    const body = await request.json();
    const parsed = createSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Invalid payment session request." },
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
    const amountMinor = total * 100;

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (keyId && keySecret) {
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${authHeader}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: amountMinor,
          currency: parsed.data.currency,
          receipt: submission.paperId,
        }),
      });

      if (!rzpRes.ok) {
        throw new Error(`Razorpay API error: ${rzpRes.status}`);
      }

      const order = (await rzpRes.json()) as {
        id: string;
        amount: number;
        currency: string;
      };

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
        mode: "razorpay",
        keyId,
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
      });
    }

    // Built-in Gateway Checkout Session with strict 5-minute window
    const orderId = `gw_ord_${crypto.randomBytes(6).toString("hex")}`;
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    const upiId = process.env.NEXT_PUBLIC_UPI_ID || "eagleleappub@upi";
    const upiUri = `upi://pay?pa=${encodeURIComponent(
      upiId
    )}&pn=${encodeURIComponent("Eagle Leap Publication")}&am=${
      parsed.data.currency === "INR" ? total : 1200
    }&cu=INR&tn=${encodeURIComponent(`APC ${submission.paperId}`)}`;

    const upiQrDataUrl = await QRCode.toDataURL(upiUri, {
      width: 220,
      margin: 1,
      color: { dark: "#0F2942", light: "#FFFFFF" },
    });

    await prisma.submissionPayment.upsert({
      where: { submissionId: submission.id },
      update: {
        currency: parsed.data.currency,
        amount: total,
        paymentMethod: "UPI_QR_GATEWAY",
        razorpayOrderId: orderId,
        expiresAt,
      },
      create: {
        submissionId: submission.id,
        currency: parsed.data.currency,
        amount: total,
        paymentMethod: "UPI_QR_GATEWAY",
        razorpayOrderId: orderId,
        expiresAt,
        paymentStatus: "PENDING",
      },
    });

    return NextResponse.json({
      success: true,
      mode: "sandbox_gateway",
      orderId,
      amount: total,
      currency: parsed.data.currency,
      expiresAt: expiresAt.toISOString(),
      windowSeconds: 300,
      upiId,
      upiUri,
      upiQrDataUrl,
    });
  } catch (error) {
    console.error("POST /api/user/payments/gateway/create-session error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to initialize payment gateway." },
      { status: 500 }
    );
  }
}
