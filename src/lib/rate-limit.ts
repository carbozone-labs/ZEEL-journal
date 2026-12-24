interface RateEntry {
  timestamps: number[];
}

const globalForRateLimit = globalThis as unknown as {
  rateLimitBuckets?: Map<string, RateEntry>;
};

const buckets =
  globalForRateLimit.rateLimitBuckets ?? new Map<string, RateEntry>();

if (process.env.NODE_ENV !== "production") {
  globalForRateLimit.rateLimitBuckets = buckets;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip") || "unknown";
}

export function checkRateLimit(params: {
  key: string;
  maxRequests: number;
  windowMs: number;
}): {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const windowStart = now - params.windowMs;
  const entry = buckets.get(params.key) ?? { timestamps: [] };
  const recent = entry.timestamps.filter((ts) => ts > windowStart);

  if (recent.length >= params.maxRequests) {
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + params.windowMs - now) / 1000)
    );
    buckets.set(params.key, { timestamps: recent });
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  recent.push(now);
  buckets.set(params.key, { timestamps: recent });
  return {
    allowed: true,
    remaining: params.maxRequests - recent.length,
    retryAfterSeconds: 0,
  };
}

export function recordFailedAttempt(key: string, windowMs: number): void {
  const now = Date.now();
  const entry = buckets.get(key) ?? { timestamps: [] };
  const recent = entry.timestamps.filter((ts) => ts > now - windowMs);
  recent.push(now);
  buckets.set(key, { timestamps: recent });
}

export function clearRateLimit(key: string): void {
  buckets.delete(key);
}

export function isLockedOut(
  key: string,
  maxFailures: number,
  windowMs: number
): { locked: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const entry = buckets.get(key);
  if (!entry) return { locked: false, retryAfterSeconds: 0 };

  const recent = entry.timestamps.filter((ts) => ts > now - windowMs);
  buckets.set(key, { timestamps: recent });

  if (recent.length >= maxFailures) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((recent[0] + windowMs - now) / 1000)
    );
    return { locked: true, retryAfterSeconds };
  }
  return { locked: false, retryAfterSeconds: 0 };
}

export function checkSubmissionRateLimit(ip: string) {
  return checkRateLimit({
    key: `submissions:${ip}`,
    maxRequests: 5,
    windowMs: 60 * 60 * 1000,
  });
}
