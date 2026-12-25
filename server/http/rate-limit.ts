// server/http/rate-limit.ts, best-effort per-owner fixed-window quota for
// paid API routes. This is defense-in-depth inside one server instance; hard
// guarantees across serverless instances still belong at the edge firewall.
// Buckets hold only counters keyed by verified Auth0 `sub`, never user content.

export type RateLimitBucket = 'chat' | 'quiz' | 'studio' | 'flashcards' | 'voice'

export type RateLimitPolicy = {
  limit: number
  windowMs: number
}

/** Conservative per-user quota per minute; normal study sessions stay well below. */
export const RATE_LIMIT_POLICIES: Record<RateLimitBucket, RateLimitPolicy> = {
  chat: { limit: 24, windowMs: 60_000 },
  quiz: { limit: 10, windowMs: 60_000 },
  studio: { limit: 12, windowMs: 60_000 },
  flashcards: { limit: 12, windowMs: 60_000 },
  voice: { limit: 30, windowMs: 60_000 },
}

export type RateLimitResult = {
  allowed: boolean
  limit: number
  remaining: number
  /** Seconds until the current fixed window resets. */
  resetSeconds: number
  /** Non-zero only when denied. */
  retryAfterSeconds: number
}

type RateLimitEntry = {
  count: number
  resetAt: number
}

/** Hard cap so a flood of arbitrary keys cannot grow process memory unbounded. */
export const RATE_LIMIT_MAX_KEYS = 5_000

const store = new Map<string, RateLimitEntry>()

function prune(now: number): void {
  if (store.size < RATE_LIMIT_MAX_KEYS) return
  for (const [key, entry] of store) {
    if (entry.resetAt <= now) store.delete(key)
  }
  // Still full of live windows: evict the oldest inserted keys (Map preserves
  // insertion order) so the newest active owners keep their counters.
  while (store.size >= RATE_LIMIT_MAX_KEYS) {
    const oldest = store.keys().next().value
    if (oldest === undefined) break
    store.delete(oldest)
  }
}

/** Test/diagnostic hook: number of tracked bucket keys. */
export function rateLimitStoreSize(): number {
  return store.size
}

/** Clears all buckets (tests only; never called by production routes). */
export function resetRateLimits(): void {
  store.clear()
}

/**
 * Consumes one unit from `bucket:owner`. Expired windows restart at 1, denied
 * calls leave the counter unchanged so the window duration stays predictable.
 */
export function consumeRateLimit(
  bucket: RateLimitBucket,
  owner: string,
  now: number = Date.now(),
): RateLimitResult {
  const policy = RATE_LIMIT_POLICIES[bucket]
  const key = `${bucket}:${owner}`
  prune(now)

  const existing = store.get(key)
  if (!existing || existing.resetAt <= now) {
    if (existing) store.delete(key)
    const resetAt = now + policy.windowMs
    store.set(key, { count: 1, resetAt })
    return {
      allowed: true,
      limit: policy.limit,
      remaining: Math.max(0, policy.limit - 1),
      resetSeconds: Math.ceil(policy.windowMs / 1000),
      retryAfterSeconds: 0,
    }
  }

  if (existing.count >= policy.limit) {
    return {
      allowed: false,
      limit: policy.limit,
      remaining: 0,
      resetSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    }
  }

  existing.count += 1
  return {
    allowed: true,
    limit: policy.limit,
    remaining: Math.max(0, policy.limit - existing.count),
    resetSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    retryAfterSeconds: 0,
  }
}

/** Standard rate-limit response headers; adds `Retry-After` on denial. */
export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    'RateLimit-Limit': String(result.limit),
    'RateLimit-Remaining': String(result.remaining),
    'RateLimit-Reset': String(result.resetSeconds),
  }
  if (!result.allowed) headers['Retry-After'] = String(result.retryAfterSeconds)
  return headers
}
