import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { contactSchema } from "@backend/utils/validators";
import { checkRateLimit, getClientIp } from "@backend/utils/rate-limit";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit({
    key: `contact:${ip}`,
    maxRequests: 10,
    windowMs: 60 * 60 * 1000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        success: false,
        message: "Too many contact inquiries. Please try again later.",
      },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = await request.json();
    const parsed = contactSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Validation failed. Please check your inputs.",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const inquiry = await prisma.contactInquiry.create({
      data: parsed.data,
    });

    return NextResponse.json(
      {
        success: true,
        message:
          "Your inquiry has been received by the Editorial Office. We will respond within 24–48 hours.",
        id: inquiry.id,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/contact error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "An unexpected error occurred while submitting your inquiry.",
      },
      { status: 500 }
    );
  }
}
