// src/lib/api.ts, typed JSON client for non-streaming API routes.
// Chat streaming stays in features/chat/transport.ts; quiz and other JSON
// endpoints share the ApiError mapping (shared/types ApiErrorBody → Hinglish
// user-safe messages from src/copy) and a loose response validator.

import type {
  ApiErrorBody,
  ApiErrorCode,
  CheatSheetData,
  GamePayload,
  GameRequestBody,
  GameReviseRequestBody,
  Quiz,
  QuizDifficulty,
  QuizOption,
  QuizQuestion,
  QuizRequestBody,
  StudioBaseRequestBody,
  VisualRequestBody,
  VisualisationData,
} from '@shared/types'
import { copy } from '@/copy'

const ERROR_CODES: readonly ApiErrorCode[] = [
  'BAD_REQUEST',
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
    response = await fetch(path, {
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
// Studio generators (mini game, cheat sheet, one-page visualisation)
// ---------------------------------------------------------------------------

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function isGamePayload(value: unknown): value is GamePayload {
  return (
    isRecord(value) &&
    isNonEmptyString(value.title) &&
    isNonEmptyString(value.topic) &&
    isNonEmptyString(value.description) &&
    isStringList(value.howToPlay) &&
    value.howToPlay.length > 0 &&
    isNonEmptyString(value.explanation) &&
    isNonEmptyString(value.html)
  )
}

function isFormulaList(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        isRecord(item) &&
        typeof item.name === 'string' &&
        typeof item.formula === 'string' &&
        typeof item.note === 'string',
    )
  )
}

function isCheatSheetData(value: unknown): value is CheatSheetData {
  if (!isRecord(value)) return false
  if (
    !isNonEmptyString(value.title) ||
    !isNonEmptyString(value.topic) ||
    !isNonEmptyString(value.hook) ||
    typeof value.metaphor !== 'string' ||
    !isStringList(value.mnemonics) ||
    !isStringList(value.traps) ||
    !isStringList(value.quickRecall) ||
    !isFormulaList(value.formulas)
  ) {
    return false
  }
  const sectionsOk =
    Array.isArray(value.sections) &&
    value.sections.every(
      (section) =>
        isRecord(section) &&
        typeof section.heading === 'string' &&
        typeof section.badge === 'string' &&
        isStringList(section.points),
    )
  const examplesOk =
    Array.isArray(value.examples) &&
    value.examples.every(
      (example) =>
        isRecord(example) &&
        typeof example.prompt === 'string' &&
        isStringList(example.steps) &&
        typeof example.answer === 'string',
    )
  return sectionsOk && examplesOk
}

function isVisualData(value: unknown): value is VisualisationData {
  if (!isRecord(value)) return false
  if (
    !isNonEmptyString(value.title) ||
    !isNonEmptyString(value.subtitle) ||
    !isNonEmptyString(value.topic) ||
    !isNonEmptyString(value.bigIdea) ||
    !isNonEmptyString(value.memoryHook) ||
    !isNonEmptyString(value.takeaway) ||
    !isStringList(value.traps) ||
    !isStringList(value.quickRecall) ||
    !isFormulaList(value.formulas)
  ) {
    return false
  }
  const sectionsOk =
    Array.isArray(value.sections) &&
    value.sections.every(
      (section) =>
        isRecord(section) &&
        typeof section.heading === 'string' &&
        isStringList(section.points),
    )
  const flowOk =
    Array.isArray(value.flow) &&
    value.flow.every(
      (step) =>
        isRecord(step) &&
        typeof step.label === 'string' &&
        typeof step.detail === 'string',
    )
  const example = value.example
  const exampleOk =
    isRecord(example) &&
    typeof example.question === 'string' &&
    isStringList(example.steps) &&
    typeof example.answer === 'string'
  return sectionsOk && flowOk && exampleOk
}

/** Generates a single-file HTML mini game via `POST /api/studio/game`. */
export async function requestGame(
  body: GameRequestBody,
  signal?: AbortSignal,
): Promise<GamePayload> {
  return postJson('/api/studio/game', body, isGamePayload, signal)
}

/** Revises an existing game via `POST /api/studio/game/revise`. */
export async function reviseGame(
  body: GameReviseRequestBody,
  signal?: AbortSignal,
): Promise<GamePayload> {
  return postJson('/api/studio/game/revise', body, isGamePayload, signal)
}

/** Generates compact chit-style notes via `POST /api/studio/cheatsheet`. */
export async function requestCheatSheet(
  body: StudioBaseRequestBody,
  signal?: AbortSignal,
): Promise<CheatSheetData> {
  return postJson('/api/studio/cheatsheet', body, isCheatSheetData, signal)
}

/** Generates one landscape study poster via `POST /api/studio/visual`. */
export async function requestVisual(
  body: VisualRequestBody,
  signal?: AbortSignal,
): Promise<VisualisationData> {
  return postJson('/api/studio/visual', body, isVisualData, signal)
}
