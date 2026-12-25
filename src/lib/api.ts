// src/lib/api.ts, typed client for API routes: JSON helpers (quiz), voice audio
// and SSE stream validators. Error types/parsers live in `api-error.ts` and are
// re-exported here for existing callers; SSE transport lives in `sse.ts`.
import type {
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
import { ApiError, ERROR_CODES, parseApiError, toApiError } from '@/lib/api-error'
import { isNonEmptyString, isRecord } from '@/lib/guards'
import { apiUrl } from '@/lib/api-base'
import { parseSseData, streamSse } from '@/lib/sse'
import { authFetch } from '@/features/auth/token'

export {
  ApiError,
  codeFromStatus,
  errorMessage,
  isAborted,
  isApiErrorBody,
  parseApiError,
  toApiError,
} from '@/lib/api-error'

const DIFFICULTIES: readonly QuizDifficulty[] = ['aasan', 'theek-thaak', 'dimaag-hila-de']
const OPTION_IDS: readonly QuizOption['id'][] = ['a', 'b', 'c', 'd']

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

function parseStudioFrame(frame: string, status: number): StudioStreamEvent | null {
  const parsed = parseSseData(frame)
  if (!isStudioStreamEvent(parsed)) return null
  if (parsed.type === 'error') throw new ApiError(parsed.code, status)
  return parsed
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
