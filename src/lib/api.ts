// src/lib/api.ts, typed client for API routes: JSON helpers (quiz) and the
// SSE streaming client for studio artifacts. Chat streaming stays in
// features/chat/transport.ts; every failure maps to an ApiError carrying
// Hinglish user-safe copy from src/copy.

import type {
  ApiErrorBody,
  ApiErrorCode,
  FlashcardCard,
  FlashcardDeckData,
  FlashcardStreamEvent,
  Quiz,
  QuizDifficulty,
  QuizOption,
  QuizQuestion,
  QuizRequestBody,
  StudioArtifact,
  StudioArtifactKind,
  StudioStreamEvent,
} from '@shared/types'
import type { VoiceId } from '@shared/voices'
import { copy } from '@/copy'
import { authFetch } from '@/features/auth/token'
import { apiUrl } from '@/lib/api-base'

const ERROR_CODES: readonly ApiErrorCode[] = [
  'BAD_REQUEST',
  'UNAUTHORIZED',
  'PAYLOAD_TOO_LARGE',
  'RATE_LIMITED',
  'UPSTREAM_ERROR',
  'UPSTREAM_TIMEOUT',
  'INTERNAL',
]

const DIFFICULTIES: readonly QuizDifficulty[] = ['aasan', 'theek-thaak', 'dimaag-hila-de']
const OPTION_IDS: readonly QuizOption['id'][] = ['a', 'b', 'c', 'd']

const CODE_MESSAGES: Record<ApiErrorCode, string> = {
  BAD_REQUEST: copy.errors.badRequest,
  UNAUTHORIZED: copy.errors.unauthorized,
  PAYLOAD_TOO_LARGE: copy.errors.requestTooLarge,
  RATE_LIMITED: copy.errors.rateLimit,
  UPSTREAM_ERROR: copy.errors.upstream,
  UPSTREAM_TIMEOUT: copy.errors.timeout,
  INTERNAL: copy.errors.internal,
}

/** Error thrown by JSON API helpers; `message` is always safe Hinglish UI copy. */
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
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

/**
 * POST JSON helper: maps network/HTTP failures to `ApiError`, validates the
 * response shape with `validate`, and throws `UPSTREAM_ERROR` when malformed.
 */
export async function postJson<T>(
  path: string,
  body: unknown,
  validate: (value: unknown) => value is T,
  signal?: AbortSignal,
): Promise<T> {
  let response: Response
  try {
    response = await authFetch(apiUrl(path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      signal,
    })
  } catch (error) {
    throw toApiError(error)
  }

  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) throw parseApiError(payload, response.status)
  if (!validate(payload)) throw new ApiError('UPSTREAM_ERROR', response.status)
  return payload
}

function isQuizOption(value: unknown): value is QuizOption {
  if (!isRecord(value)) return false
  if (typeof value.id !== 'string' || !OPTION_IDS.includes(value.id as QuizOption['id'])) {
    return false
  }
  if (!isNonEmptyString(value.text)) return false
  return value.whyWrong === undefined || typeof value.whyWrong === 'string'
}

function isQuizQuestion(value: unknown): value is QuizQuestion {
  if (!isRecord(value)) return false
  if (
    !isNonEmptyString(value.id) ||
    !isNonEmptyString(value.concept) ||
    !isNonEmptyString(value.prompt) ||
    !isNonEmptyString(value.nudge) ||
    !isNonEmptyString(value.explanation)
  ) {
    return false
  }
  if (!Array.isArray(value.options) || value.options.length !== 4) return false
  if (!value.options.every(isQuizOption)) return false
  const ids = new Set(value.options.map((option) => (option as QuizOption).id))
  if (ids.size !== 4) return false
  return typeof value.correctId === 'string' && ids.has(value.correctId as QuizOption['id'])
}

/** Loose response shape check for `POST /api/quiz` (Quiz). */
export function isQuizResponse(value: unknown): value is Quiz {
  if (!isRecord(value)) return false
  if (
    !isNonEmptyString(value.id) ||
    !isNonEmptyString(value.title) ||
    !isNonEmptyString(value.topic) ||
    typeof value.difficulty !== 'string' ||
    !DIFFICULTIES.includes(value.difficulty as QuizDifficulty)
  ) {
    return false
  }
  return (
    Array.isArray(value.questions) &&
    value.questions.length > 0 &&
    value.questions.every(isQuizQuestion)
  )
}

/** Generates a misconception-driven quiz via `POST /api/quiz`. Throws `ApiError`. */
export async function requestQuiz(
  body: QuizRequestBody,
  signal?: AbortSignal,
): Promise<Quiz> {
  return postJson('/api/quiz', body, isQuizResponse, signal)
}

// ---------------------------------------------------------------------------
// Character voices: POST /api/voice -> MP3 audio blob
// ---------------------------------------------------------------------------

/**
 * Turns cleaned Hinglish reply text into character-voice audio via
 * `POST /api/voice`. Throws `ApiError` with safe Hinglish copy.
 */
export async function requestVoice(
  body: { text: string; voiceId: VoiceId },
  signal?: AbortSignal,
): Promise<Blob> {
  let response: Response
  try {
    response = await authFetch(apiUrl('/api/voice'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify(body),
      signal,
    })
  } catch (error) {
    throw toApiError(error)
  }
  if (!response.ok) {
    let payload: unknown = null
    try {
      payload = await response.json()
    } catch {
      payload = null
    }
    throw parseApiError(payload, response.status)
  }
  try {
    const blob = await response.blob()
    if (blob.size === 0) throw new ApiError('UPSTREAM_ERROR', response.status)
    return blob
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw toApiError(error)
  }
}

// ---------------------------------------------------------------------------
// Studio HTML artifacts (SSE): POST /api/studio/generate, /revise, /repair
// ---------------------------------------------------------------------------

const STUDIO_ARTIFACT_KINDS: readonly StudioArtifactKind[] = ['game', 'cheatsheet', 'visual']

function isStudioArtifact(value: unknown): value is StudioArtifact {
  return (
    isRecord(value) &&
    typeof value.kind === 'string' &&
    STUDIO_ARTIFACT_KINDS.includes(value.kind as StudioArtifactKind) &&
    isNonEmptyString(value.title) &&
    typeof value.topic === 'string' &&
    typeof value.description === 'string' &&
    isNonEmptyString(value.html)
  )
}

function isStudioStreamEvent(value: unknown): value is StudioStreamEvent {
  if (!isRecord(value) || typeof value.type !== 'string') return false
  if (value.type === 'progress') return typeof value.chars === 'number'
  if (value.type === 'stage') return value.stage === 'verifying' || value.stage === 'fixing'
  if (value.type === 'done') return isStudioArtifact(value.artifact)
  if (value.type === 'error') {
    return typeof value.code === 'string' && ERROR_CODES.includes(value.code as ApiErrorCode)
  }
  return false
}

export type StudioStreamHandler = (event: StudioStreamEvent) => void

// The studio routes send a `: ping` comment every 10 s, so this much silence means
// the connection died (mobile network switch, proxy cut) and would otherwise hang.
const STUDIO_STALL_MS = 45_000

async function readWithStall(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  stallMs: number,
  status: number,
): Promise<ReadableStreamReadResult<Uint8Array>> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const stall = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ApiError('UPSTREAM_TIMEOUT', status)), stallMs)
  })
  try {
    return await Promise.race([reader.read(), stall])
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

/** Reads one SSE frame and returns its `data:` JSON payload, or null when empty/invalid. */
function parseSseData(frame: string): unknown | null {
  const dataLines: string[] = []
  for (const line of frame.split('\n')) {
    if (line.startsWith(':')) continue
    if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart())
  }
  if (dataLines.length === 0) return null
  try {
    return JSON.parse(dataLines.join('\n'))
  } catch {
    return null
  }
}

function parseStudioFrame(frame: string, status: number): StudioStreamEvent | null {
  const parsed = parseSseData(frame)
  if (!isStudioStreamEvent(parsed)) return null
  if (parsed.type === 'error') throw new ApiError(parsed.code, status)
  return parsed
}

/**
 * POSTs a JSON body to an SSE route and hands each complete frame to
 * `onFrame`; resolves with the HTTP status once the stream ends.
 */
async function streamSse(
  path: string,
  body: unknown,
  onFrame: (frame: string, status: number) => void,
  signal?: AbortSignal,
): Promise<number> {
  let response: Response
  try {
    response = await authFetch(apiUrl(path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify(body),
      signal,
    })
  } catch (error) {
    throw toApiError(error)
  }

  if (!response.ok) {
    let payload: unknown = null
    try {
      payload = await response.json()
    } catch {
      payload = null
    }
    throw parseApiError(payload, response.status)
  }
  if (!response.body) throw new ApiError('UPSTREAM_ERROR', response.status)

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { done, value } = await readWithStall(reader, STUDIO_STALL_MS, response.status)
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let boundary = buffer.indexOf('\n\n')
      while (boundary !== -1) {
        onFrame(buffer.slice(0, boundary), response.status)
        buffer = buffer.slice(boundary + 2)
        boundary = buffer.indexOf('\n\n')
      }
    }
    buffer += decoder.decode()
    if (buffer.trim().length > 0) onFrame(buffer, response.status)
  } catch (error) {
    void reader.cancel().catch(() => undefined)
    if (error instanceof ApiError) throw error
    throw toApiError(error)
  } finally {
    reader.releaseLock()
  }
  return response.status
}

/**
 * Streams a studio artifact route (SSE) and forwards each event to `onEvent`.
 * Resolves with the final artifact; throws `ApiError` on an `error` event,
 * HTTP failure, network error or a stream that ends without a result.
 */
export async function streamStudio(
  path: string,
  body: unknown,
  onEvent: StudioStreamHandler,
  signal?: AbortSignal,
): Promise<StudioArtifact> {
  let artifact: StudioArtifact | null = null
  const status = await streamSse(
    path,
    body,
    (frame, frameStatus) => {
      const event = parseStudioFrame(frame, frameStatus)
      if (!event) return
      if (event.type === 'done') artifact = event.artifact
      onEvent(event)
    },
    signal,
  )
  if (!artifact) throw new ApiError('UPSTREAM_ERROR', status)
  return artifact
}

// ---------------------------------------------------------------------------
// Flashcards (SSE): POST /api/studio/flashcards
// ---------------------------------------------------------------------------

function isFlashcardCard(value: unknown): value is FlashcardCard {
  return (
    isRecord(value) &&
    isNonEmptyString(value.question) &&
    isNonEmptyString(value.answer) &&
    (value.hint === undefined || typeof value.hint === 'string') &&
    (value.tag === undefined || typeof value.tag === 'string')
  )
}

function isFlashcardDeckData(value: unknown): value is FlashcardDeckData {
  return (
    isRecord(value) &&
    isNonEmptyString(value.title) &&
    typeof value.topic === 'string' &&
    typeof value.description === 'string' &&
    Array.isArray(value.cards) &&
    value.cards.length > 0 &&
    value.cards.every(isFlashcardCard)
  )
}

function isFlashcardStreamEvent(value: unknown): value is FlashcardStreamEvent {
  if (!isRecord(value) || typeof value.type !== 'string') return false
  if (value.type === 'progress') return typeof value.chars === 'number'
  if (value.type === 'done') return isFlashcardDeckData(value.deck)
  if (value.type === 'error') {
    return typeof value.code === 'string' && ERROR_CODES.includes(value.code as ApiErrorCode)
  }
  return false
}

function parseFlashcardFrame(frame: string, status: number): FlashcardStreamEvent | null {
  const parsed = parseSseData(frame)
  if (!isFlashcardStreamEvent(parsed)) return null
  if (parsed.type === 'error') throw new ApiError(parsed.code, status)
  return parsed
}

export type FlashcardStreamHandler = (event: FlashcardStreamEvent) => void

/**
 * Streams a flashcard deck route (SSE) and forwards each event to `onEvent`.
 * Resolves with the validated deck; throws `ApiError` on an `error` event,
 * HTTP failure, network error or a stream that ends without a deck.
 */
export async function streamFlashcards(
  path: string,
  body: unknown,
  onEvent: FlashcardStreamHandler,
  signal?: AbortSignal,
): Promise<FlashcardDeckData> {
  let deck: FlashcardDeckData | null = null
  const status = await streamSse(
    path,
    body,
    (frame, frameStatus) => {
      const event = parseFlashcardFrame(frame, frameStatus)
      if (!event) return
      if (event.type === 'done') deck = event.deck
      onEvent(event)
    },
    signal,
  )
  if (!deck) throw new ApiError('UPSTREAM_ERROR', status)
  return deck
}
