import { NextResponse } from "next/server";
import { createCaptchaChallenge } from "@backend/integrations/captcha";

export const dynamic = "force-dynamic";

export async function GET() {
  const challenge = createCaptchaChallenge();
  return NextResponse.json(challenge, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
