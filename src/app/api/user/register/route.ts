import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { userRegisterSchema } from "@backend/utils/validators";
import {
  authorAuth,
  forwardSetCookies,
  syncCredentialAccount,
} from "@backend/auth/better-auth";
import { checkRateLimit, getClientIp } from "@backend/utils/rate-limit";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit({
    key: `user-register:${ip}`,
    maxRequests: 10,
    windowMs: 60 * 60 * 1000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, message: "Too many registration attempts." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = await request.json();
    const parsed = userRegisterSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Please check your registration details.",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.authorUser.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        {
          success: false,
          message: "An author account with this email already exists.",
        },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const created = await prisma.authorUser.create({
      data: {
        fullName: parsed.data.fullName,
        email,
        passwordHash,
        mobile: parsed.data.mobile || null,
        designation: parsed.data.designation || null,
        institution: parsed.data.institution || null,
      },
    });

    await syncCredentialAccount({
      id: created.id,
      email: created.email,
      name: created.fullName,
      passwordHash,
      role: "AUTHOR",
      portal: "author",
    });

    const authResponse = await authorAuth.api.signInEmail({
      body: { email: created.email, password: parsed.data.password },
      asResponse: true,
    });

    const response = NextResponse.json(
      {
        success: true,
        user: {
          id: created.id,
          email: created.email,
          fullName: created.fullName,
        },
      },
      { status: 201 }
    );

    forwardSetCookies(authResponse, response);

    return response;
  } catch (error) {
    console.error("POST /api/user/register error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to create author account." },
      { status: 500 }
    );
  }
}
