// server/http/route-kit.ts, one boundary pipeline for protected JSON routes:
// request guard (JSON + same-origin/content-encoding) → Auth0 bearer →
// per-user rate limit → bounded body read → zod parse. Routes keep only their
// domain work and safe metadata logging.
import type { AuthUser } from '../auth.ts'
import { requireUser } from '../auth.ts'
import { readJsonBody } from './body.ts'
import { ApiError, messageForCode } from './errors.ts'
import { guardModelRequest } from './guard.ts'
import {
  consumeRateLimit,
  rateLimitHeaders,
  type RateLimitBucket,
} from './rate-limit.ts'

/** Minimal Hono Context surface used by the helper (keeps it easy to test). */
export type ProtectedRouteContext = {
  req: { raw: Request }
  header(name: string, value: string): void
}

type ResponseFactoryContext = ProtectedRouteContext & {
  newResponse(data: unknown, status: number, headers: Record<string, string>): Response
}

/**
 * Returns a pre-built Response through Hono so headers set on the context
 * (CORS, baseline security, RateLimit-*) are merged. Returning `new Response`
 * directly from a route bypasses those context headers in Hono 5.
 */
export function replyWith(c: ProtectedRouteContext, response: Response): Response {
  const headers: Record<string, string> = {}
  response.headers.forEach((value, name) => {
    headers[name] = value
  })
  const context = c as ResponseFactoryContext
  return context.newResponse.call(c, response.body, response.status, headers)
}

export type JsonSchemaLike<T> = {
  safeParse(input: unknown): { success: true; data: T } | { success: false }
}

export type ParseProtectedJsonOptions = {
  maxBytes: number
  rateLimit?: RateLimitBucket
  /** Test seam; defaults to real Auth0 JWT verification. */
  verifyUser?: (request: Request) => Promise<AuthUser>
}

export type ParseProtectedJsonResult<T> =
  | { ok: true; user: AuthUser; data: T }
  | { ok: false; response: Response }

/**
 * Runs the security boundary in a fixed order:
 * 1. `guardModelRequest` rejects bad content type/encoding and disallowed
 *    cross-origin browser requests before reading any body.
 * 2. `requireUser` verifies the Auth0 bearer token (throws `UNAUTHORIZED`).
 * 3. Optional per-user rate limit runs before any expensive work; on success
 *    the `RateLimit-*` headers attach to the route response.
 * 4. The body is read under a hard byte cap and validated with zod.
 * Schema failures throw `ApiError('BAD_REQUEST')` so `app.onError` keeps the
 * single safe error shape.
 */
export async function parseProtectedJson<T>(
  c: ProtectedRouteContext,
  schema: JsonSchemaLike<T>,
  options: ParseProtectedJsonOptions,
): Promise<ParseProtectedJsonResult<T>> {
  // Baseline headers also cover direct consumers/tests that mount routes
  // without the global app middleware.
  c.header('Cache-Control', 'no-store')
  c.header('X-Content-Type-Options', 'nosniff')
  c.header('Referrer-Policy', 'no-referrer')
  const blocked = guardModelRequest(c.req.raw)
  if (blocked) return { ok: false, response: blocked }

  const verify = options.verifyUser ?? requireUser
  const user = await verify(c.req.raw)

  if (options.rateLimit) {
    const decision = consumeRateLimit(options.rateLimit, user.sub)
    const headers = rateLimitHeaders(decision)
    if (!decision.allowed) {
      const response = Response.json(
        {
          error: {
            code: 'RATE_LIMITED',
            message: messageForCode('RATE_LIMITED'),
          },
        },
        {
          status: 429,
          headers: {
            ...headers,
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
            'Referrer-Policy': 'no-referrer',
          },
        },
      )
      return { ok: false, response }
    }
    for (const [name, value] of Object.entries(headers)) c.header(name, value)
  }

  const parsedBody = await readJsonBody(c.req.raw, options.maxBytes)
  const result = schema.safeParse(parsedBody)
  if (!result.success) throw new ApiError('BAD_REQUEST')
  return { ok: true, user, data: result.data }
}
