import { HeadBucketCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { getR2Config, getS3Client } from "@backend/integrations/storage";
import { getProductionEnvReadiness } from "@backend/utils/env-guard";

export const dynamic = "force-dynamic";

export async function GET() {
  let dbStatus: "ok" | "error" = "error";
  let dbLatencyMs: number | null = null;
  let storageStatus: "ok" | "local-fallback" | "error" = "local-fallback";

  const dbStart = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbStatus = "ok";
    dbLatencyMs = Date.now() - dbStart;
  } catch {
    dbStatus = "error";
  }

  const s3 = getS3Client();
  const { privateBucket, publicBucket } = getR2Config();
  if (s3 && (privateBucket || publicBucket)) {
    try {
      await s3.send(
        new HeadBucketCommand({ Bucket: privateBucket || publicBucket })
      );
      storageStatus = "ok";
    } catch {
      storageStatus = "error";
    }
  } else if (process.env.NODE_ENV === "production") {
    storageStatus = "error";
  }

  const envReadiness = getProductionEnvReadiness();
  const healthy =
    dbStatus === "ok" &&
    storageStatus !== "error" &&
    (process.env.NODE_ENV !== "production" || envReadiness.ready);

  return NextResponse.json(
    {
      status: healthy ? "healthy" : "degraded",
      database: dbStatus,
      dbLatencyMs,
      storage: storageStatus,
      envReady: envReadiness.ready,
      missingEnvKeys:
        process.env.NODE_ENV === "production" ? envReadiness.missingKeys : [],
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 }
  );
}
