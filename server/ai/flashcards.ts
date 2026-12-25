// server/ai/flashcards.ts, the Flashcards generation pipeline
// (plan: docs/plans/2026-12-17-flashcards-tool.md, Phase 1).
// One streamed call writes a JSON deck; the server parses and validates it with
// zod, retries once when the deck is invalid or the upstream call fails softly,
// and emits safe SSE events (`progress`, `done`, `error`). Never logs content.
import type { BaseMessage } from '@langchain/core/messages'
import type { AIMessageChunk } from '@langchain/core/messages'
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import { LIMITS } from '../../shared/limits.ts'
import { FlashcardDeckDataSchema } from '../../shared/schemas.ts'
import { stripEmDashes } from '../../shared/text.ts'
import type {
  ApiErrorCode,
  FlashcardDeckData,
  FlashcardGenerateRequestBody,
  FlashcardStreamEvent,
} from '../../shared/types.ts'
import type { AuthUser } from '../auth.ts'
import { createChatModel, sessionCallOptions } from './model.ts'
import { resolveModelChoice } from './models.ts'
import { errorName, upstreamErrorCode, upstreamErrorDetail } from './upstream.ts'
import { buildFlashcardPrompt } from './prompts/flashcards.ts'

const IDLE_TIMEOUT_MS = 45_000
const PROGRESS_INTERVAL_MS = 500
const MAX_ATTEMPTS = 2

export type FlashcardStreamEmitter = (event: FlashcardStreamEvent) => void

// ---------------------------------------------------------------------------
// Upstream error mapping (safe codes only, never content)
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Stream guard: parent abort + total timeout + idle watchdog
// ---------------------------------------------------------------------------

type StreamGuard = {
  signal: AbortSignal
  timedOut: () => boolean
  idle: () => boolean
  touch: () => void
  cleanup: () => void
}

function createStreamGuard(parent: AbortSignal, totalMs: number, idleMs: number): StreamGuard {
  const controller = new AbortController()
  let didTimeout = false
  let didIdle = false
  const abort = (): void => {
    if (!controller.signal.aborted) controller.abort()
  }
  const onParentAbort = (): void => abort()
  if (parent.aborted) abort()
  else parent.addEventListener('abort', onParentAbort, { once: true })

  const totalTimer = setTimeout(() => {
    didTimeout = true
    abort()
  }, totalMs)

  let idleTimer: ReturnType<typeof setTimeout> | null = null
  const touch = (): void => {
    if (idleTimer !== null) clearTimeout(idleTimer)
    idleTimer = setTimeout(() => {
      didIdle = true
      abort()
    }, idleMs)
  }
  touch()

  return {
    signal: controller.signal,
    timedOut: () => didTimeout,
    idle: () => didIdle,
    touch,
    cleanup: () => {
      clearTimeout(totalTimer)
      if (idleTimer !== null) clearTimeout(idleTimer)
      parent.removeEventListener('abort', onParentAbort)
    },
  }
}

function chunkText(chunk: AIMessageChunk): string {
  const content: unknown = chunk.content
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  let out = ''
  for (const part of content) {
    if (typeof part === 'string') {
      out += part
      continue
    }
    if (part && typeof part === 'object') {
      const record = part as { type?: unknown; text?: unknown }
      if (record.type === 'text' && typeof record.text === 'string') out += record.text
    }
  }
  return out
}

function safeLogValue(value: string | undefined, max = 40): string {
  if (!value) return '-'
  return value.replace(/[\r\n]+/g, ' ').slice(0, max)
}

// ---------------------------------------------------------------------------
// Deck parsing + validation
// ---------------------------------------------------------------------------

function stripCodeFences(raw: string): string {
  let text = raw.trim()
  text = text.replace(/^```(?:json|JSON)?\s*/, '')
  text = text.replace(/\s*```\s*$/, '')
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return ''
  return text.slice(start, end + 1)
}

function cleanText(value: unknown, max: number): unknown {
  if (typeof value !== 'string') return value
  return stripEmDashes(value).replace(/\s+/g, ' ').trim().slice(0, max).trim()
}

/**
 * Parses the model's raw JSON text into a validated deck, or null when the
 * output is malformed, misses fields or breaks the card count or caps.
 */
export function parseFlashcardDeck(raw: string): FlashcardDeckData | null {
  const candidate = stripCodeFences(raw)
  if (!candidate) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(candidate)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  const record = parsed as Record<string, unknown>
  const rawCards = Array.isArray(record.cards) ? record.cards : []
  const cards = rawCards.map((rawCard) => {
    if (!rawCard || typeof rawCard !== 'object' || Array.isArray(rawCard)) return rawCard
    const card = rawCard as Record<string, unknown>
    const out: Record<string, unknown> = {
      question: cleanText(card.question, LIMITS.flashcardQuestionChars + 1),
      answer: cleanText(card.answer, LIMITS.flashcardAnswerChars + 1),
    }
    const tag = cleanText(card.tag, LIMITS.flashcardTagChars)
    if (typeof tag === 'string' && tag.length > 0) out.tag = tag
    const hint = cleanText(card.hint, LIMITS.flashcardHintChars + 1)
    if (typeof hint === 'string' && hint.length > 0) out.hint = hint
    return out
  })
  const result = FlashcardDeckDataSchema.safeParse({
    title: cleanText(record.title, LIMITS.flashcardTitleChars),
    topic: cleanText(record.topic, LIMITS.flashcardTopicChars),
    description: cleanText(record.description, LIMITS.flashcardDescriptionChars),
    cards,
  })
  return result.success ? result.data : null
}

// ---------------------------------------------------------------------------
// Streaming
// ---------------------------------------------------------------------------

type StreamRun = {
  text: string
  clientAborted: boolean
  errorCode: ApiErrorCode | null
}

async function runDeckStream(opts: {
  model: ReturnType<typeof createChatModel>['model']
  messages: BaseMessage[]
  input: FlashcardGenerateRequestBody
  emit: FlashcardStreamEmitter
  signal: AbortSignal
  guard: StreamGuard
  user: AuthUser
}): Promise<StreamRun> {
  let text = ''
  let lastEmit = 0
  try {
    const rawStream = await opts.model.stream(
      opts.messages,
      sessionCallOptions(opts.input.threadId, opts.guard.signal, {
        purpose: 'flashcards',
        tier: opts.input.tier,
        personaId: opts.input.persona.id,
        user: opts.user,
      }),
    )
    for await (const chunk of rawStream) {
      if (opts.signal.aborted) return { text, clientAborted: true, errorCode: null }
      opts.guard.touch()
      const piece = chunkText(chunk)
      if (piece.length === 0) continue
      text += piece
      const now = Date.now()
      if (now - lastEmit >= PROGRESS_INTERVAL_MS) {
        lastEmit = now
        opts.emit({ type: 'progress', chars: text.length })
      }
    }
    if (opts.signal.aborted) return { text, clientAborted: true, errorCode: null }
    if (text.length > 0 && text.length !== lastEmit) {
      opts.emit({ type: 'progress', chars: text.length })
    }
    return { text, clientAborted: false, errorCode: null }
  } catch (error) {
    if (opts.signal.aborted) return { text, clientAborted: true, errorCode: null }
    if (opts.guard.timedOut() || opts.guard.idle()) {
      console.error('[flashcards] UPSTREAM_TIMEOUT')
      return { text, clientAborted: false, errorCode: 'UPSTREAM_TIMEOUT' }
    }
    const code = upstreamErrorCode(error)
    console.error(`[flashcards] stream failed (${errorName(error)}) ${upstreamErrorDetail(error)} ${code}`)
    return { text, clientAborted: false, errorCode: code }
  }
}

/**
 * Streams a flashcard deck for `POST /api/studio/flashcards`: progress events
 * while the JSON streams, then `done { deck }` after validation (one retry on
 * invalid output or a soft upstream failure) or `error { code }`.
 */
export async function streamFlashcardDeck(
  input: FlashcardGenerateRequestBody,
  emit: FlashcardStreamEmitter,
  signal: AbortSignal,
  user: AuthUser,
): Promise<void> {
  const startedAt = Date.now()
  const { model } = createChatModel({
    tier: input.tier,
    purpose: 'flashcards',
    hasImages: false,
    modelPreference: input.model,
  })
  const { timeoutMs } = resolveModelChoice({
    tier: input.tier,
    purpose: 'flashcards',
    hasImages: false,
    modelPreference: input.model,
  })
  const prompt = buildFlashcardPrompt({
    persona: input.persona,
    soul: input.soul,
    prompt: input.prompt,
    topic: input.topic,
    transcript: input.transcript,
    context: input.context,
  })
  const messages: BaseMessage[] = [new SystemMessage(prompt.system), new HumanMessage(prompt.user)]
  const guard = createStreamGuard(signal, timeoutMs, IDLE_TIMEOUT_MS)

  try {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      if (signal.aborted) return
      const run = await runDeckStream({ model, messages, input, emit, signal, guard, user })
      if (run.clientAborted) return
      if (run.errorCode) {
        const retryable = run.errorCode === 'UPSTREAM_ERROR' && attempt < MAX_ATTEMPTS
        if (retryable) continue
        emit({ type: 'error', code: run.errorCode })
        return
      }
      const deck = parseFlashcardDeck(run.text)
      if (deck) {
        console.info(
          `[flashcards] generated cards=${deck.cards.length} attempt=${attempt} ms=${Date.now() - startedAt} persona=${safeLogValue(input.persona.id)}`,
        )
        emit({ type: 'done', deck })
        return
      }
      console.error(
        `[flashcards] attempt=${attempt} invalid deck (${Date.now() - startedAt}ms) model=${safeLogValue(input.model)}`,
      )
    }
    emit({ type: 'error', code: 'UPSTREAM_ERROR' })
  } finally {
    guard.cleanup()
  }
}
