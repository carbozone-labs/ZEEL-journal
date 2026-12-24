import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { USER_COOKIE_NAME } from "@backend/auth/user-auth";
import { authorAuth, forwardSetCookies } from "@backend/auth/better-auth";

export async function POST() {
  const response = NextResponse.json({ success: true }, { status: 200 });

  try {
    const hdrs = await headers();
    const authRes = await authorAuth.api.signOut({
      headers: hdrs,
      asResponse: true,
    });
    forwardSetCookies(authRes, response);
  } catch {
    // Ignore if no Better Auth session was active
  }

  response.cookies.set(USER_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
