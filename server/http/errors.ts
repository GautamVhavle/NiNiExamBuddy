import type { ApiErrorBody, ApiErrorCode } from '../../shared/types.ts'

const STATUS_BY_CODE: Record<ApiErrorCode, number> = {
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  PAYLOAD_TOO_LARGE: 413,
  RATE_LIMITED: 429,
  UPSTREAM_ERROR: 502,
  UPSTREAM_TIMEOUT: 504,
  INTERNAL: 500,
}

// User-facing Hinglish copy. Everything here must stay safe to show as-is.
const MESSAGE_BY_CODE: Record<ApiErrorCode, string> = {
  BAD_REQUEST: 'Request mein kuch theek nahi hai. Check karke phir se bhej.',
  UNAUTHORIZED: 'Login karna padega. Phir se sign in karke try kar.',
  PAYLOAD_TOO_LARGE: 'Bhejne wala data bahut bada hai. Thoda chhota karke phir se bhej.',
  RATE_LIMITED: 'Itne sawaal? Thoda saans le, 1 minute mein phir try kar.',
  UPSTREAM_ERROR: 'Dimaag thoda hang hai. Phir se bhej, ho jayega.',
  UPSTREAM_TIMEOUT: 'Jawab bahut lamba soch liya. Chhota sawaal bhej ya phir try kar.',
  INTERNAL: 'Kuch andar hi andar gadbad ho gayi. Phir se try kar.',
}

const NOT_FOUND_MESSAGE = 'Ye URL exist nahi karta. Path check karke phir try kar.'

/** User-safe Hinglish message for an error code (also used for streamed errors). */
export function messageForCode(code: ApiErrorCode): string {
  return MESSAGE_BY_CODE[code]
}

export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly status: number

  constructor(code: ApiErrorCode, message: string = MESSAGE_BY_CODE[code]) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = STATUS_BY_CODE[code]
  }
}

/** Safe summary for unknown errors: only the name and error code, never `message`. */
function errorSummary(err: unknown): string {
  if (!(err instanceof Error)) return typeof err
  const code = (err as { code?: unknown }).code
  const name = err.name || 'Error'
  if (typeof code === 'string' || typeof code === 'number') return `${name} code=${code}`
  return name
}

/** Security/cache headers shared by every JSON error response. */
const ERROR_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
} as const

/**
 * Turns any thrown value into an `ApiErrorBody` response.
 * Logs only the code and message server-side, never stacks, request bodies or env values.
 * Unknown errors collapse to a generic `INTERNAL` so internals never reach the client.
 */
export function toErrorResponse(err: unknown): Response {
  const apiError = err instanceof ApiError ? err : new ApiError('INTERNAL')
  const detail = err instanceof ApiError ? err.message : errorSummary(err)

  console.error(`[api] ${apiError.code}: ${detail}`)

  const body: ApiErrorBody = {
    error: { code: apiError.code, message: apiError.message },
  }

  return Response.json(body, { status: apiError.status, headers: ERROR_HEADERS })
}

/** 404 for routes that never matched. `ApiErrorCode` has no NOT_FOUND, so it reports BAD_REQUEST. */
export function toNotFoundResponse(): Response {
  const body: ApiErrorBody = {
    error: { code: 'BAD_REQUEST', message: NOT_FOUND_MESSAGE },
  }

  return Response.json(body, { status: 404, headers: ERROR_HEADERS })
}
