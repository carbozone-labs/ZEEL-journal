import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
export const R2_SIGNED_URL_TTL_SECONDS = 15 * 60; // 15 minutes

export type AllowedDocType = "doc" | "docx" | "pdf";

const MIME_BY_TYPE: Record<AllowedDocType, string> = {
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pdf: "application/pdf",
};

function hasPrefix(buffer: Buffer, signature: number[]): boolean {
  if (buffer.length < signature.length) return false;
  for (let i = 0; i < signature.length; i++) {
    if (buffer[i] !== signature[i]) return false;
  }
  return true;
}

export function verifyFileMagicBytes(
  buffer: Buffer,
  fileName: string,
  allowedTypes: AllowedDocType[]
): { valid: true; detectedType: AllowedDocType } | { valid: false; error: string } {
  const ext = path
    .extname(fileName)
    .toLowerCase()
    .replace(".", "") as AllowedDocType;

  if (!allowedTypes.includes(ext)) {
    return {
      valid: false,
      error: `Invalid file extension ".${ext || "unknown"}". Allowed: ${allowedTypes
        .map((t) => `.${t}`)
        .join(", ")}.`,
    };
  }

  if (buffer.length === 0 || buffer.length > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: "File must be non-empty and at most 10 MB.",
    };
  }

  if (ext === "pdf") {
    const isPdf = hasPrefix(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d]);
    if (!isPdf) {
      return {
        valid: false,
        error: "File content does not match a valid PDF signature.",
      };
    }
    return { valid: true, detectedType: "pdf" };
  }

  if (ext === "docx") {
    const isZip =
      hasPrefix(buffer, [0x50, 0x4b, 0x03, 0x04]) ||
      hasPrefix(buffer, [0x50, 0x4b, 0x05, 0x06]);
    if (!isZip) {
      return {
        valid: false,
        error: "File content does not match a valid DOCX archive.",
      };
    }
    return { valid: true, detectedType: "docx" };
  }

  if (ext === "doc") {
    const isOle2 = hasPrefix(
      buffer,
      [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]
    );
    if (!isOle2) {
      return {
        valid: false,
        error: "File content does not match a valid DOC binary.",
      };
    }
    return { valid: true, detectedType: "doc" };
  }

  return { valid: false, error: "Unsupported file format." };
}

/**
 * Unified Storage Config:
 * Supports Supabase Storage (S3-compatible, no credit card needed) as primary,
 * with fallback to generic S3 / Cloudflare R2 env vars.
 */
export function getStorageConfig() {
  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "") || "";
  const supabaseEndpoint = supabaseUrl ? `${supabaseUrl}/storage/v1/s3` : undefined;

  const accountId = process.env.R2_ACCOUNT_ID;
  const endpoint =
    process.env.S3_ENDPOINT ||
    supabaseEndpoint ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : undefined);

  const region = process.env.S3_REGION || process.env.SUPABASE_STORAGE_REGION || "ap-south-1";

  const accessKeyId =
    process.env.S3_ACCESS_KEY_ID ||
    process.env.SUPABASE_S3_ACCESS_KEY_ID ||
    process.env.R2_ACCESS_KEY_ID;

  const secretAccessKey =
    process.env.S3_SECRET_ACCESS_KEY ||
    process.env.SUPABASE_S3_SECRET_ACCESS_KEY ||
    process.env.R2_SECRET_ACCESS_KEY;

  const privateBucket =
    process.env.SUPABASE_PRIVATE_BUCKET ||
    process.env.R2_PRIVATE_BUCKET ||
    process.env.S3_BUCKET ||
    "bjdd-private";

  const publicBucket =
    process.env.SUPABASE_PUBLIC_BUCKET ||
    process.env.R2_PUBLIC_BUCKET ||
    process.env.S3_BUCKET ||
    "bjdd-public";

  const publicBaseUrl =
    process.env.SUPABASE_PUBLIC_BASE_URL ||
    (supabaseUrl && publicBucket
      ? `${supabaseUrl}/storage/v1/object/public/${publicBucket}`
      : "") ||
    process.env.R2_PUBLIC_BASE_URL ||
    "";

  const provider = process.env.SUPABASE_URL || process.env.SUPABASE_S3_ACCESS_KEY_ID
    ? "supabase"
    : accountId
      ? "r2"
      : endpoint
        ? "s3"
        : "local";

  return {
    provider,
    accountId,
    accessKeyId,
    secretAccessKey,
    privateBucket,
    publicBucket,
    publicBaseUrl,
    endpoint,
    region,
  };
}

// Keep alias so existing imports (health check, tests, settings) keep working seamlessly
export const getR2Config = getStorageConfig;

export function getS3Client(): S3Client | null {
  const cfg = getStorageConfig();
  if (!cfg.accessKeyId || !cfg.secretAccessKey || !cfg.endpoint) {
    return null;
  }

  return new S3Client({
    region: cfg.region,
    endpoint: cfg.endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });
}

export async function uploadPrivateBuffer(params: {
  buffer: Buffer;
  objectKey: string;
  contentType: string;
}): Promise<{ key: string; url: string }> {
  const s3 = getS3Client();
  const { privateBucket } = getStorageConfig();

  if (s3 && privateBucket) {
    await s3.send(
      new PutObjectCommand({
        Bucket: privateBucket,
        Key: params.objectKey,
        Body: params.buffer,
        ContentType: params.contentType,
      })
    );
    return {
      key: params.objectKey,
      url: `s3://${privateBucket}/${params.objectKey}`,
    };
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Storage is not configured in production. Set SUPABASE_URL, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, and SUPABASE_PRIVATE_BUCKET (or S3/R2 equivalents)."
    );
  }

  const localTarget = path.join(
    process.cwd(),
    "uploads",
    "private",
    params.objectKey
  );
  await fs.mkdir(path.dirname(localTarget), { recursive: true });
  await fs.writeFile(localTarget, params.buffer);

  return {
    key: params.objectKey,
    url: `/uploads/private/${params.objectKey.replace(/^\/+/, "")}`,
  };
}

export async function uploadPrivateFile(params: {
  file: File;
  folder: "manuscripts" | "plagiarism-reports" | "ai-reports";
  allowedTypes: AllowedDocType[];
}): Promise<{ key: string; url: string }> {
  const arrayBuffer = await params.file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const verification = verifyFileMagicBytes(
    buffer,
    params.file.name,
    params.allowedTypes
  );

  if (!verification.valid) {
    throw new Error(verification.error);
  }

  const year = new Date().getUTCFullYear();
  const safeBase = path
    .basename(params.file.name, path.extname(params.file.name))
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 48);
  const uniqueName = `${crypto.randomUUID()}-${safeBase}.${verification.detectedType}`;
  const objectKey = `${params.folder}/${year}/${uniqueName}`;

  const s3 = getS3Client();
  const { privateBucket } = getStorageConfig();

  if (s3 && privateBucket) {
    await s3.send(
      new PutObjectCommand({
        Bucket: privateBucket,
        Key: objectKey,
        Body: buffer,
        ContentType: MIME_BY_TYPE[verification.detectedType],
      })
    );

    return {
      key: objectKey,
      url: `s3://${privateBucket}/${objectKey}`,
    };
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Storage is not configured in production. Set Supabase Storage S3 credentials in your environment variables."
    );
  }

  const localRoot = path.join(
    process.cwd(),
    "uploads",
    "private",
    params.folder,
    String(year)
  );
  await fs.mkdir(localRoot, { recursive: true });
  await fs.writeFile(path.join(localRoot, uniqueName), buffer);

  return {
    key: objectKey,
    url: `/uploads/private/${objectKey}`,
  };
}

export async function uploadPublicPublishedPdf(
  file: File,
  paperId: string
): Promise<string> {
  const buffer = Buffer.from(await file.arrayBuffer());
  const verification = verifyFileMagicBytes(buffer, file.name, ["pdf"]);
  if (!verification.valid) {
    throw new Error(verification.error);
  }

  const year = new Date().getUTCFullYear();
  const safeName = `${paperId.replace(/[^a-zA-Z0-9_-]/g, "_")}-${Date.now()}.pdf`;
  const objectKey = `published-articles/${year}/${safeName}`;

  const s3 = getS3Client();
  const { publicBucket, publicBaseUrl } = getStorageConfig();

  if (s3 && publicBucket) {
    await s3.send(
      new PutObjectCommand({
        Bucket: publicBucket,
        Key: objectKey,
        Body: buffer,
        ContentType: MIME_BY_TYPE.pdf,
      })
    );
    if (publicBaseUrl) {
      return `${publicBaseUrl.replace(/\/$/, "")}/${objectKey}`;
    }
    return `s3://${publicBucket}/${objectKey}`;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Public storage is not configured in production. Set Supabase Storage S3 credentials in your environment variables."
    );
  }

  const publicDir = path.join(
    process.cwd(),
    "public",
    "published-articles",
    String(year)
  );
  await fs.mkdir(publicDir, { recursive: true });
  await fs.writeFile(path.join(publicDir, safeName), buffer);
  return `/published-articles/${year}/${safeName}`;
}

export async function uploadPublicAsset(params: {
  buffer: Buffer;
  objectKey: string;
  contentType: string;
}): Promise<string> {
  const s3 = getS3Client();
  const { publicBucket, publicBaseUrl } = getStorageConfig();

  if (s3 && publicBucket) {
    await s3.send(
      new PutObjectCommand({
        Bucket: publicBucket,
        Key: params.objectKey,
        Body: params.buffer,
        ContentType: params.contentType,
      })
    );
    if (publicBaseUrl) {
      return `${publicBaseUrl.replace(/\/$/, "")}/${params.objectKey}`;
    }
    return `s3://${publicBucket}/${params.objectKey}`;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Public storage is not configured in production. Set Supabase Storage S3 credentials."
    );
  }

  const targetPath = path.join(process.cwd(), "public", params.objectKey);
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, params.buffer);
  return `/${params.objectKey.replace(/^\/+/, "")}`;
}

export async function resolvePrivateFileDownload(storedUrl: string): Promise<
  | { mode: "redirect"; url: string }
  | { mode: "buffer"; buffer: Buffer; filename: string; contentType: string }
> {
  if (
    storedUrl.startsWith("s3://") ||
    storedUrl.startsWith("r2-private://") ||
    storedUrl.startsWith("r2-public://") ||
    storedUrl.startsWith("supabase://")
  ) {
    const withoutScheme = storedUrl.replace(
      /^(s3|r2-private|r2-public|supabase):\/\//,
      ""
    );
    const slashIdx = withoutScheme.indexOf("/");
    const bucket = withoutScheme.slice(0, slashIdx);
    const key = withoutScheme.slice(slashIdx + 1);
    const s3 = getS3Client();
    if (!s3) {
      throw new Error("Storage S3 client not configured to read bucket object.");
    }
    const signed = await getSignedUrl(
      s3,
      new GetObjectCommand({ Bucket: bucket, Key: key }),
      { expiresIn: R2_SIGNED_URL_TTL_SECONDS }
    );
    return { mode: "redirect", url: signed };
  }

  const cleanRelative = storedUrl.replace(/^\/+/, "");
  if (!cleanRelative.startsWith("uploads/private/")) {
    throw new Error("Invalid private file path.");
  }

  const baseDir = path.resolve(process.cwd(), "uploads", "private");
  const resolved = path.resolve(process.cwd(), cleanRelative);
  if (!resolved.startsWith(baseDir)) {
    throw new Error("Path traversal detected.");
  }

  const buffer = await fs.readFile(resolved);
  const ext = path
    .extname(resolved)
    .toLowerCase()
    .replace(".", "") as AllowedDocType;
  return {
    mode: "buffer",
    buffer,
    filename: path.basename(resolved),
    contentType: MIME_BY_TYPE[ext] || "application/octet-stream",
  };
}
