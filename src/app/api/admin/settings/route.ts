import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { HeadBucketCommand } from "@aws-sdk/client-s3";
import { z } from "zod";
import { prisma } from "@backend/utils/prisma";
import { requirePermission } from "@backend/auth/rbac";
import { getR2Config, getS3Client } from "@backend/integrations/storage";

const updateSettingSchema = z.object({
  key: z.string().trim().min(2).max(100),
  value: z.string().trim().max(4000),
  description: z.string().trim().max(300).optional(),
});

async function getProviderHealth() {
  let database: "ok" | "error" = "error";
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = "ok";
  } catch {
    database = "error";
  }

  let r2: "configured" | "unconfigured" | "error" = "unconfigured";
  const s3 = getS3Client();
  const { privateBucket, publicBucket } = getR2Config();
  if (s3 && (privateBucket || publicBucket)) {
    try {
      await s3.send(
        new HeadBucketCommand({ Bucket: privateBucket || publicBucket })
      );
      r2 = "configured";
    } catch {
      r2 = "error";
    }
  }

  const resend = process.env.RESEND_API_KEY ? "configured" : "unconfigured";
  const razorpay =
    process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
      ? "configured"
      : "unconfigured";
  const crossref =
    process.env.CROSSREF_USERNAME && process.env.CROSSREF_PASSWORD
      ? "configured"
      : "unconfigured";
  const zenodo = process.env.ZENODO_ACCESS_TOKEN
    ? "configured"
    : "unconfigured";
  const orcid =
    process.env.ORCID_CLIENT_ID && process.env.ORCID_CLIENT_SECRET
      ? "configured"
      : "unconfigured";

  return { database, r2, resend, razorpay, crossref, zenodo, orcid };
}

export async function GET() {
  const auth = await requirePermission("SETTINGS_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const [settings, health] = await Promise.all([
    prisma.journalSetting.findMany({ orderBy: { key: "asc" } }),
    getProviderHealth(),
  ]);

  return NextResponse.json({ success: true, settings, health });
}

export async function PATCH(request: Request) {
  const auth = await requirePermission("SETTINGS_MANAGE");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json();
  const parsed = updateSettingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Invalid setting payload." },
      { status: 400 }
    );
  }

  const setting = await prisma.$transaction(async (tx) => {
    const rec = await tx.journalSetting.upsert({
      where: { key: parsed.data.key },
      update: {
        value: parsed.data.value,
        ...(parsed.data.description !== undefined
          ? { description: parsed.data.description }
          : {}),
      },
      create: {
        key: parsed.data.key,
        value: parsed.data.value,
        description: parsed.data.description ?? null,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: auth.user.sub,
        entityType: "SETTINGS",
        entityId: rec.id,
        action: "UPDATE_JOURNAL_SETTING",
        details: { key: parsed.data.key, value: parsed.data.value },
      },
    });

    return rec;
  });

  revalidatePath("/");
  revalidatePath("/about");
  revalidatePath("/contact");
  return NextResponse.json({ success: true, setting });
}
