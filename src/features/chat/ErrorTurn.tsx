// src/features/chat/ErrorTurn.tsx, calm paper note for errors and interrupted turns
// (PLAN Review Focus 3: stream dies -> partial text stays, marked "Ruk gaya tha",
// *Phir se try kar* regenerates). Never renders raw provider, network or stack
// text: ApiErrorBody / stream errors map to user-safe Hinglish copy.
import { useId, useSyncExternalStore } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  AlertCircleIcon,
  ClockIcon,
  CloudOffIcon,
  FileWarningIcon,
  HourglassIcon,
  LogInIcon,
  PauseIcon,
  RefreshCcwIcon,
  ServerCrashIcon,
  WifiOffIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '@shared/personas'
import type { ApiErrorCode, PersonaConfig } from '@shared/types'
import { Mascot } from '@/components/brand/Mascot'
import type { MascotMood } from '@/components/brand/Mascot'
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
  /** Render just the note + retry inside an existing assistant sheet (interrupted reply). */
  inline?: boolean
  /** Preview override for /dev/kitchen-sink: force the offline note and blocked retry. */
  offline?: boolean
  className?: string
}

type ErrorKind =
  | 'offline'
  | 'rateLimit'
  | 'timeout'
  | 'upstream'
  | 'auth'
  | 'tooLarge'
  | 'badRequest'
  | 'internal'
  | 'generic'
  | 'interrupted'

type ResolvedErrorCopy = { code?: ApiErrorCode; kind: ErrorKind; message: string }

type ErrorTone = 'warning' | 'destructive' | 'neutral'

type ErrorPresentation = {
  mood: MascotMood
  icon: LucideIcon
  title: string
  tone: ErrorTone
}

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

const KIND_BY_CODE: Record<ApiErrorCode, ErrorKind> = {
  BAD_REQUEST: 'badRequest',
  UNAUTHORIZED: 'auth',
  PAYLOAD_TOO_LARGE: 'tooLarge',
  RATE_LIMITED: 'rateLimit',
  UPSTREAM_ERROR: 'upstream',
  UPSTREAM_TIMEOUT: 'timeout',
  INTERNAL: 'internal',
}

const ERROR_PRESENTATION: Record<ErrorKind, ErrorPresentation> = {
  offline: {
    mood: 'peek',
    icon: WifiOffIcon,
    title: copy.errors.titles.offline,
    tone: 'warning',
  },
  rateLimit: {
    mood: 'smug',
    icon: HourglassIcon,
    title: copy.errors.titles.rateLimit,
    tone: 'warning',
  },
  timeout: {
    mood: 'thinking',
    icon: ClockIcon,
    title: copy.errors.titles.timeout,
    tone: 'destructive',
  },
  upstream: {
    mood: 'sad',
    icon: CloudOffIcon,
    title: copy.errors.titles.upstream,
    tone: 'destructive',
  },
  auth: {
    mood: 'thinking',
    icon: LogInIcon,
    title: copy.errors.titles.auth,
    tone: 'destructive',
  },
  tooLarge: {
    mood: 'shocked',
    icon: FileWarningIcon,
    title: copy.errors.titles.tooLarge,
    tone: 'destructive',
  },
  badRequest: {
    mood: 'thinking',
    icon: FileWarningIcon,
    title: copy.errors.titles.badRequest,
    tone: 'destructive',
  },
  internal: {
    mood: 'sad',
    icon: ServerCrashIcon,
    title: copy.errors.titles.internal,
    tone: 'destructive',
  },
  generic: {
    mood: 'shocked',
    icon: AlertCircleIcon,
    title: copy.errors.title,
    tone: 'destructive',
  },
  interrupted: {
    mood: 'sad',
    icon: PauseIcon,
    title: copy.chat.interruptedTitle,
    tone: 'neutral',
  },
}

const TONE_TILE: Record<ErrorTone, string> = {
  warning: 'bg-warning/15 text-warning dark:bg-warning/20',
  destructive: 'bg-destructive/10 text-destructive dark:bg-destructive/20',
  neutral: 'bg-secondary text-secondary-foreground',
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

function kindForCode(code: ApiErrorCode | undefined): ErrorKind {
  return code ? KIND_BY_CODE[code] : 'generic'
}

function kindForResolved(code: ApiErrorCode | undefined, message: string): ErrorKind {
  if (code) return kindForCode(code)
  if (message === copy.errors.offline) return 'offline'
  return 'generic'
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
    return { kind: 'offline', message: copy.errors.offline }
  }
  return { code: 'UPSTREAM_ERROR', kind: 'upstream', message: copy.errors.upstream }
}

function resolveStringError(raw: string, fallbackCode?: ApiErrorCode): ResolvedErrorCopy {
  const body = parseApiErrorBody(raw)
  if (body) {
    const code = body.code ?? fallbackCode
    const message = body.message ?? copyForCode(code)
    const resolved: ResolvedErrorCopy = { kind: kindForResolved(code, message), message }
    if (code) resolved.code = code
    return resolved
  }
  const trimmed = raw.trim()
  const knownCode = KNOWN_COPY.get(trimmed)
  if (knownCode) {
    return { code: knownCode, kind: kindForCode(knownCode), message: trimmed }
  }
  if (NETWORK_ERROR.test(trimmed)) return networkOrOffline()
  if (trimmed === copy.errors.offline) return { kind: 'offline', message: trimmed }
  if (fallbackCode) {
    return {
      code: fallbackCode,
      kind: kindForCode(fallbackCode),
      message: COPY_BY_CODE[fallbackCode],
    }
  }
  return { kind: 'generic', message: copy.errors.generic }
}

/**
 * Maps any error shape (APICallError from `useChat`, stream error chunk,
 * `ApiErrorBody` JSON, our own coded errors) to safe Hinglish copy.
 */
function resolveErrorCopy(error: unknown, fallbackCode?: ApiErrorCode): ResolvedErrorCopy {
  if (typeof error === 'string') return resolveStringError(error, fallbackCode)
  if (!error || typeof error !== 'object') {
    if (fallbackCode) {
      return {
        code: fallbackCode,
        kind: kindForCode(fallbackCode),
        message: COPY_BY_CODE[fallbackCode],
      }
    }
    return { kind: 'generic', message: copy.errors.generic }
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
      const message = body.message ?? copyForCode(mergedCode)
      const resolved: ResolvedErrorCopy = {
        kind: kindForResolved(mergedCode, message),
        message,
      }
      if (mergedCode) resolved.code = mergedCode
      return resolved
    }
    const trimmed = record.message.trim()
    const knownCode = KNOWN_COPY.get(trimmed)
    if (knownCode) {
      return { code: knownCode, kind: kindForCode(knownCode), message: trimmed }
    }
    if (trimmed === copy.errors.offline) return { kind: 'offline', message: trimmed }
    if (NETWORK_ERROR.test(trimmed)) return networkOrOffline()
  }

  if (typeof record.responseBody === 'string' && record.responseBody.length > 0) {
    const body = parseApiErrorBody(record.responseBody)
    if (body) {
      const mergedCode = body.code ?? code ?? fallbackCode
      const message = body.message ?? copyForCode(mergedCode)
      const resolved: ResolvedErrorCopy = {
        kind: kindForResolved(mergedCode, message),
        message,
      }
      if (mergedCode) resolved.code = mergedCode
      return resolved
    }
  }

  const finalCode = code ?? fallbackCode
  if (finalCode) {
    return { code: finalCode, kind: kindForCode(finalCode), message: COPY_BY_CODE[finalCode] }
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { kind: 'offline', message: copy.errors.offline }
  }
  return { kind: 'generic', message: copy.errors.generic }
}

const subscribeOnline = (onChange: () => void): (() => void) => {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

const getOnlineSnapshot = (): boolean =>
  typeof navigator === 'undefined' ? true : navigator.onLine

const getOnlineServerSnapshot = (): boolean => true

function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, getOnlineSnapshot, getOnlineServerSnapshot)
}

function resolveForProps({
  error,
  code,
  message,
  inline,
  offline,
  online,
}: {
  error: unknown
  code: ApiErrorCode | undefined
  message: string | undefined
  inline: boolean
  offline: boolean | undefined
  online: boolean
}): ResolvedErrorCopy {
  const trimmed = message?.trim() ?? ''
  let resolved: ResolvedErrorCopy
  if (trimmed.length > 0) {
    if (code) resolved = { code, kind: kindForCode(code), message: trimmed }
    else if (inline || trimmed === copy.chat.interrupted) {
      resolved = { kind: 'interrupted', message: trimmed }
    } else {
      resolved = { kind: kindForResolved(undefined, trimmed), message: trimmed }
    }
  } else if (error !== undefined || code !== undefined) {
    resolved = resolveErrorCopy(error, code)
  } else if (offline === true || !online) {
    resolved = { kind: 'offline', message: copy.errors.offline }
  } else {
    resolved = { kind: 'generic', message: copy.errors.generic }
  }
  return offline === true ? { ...resolved, kind: 'offline' } : resolved
}

export function ErrorTurn({
  error,
  code,
  message,
  onRetry,
  retrying = false,
  persona,
  inline = false,
  offline,
  className,
}: ErrorTurnProps) {
  const online = useOnline()
  const resolved = resolveForProps({ error, code, message, inline, offline, online })
  const presentation = ERROR_PRESENTATION[resolved.kind]
  const Icon = presentation.icon
  const personaName = persona?.name ?? DEFAULT_PERSONA_NAME
  const messageId = useId()
  const hintId = useId()

  const offlineBlocked = resolved.kind === 'offline' && (offline === true || !online)
  const hint =
    resolved.kind === 'offline'
      ? copy.errors.offlineHint
      : resolved.kind === 'interrupted'
        ? copy.chat.interruptedHint
        : undefined
  const isError = resolved.kind !== 'interrupted'
  const role: 'alert' | undefined = inline ? (isError ? 'alert' : undefined) : 'alert'
  const describedBy = hint ? `${messageId} ${hintId}` : messageId

  const actions = onRetry ? (
    <div className="flex min-w-0 flex-wrap items-center gap-2 pt-0.5">
      <Button
        type="button"
        variant="default"
        className="min-h-11 w-fit max-w-full gap-2 text-left whitespace-normal aria-disabled:opacity-50"
        onClick={() => {
          if (offlineBlocked) return
          onRetry()
        }}
        disabled={retrying}
        aria-disabled={offlineBlocked ? 'true' : undefined}
        aria-busy={retrying ? 'true' : undefined}
        aria-describedby={describedBy}
      >
        <RefreshCcwIcon
          aria-hidden="true"
          className={cn('size-4', retrying && 'animate-spin motion-reduce:animate-none')}
        />
        {copy.errors.retry}
      </Button>
    </div>
  ) : null

  const body = (
    <div
      data-slot="error-turn"
      data-error-code={resolved.code}
      data-error-kind={resolved.kind}
      data-interrupted-note={inline ? 'true' : undefined}
      // Inline interruptions caused by Stop are announced by ChatView's reply
      // announcer; only inline errors (with an error/code) use the alert role,
      // so a stop/error is never announced twice. Never add a toast here.
      role={role}
      className={cn(
        'flex min-w-0 flex-col gap-2.5',
        inline && 'rounded-md border border-border bg-card/70 p-3',
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <span
          aria-hidden="true"
          className={cn(
            'mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-md',
            TONE_TILE[presentation.tone],
          )}
        >
          <Icon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {inline && resolved.kind !== 'interrupted' ? (
            <p className="min-w-0 font-hand text-xs leading-snug font-bold text-muted-foreground">
              {copy.chat.interruptedTitle}
            </p>
          ) : null}
          <div className="flex min-w-0 items-center gap-2">
            <p className="min-w-0 flex-1 font-hand text-base leading-snug font-bold text-foreground wrap-break-word [overflow-wrap:anywhere]">
              {presentation.title}
            </p>
            {inline ? (
              <Mascot mood={presentation.mood} size="sm" decorative className="shrink-0" />
            ) : null}
          </div>
          <p
            id={messageId}
            className="min-w-0 text-sm leading-relaxed text-foreground wrap-break-word [overflow-wrap:anywhere]"
          >
            {resolved.message}
          </p>
          {hint ? (
            <p
              id={hintId}
              className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word [overflow-wrap:anywhere]"
            >
              {hint}
            </p>
          ) : null}
          {actions}
        </div>
      </div>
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
        <Mascot mood={presentation.mood} />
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
