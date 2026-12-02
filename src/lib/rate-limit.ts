import "server-only";

/**
 * In-memory sliding-window rate limiter.
 * Suitable for a single Node instance; swap for Redis/Upstash in multi-instance deployments.
 */
const buckets = new Map<string, number[]>();

const MAX_BUCKETS = 10_000;

export function rateLimit(
  key: string,
  { limit, windowMs }: { limit: number; windowMs: number }
): { ok: boolean; remaining: number } {
  const now = Date.now();
  const windowStart = now - windowMs;

  if (buckets.size > MAX_BUCKETS) buckets.clear(); // crude memory guard

  const hits = (buckets.get(key) ?? []).filter((t) => t > windowStart);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return { ok: false, remaining: 0 };
  }
  hits.push(now);
  buckets.set(key, hits);
  return { ok: true, remaining: limit - hits.length };
}

/** Common presets */
export const LIMITS = {
  auth: { limit: 10, windowMs: 15 * 60 * 1000 }, // 10 attempts / 15 min
  forgot: { limit: 5, windowMs: 60 * 60 * 1000 },
  checkout: { limit: 20, windowMs: 10 * 60 * 1000 },
  contact: { limit: 5, windowMs: 60 * 60 * 1000 },
  api: { limit: 100, windowMs: 60 * 1000 },
} as const;
