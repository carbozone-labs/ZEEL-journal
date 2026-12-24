import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { getSessionUser } from "@backend/auth/auth";
import { getUserSession } from "@backend/auth/user-auth";
import { resolveAppMode } from "@backend/utils/app-mode";
import {
  isOrcidOAuthConfigured,
  isValidOrcidId,
  normalizeOrcidId,
} from "@backend/integrations/orcid";

const manualOrcidSchema = z.object({
  portal: z.enum(["author", "staff"]).optional(),
  orcidId: z.string().trim().min(19).max(64),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const portal = searchParams.get("portal") === "staff" ? "staff" : "author";

  // Staff ORCID linking does not exist on the public service.
  if (portal === "staff" && resolveAppMode(request.headers).mode === "public") {
    return new NextResponse(null, { status: 404 });
  }

  const actor =
    portal === "staff" ? await getSessionUser() : await getUserSession();
  if (!actor) {
    return NextResponse.json(
      { success: false, message: "Authentication required to link ORCID." },
      { status: 401 }
    );
  }

  if (!isOrcidOAuthConfigured()) {
    return NextResponse.json({
      success: true,
      oauthConfigured: false,
      mode: "MANUAL_CHECKSUM_VERIFICATION",
      message:
        "ORCID OAuth credentials are not configured. Use POST /api/auth/orcid with a valid 16-digit ORCID iD (ISO 7064 checksum verified).",
    });
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bjddjournal.org";
  const redirectUri = `${siteUrl}/api/auth/orcid/callback`;
  const state = crypto.randomBytes(24).toString("hex");

  const authorizeUrl = new URL("https://orcid.org/oauth/authorize");
  authorizeUrl.searchParams.set("client_id", process.env.ORCID_CLIENT_ID!);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("scope", "/authenticate");
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("state", `${portal}:${state}`);

  const res = NextResponse.redirect(authorizeUrl.toString());
  res.cookies.set("bjdd_orcid_state", `${portal}:${state}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/",
  });
  return res;
}

export async function POST(request: Request) {
  const parsed = manualOrcidSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Provide a valid ORCID iD." },
      { status: 400 }
    );
  }

  const normalized = normalizeOrcidId(parsed.data.orcidId);
  if (!isValidOrcidId(normalized)) {
    return NextResponse.json(
      {
        success: false,
        message:
          "Invalid ORCID iD format or ISO 7064 checksum (expected e.g. 0000-0002-1825-0097).",
      },
      { status: 422 }
    );
  }

  const portal = parsed.data.portal ?? "author";
  if (portal === "staff" && resolveAppMode(request.headers).mode === "public") {
    return new NextResponse(null, { status: 404 });
  }
  if (portal === "staff") {
    const staff = await getSessionUser();
    if (!staff) {
      return NextResponse.json(
        { success: false, message: "Staff authentication required." },
        { status: 401 }
      );
    }
    await prisma.user.update({
      where: { id: staff.sub },
      data: {
        orcidId: normalized,
        orcidUrl: `https://orcid.org/${normalized}`,
        orcidVerifiedAt: new Date(),
      },
    });
    return NextResponse.json({
      success: true,
      portal: "staff",
      orcidId: normalized,
      verificationMode: "CHECKSUM",
    });
  }

  const author = await getUserSession();
  if (!author) {
    return NextResponse.json(
      { success: false, message: "Author authentication required." },
      { status: 401 }
    );
  }
  await prisma.authorUser.update({
    where: { id: author.sub },
    data: {
      orcidId: normalized,
      orcidVerifiedAt: new Date(),
    },
  });

  return NextResponse.json({
    success: true,
    portal: "author",
    orcidId: normalized,
    verificationMode: "CHECKSUM",
  });
}
