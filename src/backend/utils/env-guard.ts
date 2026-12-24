const REQUIRED_PROD_ENV_KEYS = [
  "DATABASE_URL",
  "DIRECT_URL",
  "BETTER_AUTH_SECRET",
  "USER_JWT_SECRET",
  "RESEND_API_KEY",
] as const;

export interface EnvReadiness {
  ready: boolean;
  missingKeys: string[];
}

export function getProductionEnvReadiness(): EnvReadiness {
  const missing: string[] = [];

  for (const key of REQUIRED_PROD_ENV_KEYS) {
    if (!process.env[key]?.trim()) {
      missing.push(key);
    }
  }

  if (
    !process.env.ADMIN_JWT_SECRET?.trim() &&
    !process.env.JWT_SECRET?.trim()
  ) {
    missing.push("ADMIN_JWT_SECRET|JWT_SECRET");
  }

  const hasSupabaseStorage = Boolean(
    (process.env.SUPABASE_URL?.trim() || process.env.S3_ENDPOINT?.trim()) &&
      (process.env.S3_ACCESS_KEY_ID?.trim() || process.env.SUPABASE_S3_ACCESS_KEY_ID?.trim()) &&
      (process.env.S3_SECRET_ACCESS_KEY?.trim() || process.env.SUPABASE_S3_SECRET_ACCESS_KEY?.trim())
  );

  const hasR2Storage = Boolean(
    process.env.R2_ACCOUNT_ID?.trim() &&
      process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim() &&
      process.env.R2_PRIVATE_BUCKET?.trim() &&
      process.env.R2_PUBLIC_BUCKET?.trim()
  );

  if (!hasSupabaseStorage && !hasR2Storage) {
    missing.push("SUPABASE_URL+S3_ACCESS_KEY_ID+S3_SECRET_ACCESS_KEY (or R2_*)");
  }

  return {
    ready: missing.length === 0,
    missingKeys: missing,
  };
}

export function assertProductionEnvReady(): void {
  if (process.env.NODE_ENV !== "production") return;
  const { ready, missingKeys } = getProductionEnvReadiness();
  if (!ready) {
    throw new Error(
      `FATAL: Missing required production environment variables: ${missingKeys.join(", ")}`
    );
  }
}
