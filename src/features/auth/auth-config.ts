// Public Auth0 SPA config (never secrets: domain, client id and API audience
// are visible in the browser bundle by design). Values come from VITE_AUTH0_*.
const readEnv = (value: string | undefined): string =>
  typeof value === 'string' ? value.trim() : ''

function normaliseDomain(value: string): string {
  return value.replace(/^https?:\/\//i, '').replace(/\/+$/, '').toLowerCase()
}

export const AUTH0_DOMAIN = normaliseDomain(readEnv(import.meta.env.VITE_AUTH0_DOMAIN))
export const AUTH0_CLIENT_ID = readEnv(import.meta.env.VITE_AUTH0_CLIENT_ID)
export const AUTH0_AUDIENCE = readEnv(import.meta.env.VITE_AUTH0_AUDIENCE)

export const isAuthConfigured =
  AUTH0_DOMAIN.length > 0 && AUTH0_CLIENT_ID.length > 0 && AUTH0_AUDIENCE.length > 0

/** `offline_access` requests a refresh token so sessions survive reloads. */
export const AUTH0_SCOPE = 'openid profile email offline_access'

export const CALLBACK_PATH = '/callback'
export const DEFAULT_RETURN_TO = '/chat'
const MAX_RETURN_TO_LENGTH = 2000

export function callbackUrl(): string {
  return `${window.location.origin}${CALLBACK_PATH}`
}

/**
 * Only same-origin absolute paths are allowed as post-login destinations
 * (blocks open redirects like `//evil.com`, `https://…` and backslashes).
 */
export function sanitizeReturnTo(value: unknown): string {
  if (typeof value !== 'string') return DEFAULT_RETURN_TO
  const trimmed = value.trim()
  if (trimmed.length === 0 || trimmed.length > MAX_RETURN_TO_LENGTH) return DEFAULT_RETURN_TO
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return DEFAULT_RETURN_TO
  }
  if (trimmed.startsWith('/login') || trimmed.startsWith(`${CALLBACK_PATH}`)) {
    return DEFAULT_RETURN_TO
  }
  return trimmed
}
