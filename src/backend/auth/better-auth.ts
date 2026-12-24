import bcrypt from "bcryptjs";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@backend/utils/prisma";

const MIN_SECRET_LENGTH = 32;

const globalForBetterAuth = globalThis as unknown as {
  devBetterAuthSecret?: string;
};

export function getBetterAuthSecret(): string {
  const secret =
    process.env.BETTER_AUTH_SECRET ||
    process.env.ADMIN_JWT_SECRET ||
    process.env.USER_JWT_SECRET ||
    process.env.JWT_SECRET;

  // `next build` evaluates this module while collecting page data. Runtime
  // secrets are not needed to compile the app, so use a throwaway value for
  // that phase only. Real requests still require a proper secret below.
  if (
    process.env.NEXT_PHASE === "phase-production-build" &&
    (!secret || secret.length < MIN_SECRET_LENGTH)
  ) {
    return "build-phase-placeholder-secret-not-used-at-runtime";
  }

  if (process.env.NODE_ENV === "production") {
    if (!secret || secret.length < MIN_SECRET_LENGTH) {
      throw new Error(
        "Security configuration error: BETTER_AUTH_SECRET (or JWT_SECRET) must be set and at least 32 characters in production."
      );
    }
    return secret;
  }

  if (secret) {
    if (secret.length < MIN_SECRET_LENGTH) {
      throw new Error(
        "Security configuration error: BETTER_AUTH_SECRET must be at least 32 characters."
      );
    }
    return secret;
  }

  if (!globalForBetterAuth.devBetterAuthSecret) {
    const bytes = new Uint8Array(32);
    globalThis.crypto.getRandomValues(bytes);
    globalForBetterAuth.devBetterAuthSecret = Array.from(bytes, (b) =>
      b.toString(16).padStart(2, "0")
    ).join("");
  }
  return globalForBetterAuth.devBetterAuthSecret;
}

function getBetterAuthBaseUrl(): string {
  const isAdminMode = (process.env.APP_MODE || "").trim().toLowerCase() === "admin";
  return (
    process.env.BETTER_AUTH_URL ||
    (isAdminMode ? process.env.ADMIN_APP_URL : process.env.NEXT_PUBLIC_SITE_URL) ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    // Netlify-provided URLs: DEPLOY_PRIME_URL for previews/branch deploys,
    // URL for the production site.
    (process.env.CONTEXT !== "production" ? process.env.DEPLOY_PRIME_URL : undefined) ||
    process.env.URL ||
    "http://localhost:3000"
  );
}

function getTrustedOrigins(): string[] {
  const candidates = [
    process.env.BETTER_AUTH_URL,
    process.env.ADMIN_APP_URL,
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.URL,
    process.env.DEPLOY_PRIME_URL,
    process.env.DEPLOY_URL,
  ];
  const origins = new Set<string>();
  // Local development: both services run side by side (public :3000, admin :3001).
  if (process.env.NODE_ENV !== "production") {
    for (const port of ["3000", "3001"]) {
      origins.add(`http://localhost:${port}`);
      origins.add(`http://127.0.0.1:${port}`);
    }
  }
  for (const value of candidates) {
    if (!value) continue;
    try {
      origins.add(new URL(value).origin);
    } catch {
      // ignore malformed values
    }
  }
  return Array.from(origins);
}

const bcryptPasswordConfig = {
  hash: async (password: string) => bcrypt.hash(password, 10),
  verify: async ({ hash, password }: { hash: string; password: string }) =>
    bcrypt.compare(password, hash),
};

export const adminAuth = betterAuth({
  basePath: "/api/auth/admin",
  baseURL: getBetterAuthBaseUrl(),
  trustedOrigins: getTrustedOrigins(),
  secret: getBetterAuthSecret(),
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  user: {
    modelName: "authUser",
    additionalFields: {
      role: { type: "string", defaultValue: "REVIEWER" },
      portal: { type: "string", defaultValue: "admin" },
    },
  },
  session: {
    modelName: "authSession",
    expiresIn: 60 * 60 * 12,
  },
  account: {
    modelName: "authAccount",
  },
  verification: {
    modelName: "authVerification",
  },
  emailAndPassword: {
    enabled: true,
    password: bcryptPasswordConfig,
  },
  advanced: {
    cookiePrefix: "bjdd_admin",
    useSecureCookies: process.env.NODE_ENV === "production",
  },
});

export const authorAuth = betterAuth({
  basePath: "/api/auth/author",
  baseURL: getBetterAuthBaseUrl(),
  trustedOrigins: getTrustedOrigins(),
  secret: getBetterAuthSecret(),
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  user: {
    modelName: "authUser",
    additionalFields: {
      role: { type: "string", defaultValue: "AUTHOR" },
      portal: { type: "string", defaultValue: "author" },
    },
  },
  session: {
    modelName: "authSession",
    expiresIn: 60 * 60 * 24 * 7,
  },
  account: {
    modelName: "authAccount",
  },
  verification: {
    modelName: "authVerification",
  },
  emailAndPassword: {
    enabled: true,
    password: bcryptPasswordConfig,
  },
  advanced: {
    cookiePrefix: "bjdd_author",
    useSecureCookies: process.env.NODE_ENV === "production",
  },
});

export async function syncCredentialAccount(params: {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: string;
  portal: "admin" | "author";
}) {
  const email = params.email.toLowerCase();
  await prisma.authUser.upsert({
    where: { id: params.id },
    update: {
      name: params.name,
      email,
      role: params.role,
      portal: params.portal,
    },
    create: {
      id: params.id,
      name: params.name,
      email,
      role: params.role,
      portal: params.portal,
      emailVerified: true,
    },
  });

  const accountId = `${params.portal}-${params.id}`;
  await prisma.authAccount.upsert({
    where: { id: accountId },
    update: {
      password: params.passwordHash,
    },
    create: {
      id: accountId,
      accountId: params.id,
      providerId: "credential",
      userId: params.id,
      password: params.passwordHash,
    },
  });
}

export function forwardSetCookies(source: Response, target: Response): void {
  const getSetCookie = (
    source.headers as unknown as { getSetCookie?: () => string[] }
  ).getSetCookie;

  if (typeof getSetCookie === "function") {
    for (const cookie of getSetCookie.call(source.headers)) {
      target.headers.append("set-cookie", cookie);
    }
    return;
  }

  const single = source.headers.get("set-cookie");
  if (single) {
    target.headers.append("set-cookie", single);
  }
}
