// server/http/guard.ts, same-origin + JSON content-type guard for paid model routes
// (POST /api/chat, POST /api/quiz). Blocks simple cross-origin form/text POSTs that
// bypass CORS preflight, while allowing same-origin browser requests and non-browser
// callers (curl, smoke script) that send no Origin / Sec-Fetch-Site headers.
import type { ApiErrorBody } from '../../shared/types.ts'
import { isAllowedOrigin, normaliseOrigin } from './origins.ts'

const JSON_CONTENT_TYPE = /^application\/json(?:\s*;.*)?$/i
const ALLOWED_FETCH_SITES = new Set(['same-origin', 'none'])
const CONTENT_TYPE_MESSAGE = 'Sirf JSON request allowed hai.'
const CONTENT_ENCODING_MESSAGE = 'Compressed request allowed nahi hai. Seedha JSON bhej.'
const CROSS_ORIGIN_MESSAGE = 'Ye request yahan se allowed nahi hai.'

function errorResponse(status: number, message: string): Response {
  const body: ApiErrorBody = { error: { code: 'BAD_REQUEST', message } }
  return Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  })
}

function firstHeaderValue(value: string | null): string | null {
  if (value === null) return null
  const first = value.split(',')[0]?.trim()
  return first && first.length > 0 ? first : null
}

function requestOrigin(request: Request): string | null {
  let url: URL
  try {
    url = new URL(request.url)
  } catch {
    return null
  }
  const forwardedProto = firstHeaderValue(request.headers.get('x-forwarded-proto'))
  const protocol = (forwardedProto ?? url.protocol.replace(/:$/, ''))
    .replace(/:$/, '')
    .toLowerCase()
  if (protocol !== 'http' && protocol !== 'https') return url.origin
  const forwardedHost = firstHeaderValue(request.headers.get('x-forwarded-host'))
  const host = forwardedHost ?? firstHeaderValue(request.headers.get('host')) ?? url.host
  return normaliseOrigin(`${protocol}://${host}`)
}

function isAllowedRequest(request: Request): boolean {
  const fetchSite = request.headers.get('sec-fetch-site')?.trim().toLowerCase()
  const originHeader = request.headers.get('origin')

  if (originHeader === null) {
    return !fetchSite || ALLOWED_FETCH_SITES.has(fetchSite)
  }

  const origin = normaliseOrigin(originHeader)
  if (!origin) return false

  // Direct Cloud Run calls from the Vercel frontend are cross-site but
  // explicitly allowlisted through CORS_ORIGINS.
  if (isAllowedOrigin(origin)) return true

  if (fetchSite && !ALLOWED_FETCH_SITES.has(fetchSite)) return false
  const expected = requestOrigin(request)
  return expected !== null && origin === expected
}

/**
 * Requires `application/json` (case-insensitive, parameters allowed) and rejects
 * cross-origin browser requests that are not allowlisted. Returns an `ApiErrorBody`
 * response to short-circuit the handler, or null when the request may proceed.
 */
export function guardModelRequest(request: Request): Response | null {
  const contentType = request.headers.get('content-type')?.trim() ?? ''
  if (!JSON_CONTENT_TYPE.test(contentType)) {
    return errorResponse(415, CONTENT_TYPE_MESSAGE)
  }
  // Reject compressed bodies up front so a small compressed payload cannot
  // expand past the byte cap on platforms that decode request streams.
  const encoding = request.headers.get('content-encoding')?.trim().toLowerCase() ?? ''
  if (encoding.length > 0 && encoding !== 'identity') {
    return errorResponse(415, CONTENT_ENCODING_MESSAGE)
  }
  if (!isAllowedRequest(request)) {
    return errorResponse(403, CROSS_ORIGIN_MESSAGE)
  }
  return null
}
