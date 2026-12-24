import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { adminLoginSchema } from "@backend/utils/validators";
import {
  adminAuth,
  forwardSetCookies,
  syncCredentialAccount,
} from "@backend/auth/better-auth";
import {
  clearRateLimit,
  getClientIp,
  isLockedOut,
  recordFailedAttempt,
} from "@backend/utils/rate-limit";

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_FAILURES = 5;

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const lockKey = `admin-login-fail:${ip}`;
  const lockStatus = isLockedOut(lockKey, MAX_LOGIN_FAILURES, LOGIN_WINDOW_MS);

  if (lockStatus.locked) {
    return NextResponse.json(
      {
        success: false,
        message: `Too many failed login attempts. Try again in ${Math.ceil(
          lockStatus.retryAfterSeconds / 60
        )} minute(s).`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(lockStatus.retryAfterSeconds) },
      }
    );
  }

  try {
    const body = await request.json();
    const parsed = adminLoginSchema.safeParse(body);

    if (!parsed.success) {
      recordFailedAttempt(lockKey, LOGIN_WINDOW_MS);
      return NextResponse.json(
        { success: false, message: "Invalid email or password format." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
    });

    if (!user || !user.isActive) {
      recordFailedAttempt(lockKey, LOGIN_WINDOW_MS);
      return NextResponse.json(
        { success: false, message: "Invalid credentials." },
        { status: 401 }
      );
    }

    const validPassword = await bcrypt.compare(
      parsed.data.password,
      user.passwordHash
    );
    if (!validPassword) {
      recordFailedAttempt(lockKey, LOGIN_WINDOW_MS);
      return NextResponse.json(
        { success: false, message: "Invalid credentials." },
        { status: 401 }
      );
    }

    clearRateLimit(lockKey);

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await syncCredentialAccount({
      id: user.id,
      email: user.email,
      name: user.fullName,
      passwordHash: user.passwordHash,
      role: user.role,
      portal: "admin",
    });

    const authResponse = await adminAuth.api.signInEmail({
      body: { email: user.email, password: parsed.data.password },
      asResponse: true,
    });

    const response = NextResponse.json(
      {
        success: true,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
        },
      },
      { status: 200 }
    );

    forwardSetCookies(authResponse, response);

    return response;
  } catch (error) {
    console.error("POST /api/admin/login error:", error);
    return NextResponse.json(
      { success: false, message: "Authentication failed." },
      { status: 500 }
    );
  }
}
