import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { getSessionUser } from "@backend/auth/auth";
import { getUserSession } from "@backend/auth/user-auth";
import { resolveAppMode } from "@backend/utils/app-mode";
import { isOrcidOAuthConfigured, isValidOrcidId } from "@backend/integrations/orcid";

export async function GET(request: NextRequest) {
  if (!isOrcidOAuthConfigured()) {
    return NextResponse.json(
      { success: false, message: "ORCID OAuth is not configured." },
      { status: 503 }
    );
  }

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const expectedState = request.cookies.get("bjdd_orcid_state")?.value;

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.json(
      { success: false, message: "Invalid or expired ORCID OAuth state." },
      { status: 400 }
    );
  }

  const portal = state.startsWith("staff:") ? "staff" : "author";
  if (portal === "staff" && resolveAppMode(request.headers).mode === "public") {
    return new NextResponse(null, { status: 404 });
  }
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bjddjournal.org";

  const tokenRes = await fetch("https://orcid.org/oauth/token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: process.env.ORCID_CLIENT_ID!,
      client_secret: process.env.ORCID_CLIENT_SECRET!,
      grant_type: "authorization_code",
      code,
      redirect_uri: `${siteUrl}/api/auth/orcid/callback`,
    }),
  });

  const tokenData = (await tokenRes.json().catch(() => null)) as {
    orcid?: string;
  } | null;

  if (!tokenRes.ok || !tokenData?.orcid || !isValidOrcidId(tokenData.orcid)) {
    return NextResponse.json(
      { success: false, message: "ORCID token exchange failed." },
      { status: 502 }
    );
  }

  if (portal === "staff") {
    const staff = await getSessionUser();
    if (!staff) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    await prisma.user.update({
      where: { id: staff.sub },
      data: {
        orcidId: tokenData.orcid,
        orcidUrl: `https://orcid.org/${tokenData.orcid}`,
        orcidVerifiedAt: new Date(),
      },
    });
    const res = NextResponse.redirect(new URL("/admin", request.url));
    res.cookies.delete("bjdd_orcid_state");
    return res;
  }

  const author = await getUserSession();
  if (!author) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  await prisma.authorUser.update({
    where: { id: author.sub },
    data: {
      orcidId: tokenData.orcid,
      orcidVerifiedAt: new Date(),
    },
  });

  const res = NextResponse.redirect(new URL("/dashboard", request.url));
  res.cookies.delete("bjdd_orcid_state");
  return res;
}
