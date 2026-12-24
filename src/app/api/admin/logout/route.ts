import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@backend/auth/auth";
import { adminAuth, forwardSetCookies } from "@backend/auth/better-auth";

export async function POST() {
  const response = NextResponse.json({ success: true }, { status: 200 });

  try {
    const hdrs = await headers();
    const authRes = await adminAuth.api.signOut({
      headers: hdrs,
      asResponse: true,
    });
    forwardSetCookies(authRes, response);
  } catch {
    // Ignore if no Better Auth session was active
  }

  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
