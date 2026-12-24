import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { getUserSession } from "@backend/auth/user-auth";
import { userSubmitUtrSchema } from "@backend/utils/validators";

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
    const parsed = userSubmitUtrSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Please provide a valid UTR / Transaction Reference ID.",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const submission = await prisma.submission.findFirst({
      where: {
        id: parsed.data.submissionId,
        authorUserId: session.sub,
      },
    });

    if (!submission) {
      return NextResponse.json(
        { success: false, message: "Submission not found for your account." },
        { status: 404 }
      );
    }

    if (submission.status !== "ACCEPTED") {
      return NextResponse.json(
        {
          success: false,
          message: "APC payment is only enabled for ACCEPTED manuscripts.",
        },
        { status: 400 }
      );
    }

    const baseAmount = parsed.data.currency === "INR" ? 900 : 14;
    const doiAddon = parsed.data.includeDoi
      ? parsed.data.currency === "INR"
        ? 300
        : 5
      : 0;
    const totalAmount = baseAmount + doiAddon;

    const payment = await prisma.submissionPayment.upsert({
      where: { submissionId: submission.id },
      update: {
        currency: parsed.data.currency,
        amount: totalAmount,
        paymentMethod: parsed.data.paymentMethod,
        transactionRef: parsed.data.transactionRef,
        receiptNotes: parsed.data.receiptNotes || null,
        submittedAt: new Date(),
        paymentStatus: "PENDING",
      },
      create: {
        submissionId: submission.id,
        currency: parsed.data.currency,
        amount: totalAmount,
        paymentMethod: parsed.data.paymentMethod,
        transactionRef: parsed.data.transactionRef,
        receiptNotes: parsed.data.receiptNotes || null,
        submittedAt: new Date(),
        paymentStatus: "PENDING",
      },
    });

    return NextResponse.json(
      {
        success: true,
        message:
          "Payment reference submitted! The Editorial Office will verify your transaction within 24 hours.",
        payment: {
          id: payment.id,
          transactionRef: payment.transactionRef,
          amount: payment.amount.toString(),
          currency: payment.currency,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("POST /api/user/payments/submit-utr error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to record payment reference." },
      { status: 500 }
    );
  }
}
