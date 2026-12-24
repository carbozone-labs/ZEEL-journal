import { SignJWT, jwtVerify } from "jose";
import type { UserRole } from "@prisma/client";

export const SESSION_COOKIE_NAME = "admin_session";
export const ADMIN_COOKIE_PREFIX = "bjdd_admin";
export const USER_COOKIE_NAME = "user_session";
export const AUTHOR_COOKIE_PREFIX = "bjdd_author";

const MIN_SECRET_LENGTH = 32;

const globalForEdgeAuth = globalThis as unknown as {
  devAdminJwtSecret?: Uint8Array;
  devUserJwtSecret?: Uint8Array;
};

function generateDevSecretBytes(): Uint8Array {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

export interface SessionUser {
  sub: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export interface AuthorSessionUser {
  sub: string;
  email: string;
  fullName: string;
}

export function getJwtSecret(): Uint8Array {
  const secret = process.env.ADMIN_JWT_SECRET || process.env.JWT_SECRET;

  if (process.env.NODE_ENV === "production") {
    if (!secret || secret.length < MIN_SECRET_LENGTH) {
      throw new Error(
        "Security configuration error: ADMIN_JWT_SECRET or JWT_SECRET must be set and at least 32 characters in production."
      );
    }
    return new TextEncoder().encode(secret);
  }

  if (secret) {
    if (secret.length < MIN_SECRET_LENGTH) {
      throw new Error(
        "Security configuration error: ADMIN_JWT_SECRET / JWT_SECRET must be at least 32 characters."
      );
    }
    return new TextEncoder().encode(secret);
  }

  if (!globalForEdgeAuth.devAdminJwtSecret) {
    globalForEdgeAuth.devAdminJwtSecret = generateDevSecretBytes();
  }
  return globalForEdgeAuth.devAdminJwtSecret;
}

export function getUserJwtSecret(): Uint8Array {
  const secret = process.env.USER_JWT_SECRET || process.env.JWT_SECRET;

  if (process.env.NODE_ENV === "production") {
    if (!secret || secret.length < MIN_SECRET_LENGTH) {
      throw new Error(
        "Security configuration error: USER_JWT_SECRET or JWT_SECRET must be set and at least 32 characters in production."
      );
    }
    return new TextEncoder().encode(secret);
  }

  if (secret) {
    if (secret.length < MIN_SECRET_LENGTH) {
      throw new Error(
        "Security configuration error: USER_JWT_SECRET / JWT_SECRET must be at least 32 characters."
      );
    }
    return new TextEncoder().encode(secret);
  }

  if (!globalForEdgeAuth.devUserJwtSecret) {
    globalForEdgeAuth.devUserJwtSecret = generateDevSecretBytes();
  }
  return globalForEdgeAuth.devUserJwtSecret;
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    email: user.email,
    fullName: user.fullName,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.sub)
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.fullName !== "string" ||
      typeof payload.role !== "string"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      fullName: payload.fullName,
      role: payload.role as UserRole,
    };
  } catch {
    return null;
  }
}

export async function signUserSessionToken(
  user: AuthorSessionUser
): Promise<string> {
  return new SignJWT({
    email: user.email,
    fullName: user.fullName,
    kind: "author_user",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.sub)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getUserJwtSecret());
}

export async function verifyUserSessionToken(
  token: string
): Promise<AuthorSessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getUserJwtSecret());
    if (
      payload.kind !== "author_user" ||
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.fullName !== "string"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      fullName: payload.fullName,
    };
  } catch {
    return null;
  }
}
