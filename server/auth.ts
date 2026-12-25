// server/auth.ts, Auth0 access-token verification for protected API routes.
// Tokens are RS256 JWTs issued by the tenant's API resource server; we verify
// them against the tenant JWKS with `jose` and read the namespaced email/name
// claims added by the Post Login Action (docs/operations.md, Authentication).
import { createRemoteJWKSet, jwtVerify } from 'jose'
import type { JWTPayload } from 'jose'
import { ApiError } from './http/errors.ts'

export type AuthUser = {
  /** Auth0 subject (`google-oauth2|123…`, `auth0|abc…`). Stable per account. */
  sub: string
  email: string | null
  name: string | null
}

/** Namespace for the custom email/name claims set by the Post Login Action. */
export const AUTH0_CLAIM_NAMESPACE = 'https://niniexambuddy.vercel.app/'

type AuthEnv = { domain: string; audience: string }

function readEnv(name: string): string {
  return process.env[name]?.trim() ?? ''
}

/** `https://tenant.auth0.com/` -> `tenant.auth0.com`. */
function normaliseDomain(value: string): string {
  return value.replace(/^https?:\/\//i, '').replace(/\/+$/, '').toLowerCase()
}

let loggedMissingEnv = false

/**
 * Reads Auth0 config lazily so a missing value never crashes module load.
 * Fails closed: routes called without config answer 500, never open.
 */
export function getAuthEnv(): AuthEnv {
  const domain = normaliseDomain(readEnv('AUTH0_DOMAIN'))
  const audience = readEnv('AUTH0_AUDIENCE')
  if (!domain || !audience) {
    if (!loggedMissingEnv) {
      loggedMissingEnv = true
      console.error('[auth] AUTH0_DOMAIN and AUTH0_AUDIENCE must be set')
    }
    throw new ApiError('INTERNAL')
  }
  return { domain, audience }
}

let jwksDomain = ''
let jwks: ReturnType<typeof createRemoteJWKSet> | null = null

/** Cached remote JWKS per tenant domain (credentials, not user state). */
function getJwks(domain: string): ReturnType<typeof createRemoteJWKSet> {
  if (!jwks || jwksDomain !== domain) {
    jwksDomain = domain
    jwks = createRemoteJWKSet(new URL(`https://${domain}/.well-known/jwks.json`))
  }
  return jwks
}

function readClaim(payload: JWTPayload, key: string): string | null {
  const value = payload[key]
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function userFromPayload(payload: JWTPayload): AuthUser {
  const sub = readClaim(payload, 'sub')
  if (!sub) throw new ApiError('UNAUTHORIZED')
  const email =
    readClaim(payload, `${AUTH0_CLAIM_NAMESPACE}email`) ?? readClaim(payload, 'email')
  const name = readClaim(payload, `${AUTH0_CLAIM_NAMESPACE}name`) ?? readClaim(payload, 'name')
  return { sub, email, name }
}

/** Verifies signature, issuer and audience; throws UNAUTHORIZED on any failure. */
export async function verifyAccessToken(token: string): Promise<AuthUser> {
  const env = getAuthEnv()
  try {
    const { payload } = await jwtVerify(token, getJwks(env.domain), {
      issuer: `https://${env.domain}/`,
      audience: env.audience,
      algorithms: ['RS256'],
    })
    return userFromPayload(payload)
  } catch (error) {
    if (error instanceof ApiError && error.code === 'INTERNAL') throw error
    const code = (error as { code?: unknown } | null)?.code
    // Safe metadata only: never the token, claims or email.
    console.info(`[auth] token rejected${typeof code === 'string' ? ` (${code})` : ''}`)
    throw new ApiError('UNAUTHORIZED')
  }
}

const MAX_ACCESS_TOKEN_LENGTH = 4096

export function readBearerToken(header: string | null): string | null {
  if (!header) return null
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim())
  const token = match?.[1] ?? null
  // Reject oversized bearer strings before any JWT parsing/JWKS work.
  if (!token || token.length > MAX_ACCESS_TOKEN_LENGTH) return null
  return token
}

/**
 * Boundary helper for protected routes: returns the verified user or throws
 * `ApiError('UNAUTHORIZED')` (401) when the bearer token is missing or invalid.
 */
export async function requireUser(request: Request): Promise<AuthUser> {
  const token = readBearerToken(request.headers.get('authorization'))
  if (!token) throw new ApiError('UNAUTHORIZED')
  return verifyAccessToken(token)
}
