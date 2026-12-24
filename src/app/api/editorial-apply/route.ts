import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { editorialApplySchema } from "@backend/utils/validators";
import { checkRateLimit, getClientIp } from "@backend/utils/rate-limit";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit({
    key: `editorial-apply:${ip}`,
    maxRequests: 5,
    windowMs: 60 * 60 * 1000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        success: false,
        message: "Too many applications submitted. Please try again later.",
      },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = await request.json();
    const parsed = editorialApplySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Please review the highlighted fields.",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const created = await prisma.editorialApplication.create({
      data: {
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        designation: parsed.data.designation,
        institution: parsed.data.institution,
        specialization: parsed.data.specialization,
        orcidOrScholarUrl: parsed.data.orcidOrScholarUrl || null,
        message: parsed.data.message,
      },
    });

    return NextResponse.json(
      {
        success: true,
        id: created.id,
        message:
          "Your Editorial Board application has been received. The Editor-in-Chief will review your credentials.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/editorial-apply error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Unable to submit application at this time.",
      },
      { status: 500 }
    );
  }
}
