// src/features/chat/ErrorTurn.tsx, assistant-style error / interrupted turn
// (PLAN Review Focus 3: stream dies → partial text stays, marked interrupted,
// *Phir se try kar* regenerates). Never renders raw provider, network or stack
// text: ApiErrorBody / stream errors map to user-safe Hinglish copy.
import type { ApiErrorCode, PersonaConfig } from '@shared/types'
import { RefreshCcwIcon } from 'lucide-react'
import { cn } from 'cn'
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '@shared/personas'
import { Mascot } from '@/components/brand/Mascot'
import { RuledSheet } from '@/components/brand/RuledSheet'
import { Button } from '@/components/ui/button'
import { Message, MessageAvatar, MessageHeader } from '@/components/ui/message'
import { copy } from '@/copy'

export type ErrorTurnProps = {
  /** Raw error from `useChat`, a stream error chunk or an `ApiErrorBody`. Never rendered raw. */
  error?: unknown
  /** Known ApiErrorCode when the caller already has it. */
  code?: ApiErrorCode
  /** Explicit user-safe Hinglish copy (e.g. the interrupted line). Wins over `error`. */
  message?: string
  onRetry?: () => void
  retrying?: boolean
  persona?: PersonaConfig
  /** Render just the message + retry inside an existing assistant sheet (interrupted reply). */
  inline?: boolean
  className?: string
}

type ResolvedErrorCopy = { code?: ApiErrorCode; message: string }

const API_CODES: readonly ApiErrorCode[] = [
  'BAD_REQUEST',
  'UNAUTHORIZED',
  'PAYLOAD_TOO_LARGE',
  'RATE_LIMITED',
  'UPSTREAM_ERROR',
  'UPSTREAM_TIMEOUT',
  'INTERNAL',
]

const COPY_BY_CODE: Record<ApiErrorCode, string> = {
  BAD_REQUEST: copy.errors.badRequest,
  UNAUTHORIZED: copy.errors.unauthorized,
  PAYLOAD_TOO_LARGE: copy.errors.requestTooLarge,
  RATE_LIMITED: copy.errors.rateLimit,
  UPSTREAM_ERROR: copy.errors.upstream,
  UPSTREAM_TIMEOUT: copy.errors.timeout,
  INTERNAL: copy.errors.internal,
}

// Server stream errors already arrive as these exact Hinglish strings.
const KNOWN_COPY = new Map<string, ApiErrorCode>([
  [copy.errors.badRequest, 'BAD_REQUEST'],
  [copy.errors.unauthorized, 'UNAUTHORIZED'],
  [copy.errors.requestTooLarge, 'PAYLOAD_TOO_LARGE'],
  [copy.errors.rateLimit, 'RATE_LIMITED'],
  [copy.errors.upstream, 'UPSTREAM_ERROR'],
  [copy.errors.timeout, 'UPSTREAM_TIMEOUT'],
  [copy.errors.internal, 'INTERNAL'],
])

const NETWORK_ERROR = /failed to fetch|networkerror|network request failed|load failed|error in input stream/i

const DEFAULT_PERSONA_NAME =
  BUILT_IN_PERSONAS.find((persona) => persona.id === DEFAULT_PERSONA_ID)?.name ?? 'NiNi'

function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return typeof value === 'string' && (API_CODES as readonly string[]).includes(value)
}

function codeFromStatus(status: number): ApiErrorCode | undefined {
  if (status === 400) return 'BAD_REQUEST'
  if (status === 401) return 'UNAUTHORIZED'
  if (status === 413) return 'PAYLOAD_TOO_LARGE'
  if (status === 429) return 'RATE_LIMITED'
  if (status === 504) return 'UPSTREAM_TIMEOUT'
  if (status === 502 || status === 503) return 'UPSTREAM_ERROR'
  if (status >= 500) return 'INTERNAL'
  return undefined
}

function copyForCode(code: ApiErrorCode | undefined): string {
  return code ? COPY_BY_CODE[code] : copy.errors.generic
}

function parseApiErrorBody(raw: string): { code?: ApiErrorCode; message?: string } | null {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || !('error' in parsed)) return null
    const inner = (parsed as { error?: unknown }).error
    if (!inner || typeof inner !== 'object') return null
    const codeValue = (inner as { code?: unknown }).code
    const messageValue = (inner as { message?: unknown }).message
    const code = isApiErrorCode(codeValue) ? codeValue : undefined
    const message = typeof messageValue === 'string' ? messageValue.trim() : ''
    if (!code && message.length === 0) return null
    const result: { code?: ApiErrorCode; message?: string } = {}
    if (code) result.code = code
    if (message.length > 0) result.message = message
    return result
  } catch {
    return null
  }
}

function networkOrOffline(): ResolvedErrorCopy {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { message: copy.errors.offline }
  }
  return { code: 'UPSTREAM_ERROR', message: copy.errors.upstream }
}

function resolveStringError(raw: string, fallbackCode?: ApiErrorCode): ResolvedErrorCopy {
  const body = parseApiErrorBody(raw)
  if (body) {
    const code = body.code ?? fallbackCode
    const resolved: ResolvedErrorCopy = { message: body.message ?? copyForCode(code) }
    if (code) resolved.code = code
    return resolved
  }
  const trimmed = raw.trim()
  const knownCode = KNOWN_COPY.get(trimmed)
  if (knownCode) return { code: knownCode, message: trimmed }
  if (NETWORK_ERROR.test(trimmed)) return networkOrOffline()
  if (fallbackCode) return { code: fallbackCode, message: COPY_BY_CODE[fallbackCode] }
  return { message: copy.errors.generic }
}

/**
 * Maps any error shape (APICallError from `useChat`, stream error chunk,
 * `ApiErrorBody` JSON, our own coded errors) to safe Hinglish copy.
 */
function resolveErrorCopy(error: unknown, fallbackCode?: ApiErrorCode): ResolvedErrorCopy {
  if (typeof error === 'string') return resolveStringError(error, fallbackCode)
  if (!error || typeof error !== 'object') {
    if (fallbackCode) return { code: fallbackCode, message: COPY_BY_CODE[fallbackCode] }
    return { message: copy.errors.generic }
  }

  const record = error as {
    message?: unknown
    responseBody?: unknown
    code?: unknown
    statusCode?: unknown
    status?: unknown
  }

  let code: ApiErrorCode | undefined = isApiErrorCode(record.code) ? record.code : undefined
  if (!code) {
    const status =
      typeof record.statusCode === 'number'
        ? record.statusCode
        : typeof record.status === 'number'
          ? record.status
          : undefined
    if (status !== undefined) code = codeFromStatus(status)
  }

  if (typeof record.message === 'string') {
    const body = parseApiErrorBody(record.message)
    if (body) {
      const mergedCode = body.code ?? code ?? fallbackCode
      const resolved: ResolvedErrorCopy = { message: body.message ?? copyForCode(mergedCode) }
      if (mergedCode) resolved.code = mergedCode
      return resolved
    }
    const trimmed = record.message.trim()
    const knownCode = KNOWN_COPY.get(trimmed)
    if (knownCode) return { code: knownCode, message: trimmed }
    if (NETWORK_ERROR.test(trimmed)) return networkOrOffline()
  }

  if (typeof record.responseBody === 'string' && record.responseBody.length > 0) {
    const body = parseApiErrorBody(record.responseBody)
    if (body) {
      const mergedCode = body.code ?? code ?? fallbackCode
      const resolved: ResolvedErrorCopy = { message: body.message ?? copyForCode(mergedCode) }
      if (mergedCode) resolved.code = mergedCode
      return resolved
    }
  }

  const finalCode = code ?? fallbackCode
  if (finalCode) return { code: finalCode, message: COPY_BY_CODE[finalCode] }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { message: copy.errors.offline }
  }
  return { message: copy.errors.generic }
}

export function ErrorTurn({
  error,
  code,
  message,
  onRetry,
  retrying = false,
  persona,
  inline = false,
  className,
}: ErrorTurnProps) {
  const resolved: ResolvedErrorCopy =
    message !== undefined && message.trim().length > 0
      ? code
        ? { code, message: message.trim() }
        : { message: message.trim() }
      : error !== undefined || code !== undefined
        ? resolveErrorCopy(error, code)
        : { message: copy.errors.generic }

  const personaName = persona?.name ?? DEFAULT_PERSONA_NAME

  const body = (
    <div
      data-slot="error-turn"
      data-error-code={resolved.code}
      // Inline interruptions caused by Stop are announced by ChatView's reply
      // announcer; only inline errors (with an error/code) use the alert role,
      // so a stop/error is never announced twice.
      role={inline ? (error !== undefined || code !== undefined ? 'alert' : undefined) : 'alert'}
      className={cn('flex min-w-0 flex-col gap-2.5', className)}
    >
      {inline ? null : (
        <p className="min-w-0 font-hand text-base leading-snug font-bold text-foreground">
          {copy.errors.title}
        </p>
      )}
      <p className="min-w-0 text-sm leading-relaxed text-foreground wrap-break-word [overflow-wrap:anywhere]">
        {resolved.message}
      </p>
      {onRetry ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-fit gap-2"
          onClick={onRetry}
          disabled={retrying}
        >
          <RefreshCcwIcon
            className={cn('size-4', retrying && 'animate-spin motion-reduce:animate-none')}
          />
          {copy.errors.retry}
        </Button>
      ) : null}
    </div>
  )

  if (inline) return body

  return (
    <Message
      align="start"
      className="min-w-0 max-sm:flex-col"
      data-role="assistant"
      data-error-turn="true"
    >
      <MessageAvatar className="mt-4 self-start translate-y-0!">
        <Mascot mood="shocked" interactive />
      </MessageAvatar>
      <RuledSheet className="min-w-0 gap-2">
        <MessageHeader className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-display text-sm leading-none text-foreground">{personaName}</span>
        </MessageHeader>
        {body}
      </RuledSheet>
    </Message>
  )
}
