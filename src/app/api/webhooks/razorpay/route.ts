import { NextResponse } from "next/server";
import {
  processRazorpayWebhookEvent,
  verifyRazorpayWebhookSignature,
} from "@backend/services/finance";

export async function POST(request: Request) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "Webhook secret not configured." },
      { status: 401 }
    );
  }

  const signature = request.headers.get("x-razorpay-signature") || "";
  const rawBody = await request.text();

  if (!verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  try {
    const event = JSON.parse(rawBody) as {
      event?: string;
      [key: string]: unknown;
    };
    const eventId =
      request.headers.get("x-razorpay-event-id") ||
      `${event.event || "unknown"}-${Date.now()}`;

    const result = await processRazorpayWebhookEvent({
      eventId,
      eventType: event.event || "unknown",
      payload: event,
    });

    return NextResponse.json(
      { received: true, deduplicated: result.deduplicated },
      { status: 200 }
    );
  } catch (error) {
    console.error("POST /api/webhooks/razorpay error:", error);
    return NextResponse.json({ error: "Webhook error" }, { status: 400 });
  }
}
