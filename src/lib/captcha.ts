import crypto from "crypto";

const CAPTCHA_TTL_MS = 15 * 60 * 1000;
const MIN_SECRET_LENGTH = 32;

const globalForCaptcha = globalThis as unknown as {
  devCaptchaSecret?: string;
};

function getSecret(): string {
  const secret = process.env.CAPTCHA_SECRET;

  if (process.env.NODE_ENV === "production") {
    if (!secret || secret.length < MIN_SECRET_LENGTH) {
      throw new Error(
        "Security configuration error: CAPTCHA_SECRET must be set and at least 32 characters in production."
      );
    }
    return secret;
  }

  if (secret) {
    return secret;
  }

  if (!globalForCaptcha.devCaptchaSecret) {
    globalForCaptcha.devCaptchaSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalForCaptcha.devCaptchaSecret;
}

export interface CaptchaChallenge {
  question: string;
  token: string;
}

export function createCaptchaChallenge(): CaptchaChallenge {
  const a = crypto.randomInt(2, 20);
  const b = crypto.randomInt(1, 15);
  const useSubtraction = crypto.randomInt(0, 2) === 1 && a > b;

  const answer = useSubtraction ? a - b : a + b;
  const question = useSubtraction
    ? `What is ${a} − ${b}?`
    : `What is ${a} + ${b}?`;

  const expiresAt = Date.now() + CAPTCHA_TTL_MS;
  const nonce = crypto.randomBytes(8).toString("hex");
  const payload = `${answer}:${expiresAt}:${nonce}`;
  const signature = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");

  const token = Buffer.from(`${payload}:${signature}`).toString("base64url");
  return { question, token };
}

export function verifyCaptchaChallenge(
  token: string,
  userAnswer: string
): boolean {
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const parts = decoded.split(":");
    if (parts.length !== 4) return false;

    const [expectedAnswer, expiresAtStr, nonce, providedSig] = parts;
    const expiresAt = Number(expiresAtStr);
    if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
      return false;
    }

    const payload = `${expectedAnswer}:${expiresAtStr}:${nonce}`;
    const expectedSig = crypto
      .createHmac("sha256", getSecret())
      .update(payload)
      .digest("hex");

    const sigBufA = Buffer.from(providedSig, "hex");
    const sigBufB = Buffer.from(expectedSig, "hex");
    if (sigBufA.length !== sigBufB.length) return false;
    if (!crypto.timingSafeEqual(sigBufA, sigBufB)) return false;

    const parsedUser = Number(userAnswer.trim());
    const parsedExpected = Number(expectedAnswer);
    return Number.isInteger(parsedUser) && parsedUser === parsedExpected;
  } catch {
    return false;
  }
}
