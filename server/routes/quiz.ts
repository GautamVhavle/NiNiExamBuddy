// server/routes/quiz.ts, POST /api/quiz boundary + quiz generation (docs/ai-engineering §8, §9, §10.5).
// Structured output: zod + functionCalling, retry once with jsonMode (§9); an invalid draft
// (0 or 2+ correct options, wrong count, malformed JSON) is regenerated once and then maps to
// UPSTREAM_ERROR (Review Focus 5). Never logs transcript, context, soul or provider messages.
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import type { BaseMessage } from '@langchain/core/messages'
import type { ChatDeepSeek } from '@langchain/deepseek'
import { Hono } from 'hono'
import { nanoid } from 'nanoid'
import type { z } from 'zod'
import { LIMITS } from '../../shared/limits.ts'
import { stripEmDashes } from '../../shared/text.ts'
import { QuizDraftSchema, QuizRequestSchema } from '../../shared/schemas.ts'
import type {
  Quiz,
  QuizDifficulty,
  QuizOption,
  QuizQuestion,
  QuizRequestBody,
} from '../../shared/types.ts'
import { createChatModel, sessionCallOptions } from '../ai/model.ts'
import type { AuthUser } from '../auth.ts'
import { resolveModelChoice } from '../ai/models.ts'
import { createTimeoutSignal, upstreamErrorCode } from '../ai/upstream.ts'
export { upstreamErrorCode } from '../ai/upstream.ts'
import { buildQuizPrompt } from '../ai/prompts/quiz.ts'
import type { QuizPromptFormat } from '../ai/prompts/quiz.ts'
import { ApiError } from '../http/errors.ts'
import { parseProtectedJson, replyWith } from '../http/route-kit.ts'

export const quiz = new Hono()

type QuizDraft = z.infer<typeof QuizDraftSchema>
type DraftQuestion = QuizDraft['questions'][number]
type DraftOption = DraftQuestion['options'][number]

const STRUCTURED_METHODS = ['functionCalling', 'jsonMode'] as const satisfies readonly QuizPromptFormat[]
const MAX_ATTEMPTS = 2 // initial generation + one regeneration (Review Focus 5)
const QUIZ_SCHEMA_NAME = 'quiz'
const OPTION_IDS = ['a', 'b', 'c', 'd'] as const

// ---------------------------------------------------------------------------------------------
// Route
// ---------------------------------------------------------------------------------------------

quiz.post('/', async (c) => {
  const parsed = await parseProtectedJson(c, QuizRequestSchema, {
    maxBytes: LIMITS.requestMaxBytes,
    rateLimit: 'quiz',
  })
  if (!parsed.ok) return replyWith(c, parsed.response)

  const input: QuizRequestBody = parsed.data
  // Safe metadata only, never topic, transcript, focus concepts, soul or memory content.
  console.info(
    `[quiz] request tier=${input.tier} persona=${input.persona.id} count=${input.count} difficulty=${input.difficulty}`,
  )

  const startedAt = Date.now()
  const generated = await generateQuiz(input, c.req.raw.signal, parsed.user)
  console.info(`[quiz] generated ms=${Date.now() - startedAt} count=${generated.questions.length}`)
  return c.json(generated)
})

// ---------------------------------------------------------------------------------------------
// Validation & output shaping
// ---------------------------------------------------------------------------------------------

/**
 * Validates a model draft: zod shape + exactly one correct option per question (refinement in
 * shared/schemas.ts) + exactly `expectedCount` questions.
 */
export function validateQuizDraft(raw: unknown, expectedCount: number): QuizDraft | null {
  const parsed = QuizDraftSchema.safeParse(raw)
  if (!parsed.success) return null
  if (parsed.data.questions.length !== expectedCount) return null
  return parsed.data
}

function shuffleInPlace<T>(items: T[], random: () => number): T[] {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    const current = items[index]
    items[index] = items[swapIndex]
    items[swapIndex] = current
  }
  return items
}

/**
 * Balanced correct-answer positions: the cycle a,b,c,d repeated, then shuffled. Guarantees the
 * correct answers spread across a–d (all four appear once count ≥ 4) while staying random.
 */
function balancedCorrectPositions(questionCount: number, random: () => number): number[] {
  const positions: number[] = []
  for (let index = 0; index < questionCount; index += 1) {
    positions.push(index % OPTION_IDS.length)
  }
  return shuffleInPlace(positions, random)
}

function toQuizOption(option: DraftOption, index: number): QuizOption {
  const id = OPTION_IDS[index]
  const text = stripEmDashes(option.text.trim())
  if (option.correct) return { id, text }
  const whyWrong = option.whyWrong ? stripEmDashes(option.whyWrong.trim()) : ''
  return whyWrong ? { id, text, whyWrong } : { id, text }
}

/** Shuffles one question's options, puts the correct option at `targetPosition`, and maps ids a–d. */
export function shapeQuestion(
  question: DraftQuestion,
  targetPosition: number,
  random: () => number = Math.random,
): QuizQuestion {
  const options = shuffleInPlace([...question.options], random)
  const correctIndex = options.findIndex((option) => option.correct)
  if (correctIndex === -1) throw new ApiError('UPSTREAM_ERROR')
  if (correctIndex !== targetPosition) {
    const current = options[targetPosition]
    options[targetPosition] = options[correctIndex]
    options[correctIndex] = current
  }

  const shapedOptions = options.map(toQuizOption)
  return {
    id: nanoid(),
    concept: stripEmDashes(question.concept),
    prompt: stripEmDashes(question.prompt),
    options: shapedOptions,
    correctId: OPTION_IDS[targetPosition],
    nudge: stripEmDashes(question.nudge),
    explanation: stripEmDashes(question.explanation),
  }
}

/** Turns a validated draft into the public `Quiz`: shuffled options, ids a–d, nanoid ids. */
export function shapeQuiz(
  draft: QuizDraft,
  difficulty: QuizDifficulty,
  random: () => number = Math.random,
): Quiz {
  const positions = balancedCorrectPositions(draft.questions.length, random)
  const questions = draft.questions.map((question, index) =>
    shapeQuestion(question, positions[index], random),
  )
  return {
    id: nanoid(),
    title: stripEmDashes(draft.title),
    topic: stripEmDashes(draft.topic),
    difficulty,
    questions,
  }
}

// ---------------------------------------------------------------------------------------------
// Upstream error mapping (never logs provider messages, transcript or context)
// ---------------------------------------------------------------------------------------------

// ---------------------------------------------------------------------------------------------
// Structured call plumbing
// ---------------------------------------------------------------------------------------------

export type QuizAttemptContext = {
  expectedCount: number
  signal: AbortSignal
  timedOut: () => boolean
}

/**
 * Runs the structured-output sequence: per attempt `functionCalling` → `jsonMode`, two attempts
 * (initial + one regeneration). Provider 429/timeout map immediately; invalid drafts and other
 * failures exhaust both attempts and map to UPSTREAM_ERROR.
 */
export async function obtainQuizDraft(
  invoke: (method: QuizPromptFormat) => Promise<unknown>,
  context: QuizAttemptContext,
): Promise<QuizDraft> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    for (const method of STRUCTURED_METHODS) {
      if (context.signal.aborted) {
        console.error('[quiz] UPSTREAM_TIMEOUT')
        throw new ApiError('UPSTREAM_TIMEOUT')
      }

      let raw: unknown
      const startedAt = Date.now()
      try {
        raw = await invoke(method)
      } catch (error) {
        if (context.signal.aborted || context.timedOut()) {
          console.error('[quiz] UPSTREAM_TIMEOUT')
          throw new ApiError('UPSTREAM_TIMEOUT')
        }
        const code = upstreamErrorCode(error)
        if (code !== 'UPSTREAM_ERROR') {
          console.error(`[quiz] ${code}`)
          throw new ApiError(code)
        }
        console.error(
          `[quiz] attempt=${attempt} ${method} failed (${Date.now() - startedAt}ms)`,
        )
        continue
      }

      const draft = validateQuizDraft(raw, context.expectedCount)
      if (draft) return draft
      console.error(
        `[quiz] attempt=${attempt} ${method} invalid draft (${Date.now() - startedAt}ms)`,
      )
    }
  }

  console.error('[quiz] UPSTREAM_ERROR')
  throw new ApiError('UPSTREAM_ERROR')
}

async function invokeStructuredQuizDraft(
  input: QuizRequestBody,
  model: ChatDeepSeek,
  method: QuizPromptFormat,
  signal: AbortSignal,
  user: AuthUser,
): Promise<unknown> {
  const prompt = buildQuizPrompt({
    persona: input.persona,
    soul: input.soul,
    difficulty: input.difficulty,
    count: input.count,
    topic: input.topic,
    focusConcepts: input.focusConcepts,
    transcript: input.transcript,
    context: input.context,
    prompt: input.prompt,
    style: input.style,
    format: method,
  })
  const messages: BaseMessage[] = [new SystemMessage(prompt.system), new HumanMessage(prompt.user)]
  const structured = model.withStructuredOutput(QuizDraftSchema, {
    method,
    name: QUIZ_SCHEMA_NAME,
  })
  return structured.invoke(
    messages,
    sessionCallOptions(input.threadId, signal, {
      purpose: 'quiz',
      tier: input.tier,
      personaId: input.persona.id,
      user,
    }),
  )
}

/**
 * Generates a validated `Quiz` for the request (docs/ai-engineering §9, §10.5).
 * Model: quiz purpose (flash for chhota/medium, pro for bada+, effort high, 270 s timeout).
 */
export async function generateQuiz(
  input: QuizRequestBody,
  signal: AbortSignal,
  user: AuthUser,
): Promise<Quiz> {
  const { model } = createChatModel({ tier: input.tier, purpose: 'quiz', hasImages: false })
  const timeoutMs = resolveModelChoice({
    tier: input.tier,
    purpose: 'quiz',
    hasImages: false,
  }).timeoutMs
  const timeout = createTimeoutSignal(signal, timeoutMs)

  try {
    const draft = await obtainQuizDraft(
      (method) => invokeStructuredQuizDraft(input, model, method, timeout.signal, user),
      {
        expectedCount: input.count,
        signal: timeout.signal,
        timedOut: timeout.timedOut,
      },
    )
    return shapeQuiz(draft, input.difficulty)
  } finally {
    timeout.cleanup()
  }
}
