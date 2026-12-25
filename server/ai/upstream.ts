// server/ai/upstream.ts, shared provider failure classification and timeout
// plumbing for every model/stream pipeline. Only error names/status/codes are
// inspected; messages and user content are never logged or returned.
import type { ApiErrorCode } from '../../shared/types.ts'

type ErrorRecord = Record<string, unknown>

function readStatus(error: unknown, depth = 0): number | undefined {
  if (depth > 4 || typeof error !== 'object' || error === null) return undefined
  const record = error as ErrorRecord
  for (const key of ['status', 'statusCode', 'code']) {
    const value = record[key]
    if (typeof value === 'number' && Number.isFinite(value)) return value
  }
  for (const key of ['response', 'error', 'cause']) {
    const nested = record[key]
    if (typeof nested === 'object' && nested !== null) {
      const status = readStatus(nested, depth + 1)
      if (status !== undefined) return status
    }
  }
  return undefined
}

function errorText(error: unknown): string {
  const parts: string[] = []
  let current: unknown = error
  for (let depth = 0; current != null && depth < 5; depth += 1) {
    if (typeof current === 'string') {
      parts.push(current)
      break
    }
    if (typeof current !== 'object') break
    const record = current as ErrorRecord
    for (const key of ['name', 'code', 'type', 'message', 'error']) {
      const value = record[key]
      if (typeof value === 'string') parts.push(value)
    }
    current = record.cause
  }
  return parts.join(' ').toLowerCase()
}

export function errorName(error: unknown): string {
  if (error instanceof Error) return error.name || 'Error'
  return typeof error
}

/** Short non-content log detail (status + error codes only, never message text). */
export function upstreamErrorDetail(error: unknown): string {
  const status = readStatus(error)
  const code = (error as { code?: unknown; lc_error_code?: unknown } | null)?.code
  const lc = (error as { lc_error_code?: unknown } | null)?.lc_error_code
  return [
    status !== undefined ? `status=${status}` : '',
    typeof code === 'string' ? `code=${code}` : '',
    typeof lc === 'string' ? `lc=${lc}` : '',
  ]
    .filter(Boolean)
    .join(' ')
}

/** Maps provider failures to user-safe codes: 429 → RATE_LIMITED, timeouts → UPSTREAM_TIMEOUT. */
export function upstreamErrorCode(error: unknown): ApiErrorCode {
  const status = readStatus(error)
  const text = errorText(error)

  const rateLimited =
    status === 429 ||
    /\b429\b/.test(text) ||
    text.includes('rate limit') ||
    text.includes('rate_limit') ||
    text.includes('too many requests')
  if (rateLimited) return 'RATE_LIMITED'

  const timedOut =
    status === 408 ||
    status === 504 ||
    text.includes('timeout') ||
    text.includes('timed out') ||
    text.includes('etimedout') ||
    text.includes('aborterror') ||
    text.includes('operation was aborted')
  if (timedOut) return 'UPSTREAM_TIMEOUT'

  return 'UPSTREAM_ERROR'
}

export type TimeoutSignal = {
  signal: AbortSignal
  timedOut: () => boolean
  cleanup: () => void
}

/**
 * Bounds an operation while still honouring the parent abort signal. Callers
 * must invoke `cleanup()` in a `finally` to clear the timer/listener.
 */
export function createTimeoutSignal(parent: AbortSignal, timeoutMs: number): TimeoutSignal {
  const controller = new AbortController()
  let didTimeout = false
  const onAbort = () => controller.abort()

  if (parent.aborted) controller.abort()
  else parent.addEventListener('abort', onAbort, { once: true })

  const timer = setTimeout(() => {
    didTimeout = true
    controller.abort()
  }, timeoutMs)

  return {
    signal: controller.signal,
    timedOut: () => didTimeout,
    cleanup: () => {
      clearTimeout(timer)
      parent.removeEventListener('abort', onAbort)
    },
  }
}
