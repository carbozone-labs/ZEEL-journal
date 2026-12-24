const REQUIRED_PROD_ENV_KEYS = [
  "DATABASE_URL",
  "DIRECT_URL",
  "BETTER_AUTH_SECRET",
  "USER_JWT_SECRET",
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_PRIVATE_BUCKET",
  "R2_PUBLIC_BUCKET",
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
