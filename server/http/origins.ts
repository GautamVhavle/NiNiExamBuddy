// Browser origins allowed to call the API cross-origin (Cloud Run backend +
// Vercel frontend). Configured through CORS_ORIGINS as a comma-separated list.
const LOCAL_ORIGIN = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/

export function normaliseOrigin(value: string): string | null {
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}

export function configuredAllowedOrigins(): Set<string> {
  const raw = process.env.CORS_ORIGINS?.trim() ?? ''
  const origins = new Set<string>()
  for (const entry of raw.split(',')) {
    const origin = normaliseOrigin(entry.trim())
    if (origin) origins.add(origin)
  }
  return origins
}

/** True when the browser Origin is explicitly configured, or local in non-production. */
export function isAllowedOrigin(originHeader: string): boolean {
  const origin = normaliseOrigin(originHeader)
  if (!origin) return false
  if (configuredAllowedOrigins().has(origin)) return true
  return process.env.NODE_ENV !== 'production' && LOCAL_ORIGIN.test(origin)
}
