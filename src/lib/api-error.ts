// src/lib/api-error.ts, user-safe API error type + parsers shared by JSON,
// voice and SSE helpers. Every message shown to the learner comes from the
// copy deck; raw response bodies are never surfaced.
import type { ApiErrorBody, ApiErrorCode } from '@shared/types'
import { copy } from '@/copy'
import { isRecord } from '@/lib/guards'

export const ERROR_CODES: readonly ApiErrorCode[] = [
  'BAD_REQUEST',
  'UNAUTHORIZED',
  'PAYLOAD_TOO_LARGE',
  'RATE_LIMITED',
  'UPSTREAM_ERROR',
  'UPSTREAM_TIMEOUT',
  'INTERNAL',
]

const CODE_MESSAGES: Record<ApiErrorCode, string> = {
  BAD_REQUEST: copy.errors.badRequest,
  UNAUTHORIZED: copy.errors.unauthorized,
  PAYLOAD_TOO_LARGE: copy.errors.requestTooLarge,
  RATE_LIMITED: copy.errors.rateLimit,
  UPSTREAM_ERROR: copy.errors.upstream,
  UPSTREAM_TIMEOUT: copy.errors.timeout,
  INTERNAL: copy.errors.internal,
}

/** Error thrown by API helpers; `message` is always safe Hinglish UI copy. */
export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly status: number

  constructor(code: ApiErrorCode, status: number, message?: string) {
    super(message ?? CODE_MESSAGES[code])
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

/** Status-only fallback when a proxy/HTML response has no ApiErrorBody. */
export function codeFromStatus(status: number): ApiErrorCode {
  if (status === 401) return 'UNAUTHORIZED'
  if (status === 429) return 'RATE_LIMITED'
  if (status === 413) return 'PAYLOAD_TOO_LARGE'
  if (status === 408 || status === 504) return 'UPSTREAM_TIMEOUT'
  if (status >= 500) return 'UPSTREAM_ERROR'
  return 'BAD_REQUEST'
}

export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (!isRecord(value) || !isRecord(value.error)) return false
  const code = value.error.code
  const message = value.error.message
  return (
    typeof code === 'string' &&
    ERROR_CODES.includes(code as ApiErrorCode) &&
    typeof message === 'string'
  )
}

/** Parses a server `ApiErrorBody`; falls back to a status-based Hinglish error. */
export function parseApiError(body: unknown, status: number): ApiError {
  if (isApiErrorBody(body)) {
    const message = body.error.message.trim() || CODE_MESSAGES[body.error.code]
    return new ApiError(body.error.code, status, message)
  }
  const code = codeFromStatus(status)
  return new ApiError(code, status)
}

function isAbortError(error: unknown): boolean {
  if (typeof DOMException !== 'undefined' && error instanceof DOMException) {
    return error.name === 'AbortError'
  }
  return error instanceof Error && error.name === 'AbortError'
}

/** Normalises any thrown value into an `ApiError` with safe Hinglish copy. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (isAbortError(error)) {
    const aborted = new ApiError('INTERNAL', 0, copy.errors.generic)
    aborted.name = 'AbortError'
    return aborted
  }
  // fetch() rejects with TypeError for offline/DNS/CORS failures.
  return new ApiError('INTERNAL', 0, copy.errors.offline)
}

/** Safe Hinglish message for any error (ApiError or unexpected). */
export function errorMessage(error: unknown): string {
  return toApiError(error).message
}

export function isAborted(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}
