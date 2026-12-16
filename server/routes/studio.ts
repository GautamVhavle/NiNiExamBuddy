// server/routes/studio.ts, POST endpoints for the three studio generators:
// /api/studio/game, /game/revise, /cheatsheet and /visual. Structured output
// uses zod + functionCalling, retries once with jsonMode and once more on an
// invalid draft, and never logs learner content.
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import type { BaseMessage } from '@langchain/core/messages'
import { Hono } from 'hono'
import type { z } from 'zod'
import { LIMITS } from '../../shared/limits.ts'
import { stripEmDashes } from '../../shared/text.ts'
import {
  CheatSheetDraftSchema,
  CheatSheetRequestSchema,
  GamePlanSchema,
  GameRequestSchema,
  GameReviseRequestSchema,
  VisualDraftSchema,
  VisualRequestSchema,
} from '../../shared/schemas.ts'
import type { GamePlan, CheatSheetDraft, VisualDraft } from '../../shared/schemas.ts'
import type {
  ApiErrorCode,
  CheatSheetData,
  GamePayload,
  GameRequestBody,
  GameReviseRequestBody,
  StudioBaseRequestBody,
  StudioFormFactor,
  VisualRequestBody,
  VisualisationData,
} from '../../shared/types.ts'
import { extractGamePlan, renderGameHtml } from '../ai/game-template.ts'
import { createChatModel, sessionCallOptions } from '../ai/model.ts'
import { resolveModelChoice } from '../ai/models.ts'
import {
  buildCheatSheetPrompt,
  buildGamePrompt,
  buildGameRevisionPrompt,
  buildVisualPrompt,
} from '../ai/prompts/studio.ts'
import type { StudioPrompt, StudioPromptFormat } from '../ai/prompts/studio.ts'
import { readJsonBody } from '../http/body.ts'
import { ApiError } from '../http/errors.ts'
import { guardModelRequest } from '../http/guard.ts'

export const studio = new Hono()

// Explicit UTF-8 byte length keeps large game payloads (plan + full HTML)
// well-framed through the serverless response pipeline.
function jsonResponse(value: unknown): Response {
  const body = JSON.stringify(value)
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': String(new TextEncoder().encode(body).byteLength),
    },
  })
}

const STRUCTURED_METHODS = ['functionCalling', 'jsonMode'] as const satisfies readonly StudioPromptFormat[]
const MAX_ATTEMPTS = 2

type StudioPurpose = 'game' | 'cheatsheet' | 'visual'

// ---------------------------------------------------------------------------
// Upstream error mapping (safe codes only, never content)
// ---------------------------------------------------------------------------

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

function upstreamErrorCode(error: unknown): ApiErrorCode {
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

type TimeoutSignal = {
  signal: AbortSignal
  timedOut: () => boolean
  cleanup: () => void
}

function createTimeoutSignal(parent: AbortSignal, timeoutMs: number): TimeoutSignal {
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

// ---------------------------------------------------------------------------
// Text normalisation
// ---------------------------------------------------------------------------

function cleanText(text: string, max: number): string {
  return stripEmDashes(text.replace(/\s+/g, ' ').trim()).slice(0, max).trim()
}

function cleanMultiline(text: string, max: number): string {
  return stripEmDashes(text.trim()).slice(0, max).trim()
}

function cleanList(items: string[], maxItems: number, maxChars: number, minItems = 0): string[] {
  const out = items
    .map((item) => cleanText(item, maxChars))
    .filter((item) => item.length > 0)
    .slice(0, maxItems)
  return out.length >= minItems ? out : []
}

function splitGraphemes(value: string): string[] {
  if (typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    return Array.from(segmenter.segment(value), (entry) => entry.segment)
  }
  return Array.from(value)
}

function cleanEmoji(value: string, fallback: string): string {
  const trimmed = value.trim()
  return trimmed ? splitGraphemes(trimmed).slice(0, 2).join('') : fallback
}

function shapeGame(draft: GamePlan, device: StudioFormFactor): GamePayload | null {
  const title = cleanText(draft.title, LIMITS.persona.tagline)
  const topic = cleanText(draft.topic, 60)
  const description = cleanText(draft.description, 220)
  const coachName = cleanText(draft.coachName, 40)
  const coachEmoji = cleanEmoji(draft.coachEmoji, '🦉')
  const sceneEmoji = cleanEmoji(draft.sceneEmoji, '🎮')
  const battleCry = cleanText(draft.battleCry, 100)
  const hook = cleanText(draft.hook, 180)
  const explanation = cleanMultiline(draft.explanation, 2000)
  const formula = draft.formula ? cleanText(draft.formula, 140) : ''
  if (!title || !topic || !description || !coachName || !battleCry || !hook || explanation.length < 20) {
    return null
  }
  const traps = cleanList(draft.traps, 3, 140, 1)
  const howToPlay = cleanList(draft.howToPlay, 5, 140, 3)
  if (traps.length === 0 || howToPlay.length < 3) return null
  const rounds: GamePlan['rounds'] = []
  for (const round of draft.rounds) {
    const roundExplanation = cleanText(round.explanation, 200)
    const prompt = cleanText(round.prompt, 220)
    const options = round.options.map((option) => ({
      text: cleanText(option.text, 120),
      feedback: cleanText(option.feedback, 160) || roundExplanation,
    }))
    if (
      !prompt ||
      !roundExplanation ||
      options.length < 3 ||
      options.length > 4 ||
      options.some((option) => !option.text) ||
      round.correctIndex < 0 ||
      round.correctIndex >= options.length
    ) {
      return null
    }
    rounds.push({
      scene: cleanEmoji(round.scene, sceneEmoji),
      prompt,
      hint: cleanText(round.hint, 120) || 'Rule yaad karo aur dhyaan se socho.',
      options,
      correctIndex: round.correctIndex,
      explanation: roundExplanation,
    })
  }
  if (rounds.length < 5 || rounds.length > 6) return null
  const winMessage = cleanText(draft.winMessage, 140)
  const loseMessage = cleanText(draft.loseMessage, 140)
  if (!winMessage || !loseMessage) return null
  const plan: GamePlan = {
    title,
    topic,
    description,
    theme: draft.theme,
    coachName,
    coachEmoji,
    sceneEmoji,
    battleCry,
    hook,
    explanation,
    ...(formula ? { formula } : {}),
    traps,
    howToPlay,
    rounds,
    winMessage,
    loseMessage,
  }
  const html = renderGameHtml(plan, device)
  if (html.length > LIMITS.gameHtmlMaxChars) return null
  const summary = [
    hook,
    explanation,
    formula ? `Formula: ${formula}` : '',
    traps.length > 0 ? `Traps:\n- ${traps.join('\n- ')}` : '',
  ]
    .filter((part) => part.length > 0)
    .join('\n\n')
    .slice(0, LIMITS.gameExplanationChars)
  if (summary.length < 20) return null
  return {
    title,
    topic,
    description,
    howToPlay,
    explanation: summary,
    html,
  }
}

function shapeCheatSheet(draft: CheatSheetDraft): CheatSheetData | null {
  const title = cleanText(draft.title, LIMITS.persona.tagline)
  const topic = cleanText(draft.topic, LIMITS.memory.text)
  const hook = cleanText(draft.hook, 260)
  const metaphor = cleanText(draft.metaphor, 240)
  if (!title || !topic || !hook) return null
  const sections = draft.sections
    .map((section) => ({
      heading: cleanText(section.heading, 80),
      badge: cleanText(section.badge, 24),
      points: cleanList(section.points, LIMITS.cheatSheetPointsMax, LIMITS.studioTextItemChars),
    }))
    .filter((section) => section.heading.length > 0 && section.points.length > 0)
    .slice(0, LIMITS.cheatSheetSectionsMax)
  if (sections.length < 2) return null
  const formulas = draft.formulas
    .map((formula) => ({
      name: cleanText(formula.name, 80),
      formula: cleanText(formula.formula, 200),
      note: cleanText(formula.note, 200),
    }))
    .filter((formula) => formula.name.length > 0 && formula.formula.length > 0)
    .slice(0, 6)
  const mnemonics = cleanList(draft.mnemonics, 3, 220, 1)
  const examples = draft.examples
    .map((example) => ({
      prompt: cleanText(example.prompt, 260),
      steps: cleanList(example.steps, 5, 220, 1),
      answer: cleanText(example.answer, 220),
    }))
    .filter(
      (example) =>
        example.prompt.length > 0 && example.steps.length > 0 && example.answer.length > 0,
    )
    .slice(0, 2)
  const traps = cleanList(draft.traps, 4, 220, 1)
  const quickRecall = cleanList(draft.quickRecall, 5, 180, 2)
  if (mnemonics.length === 0 || examples.length === 0 || traps.length === 0 || quickRecall.length < 2) {
    return null
  }
  return {
    title,
    topic,
    hook,
    metaphor,
    sections,
    formulas,
    mnemonics,
    examples,
    traps,
    quickRecall,
  }
}

function shapeVisual(draft: VisualDraft): VisualisationData | null {
  const title = cleanText(draft.title, LIMITS.persona.tagline)
  const subtitle = cleanText(draft.subtitle, 110)
  const topic = cleanText(draft.topic, LIMITS.memory.text)
  const bigIdea = cleanText(draft.bigIdea, 230)
  if (!title || !subtitle || !topic || !bigIdea) return null
  const sections = draft.sections
    .map((section) => ({
      heading: cleanText(section.heading, 45),
      points: cleanList(section.points, 3, 100, 2),
    }))
    .filter((section) => section.heading.length > 0 && section.points.length >= 2)
    .slice(0, 4)
  const flow = draft.flow
    .map((step) => ({
      label: cleanText(step.label, 45),
      detail: cleanText(step.detail, 70),
    }))
    .filter((step) => step.label.length > 0)
    .slice(0, 4)
  if (sections.length < 2 || flow.length < 2) return null
  const formulas = draft.formulas
    .map((formula) => ({
      name: cleanText(formula.name, 50),
      formula: cleanText(formula.formula, 80),
      note: cleanText(formula.note, 60),
    }))
    .filter((formula) => formula.name.length > 0 && formula.formula.length > 0)
    .slice(0, 3)
  const example = {
    question: cleanText(draft.example.question, 130),
    steps: cleanList(draft.example.steps, 3, 80, 1),
    answer: cleanText(draft.example.answer, 100),
  }
  const memoryHook = cleanText(draft.memoryHook, 110)
  const traps = cleanList(draft.traps, 3, 100, 1)
  const quickRecall = cleanList(draft.quickRecall, 4, 60, 2)
  const takeaway = cleanText(draft.takeaway, 110)
  if (
    example.question.length === 0 ||
    example.steps.length === 0 ||
    example.answer.length === 0 ||
    !memoryHook ||
    traps.length === 0 ||
    quickRecall.length < 2 ||
    !takeaway
  ) {
    return null
  }
  return {
    title,
    subtitle,
    topic,
    bigIdea,
    sections,
    flow,
    formulas,
    example,
    memoryHook,
    traps,
    quickRecall,
    takeaway,
  }
}

// ---------------------------------------------------------------------------
// Structured call plumbing
// ---------------------------------------------------------------------------

type StructuredRun<TDraft, TResult> = {
  purpose: StudioPurpose
  input: StudioBaseRequestBody
  schema: z.ZodType<TDraft>
  schemaName: string
  buildPrompt: (format: StudioPromptFormat) => StudioPrompt
  shape: (draft: TDraft) => TResult | null
  signal: AbortSignal
}

async function runStructured<TDraft, TResult>({
  purpose,
  input,
  schema,
  schemaName,
  buildPrompt,
  shape,
  signal,
}: StructuredRun<TDraft, TResult>): Promise<TResult> {
  const { model } = createChatModel({
    tier: input.tier,
    purpose,
    hasImages: false,
    modelPreference: input.model,
  })
  const timeoutMs = resolveModelChoice({
    tier: input.tier,
    purpose,
    hasImages: false,
    modelPreference: input.model,
  }).timeoutMs
  const timeout = createTimeoutSignal(signal, timeoutMs)
  const startedAt = Date.now()

  try {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      for (const method of STRUCTURED_METHODS) {
        if (timeout.signal.aborted) {
          console.error(`[studio] ${purpose} UPSTREAM_TIMEOUT`)
          throw new ApiError('UPSTREAM_TIMEOUT')
        }
        const prompt = buildPrompt(method)
        const messages: BaseMessage[] = [
          new SystemMessage(prompt.system),
          new HumanMessage(prompt.user),
        ]
        const callStartedAt = Date.now()
        try {
          const structured = model.withStructuredOutput(schema, {
            method,
            name: schemaName,
          })
          const raw = await structured.invoke(
            messages,
            sessionCallOptions(input.threadId, timeout.signal, {
              purpose,
              tier: input.tier,
              personaId: input.persona.id,
            }),
          )
          const parsed = schema.safeParse(raw)
          if (parsed.success) {
            const shaped = shape(parsed.data)
            if (shaped !== null) {
              console.info(
                `[studio] ${purpose} done ms=${Date.now() - startedAt} attempt=${attempt} method=${method}`,
              )
              return shaped
            }
          }
          console.error(
            `[studio] ${purpose} attempt=${attempt} ${method} invalid (${Date.now() - callStartedAt}ms)`,
          )
        } catch (error) {
          if (timeout.signal.aborted || timeout.timedOut()) {
            console.error(`[studio] ${purpose} UPSTREAM_TIMEOUT`)
            throw new ApiError('UPSTREAM_TIMEOUT')
          }
          const code = upstreamErrorCode(error)
          if (code !== 'UPSTREAM_ERROR') {
            console.error(`[studio] ${purpose} ${code}`)
            throw new ApiError(code)
          }
          const errorName = error instanceof Error ? error.name : 'unknown'
          console.error(
            `[studio] ${purpose} attempt=${attempt} ${method} failed (${Date.now() - callStartedAt}ms) ${errorName}`,
          )
        }
      }
    }
    console.error(`[studio] ${purpose} UPSTREAM_ERROR`)
    throw new ApiError('UPSTREAM_ERROR')
  } finally {
    timeout.cleanup()
  }
}

function logRequest(kind: StudioPurpose, input: StudioBaseRequestBody): void {
  console.info(
    `[studio] request kind=${kind} tier=${input.tier} persona=${input.persona.id} model=${input.model} device=${input.device.formFactor}`,
  )
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

studio.post('/game', async (c) => {
  const blocked = guardModelRequest(c.req.raw)
  if (blocked) return blocked
  const parsed = await readJsonBody(c.req.raw, LIMITS.requestMaxBytes)
  const result = GameRequestSchema.safeParse(parsed)
  if (!result.success) throw new ApiError('BAD_REQUEST')
  const input: GameRequestBody = result.data
  logRequest('game', input)
  const game = await runStructured({
    purpose: 'game',
    input,
    schema: GamePlanSchema,
    schemaName: 'study_game_plan',
    buildPrompt: (format) =>
      buildGamePrompt({
        persona: input.persona,
        soul: input.soul,
        prompt: input.prompt,
        topic: input.topic,
        device: input.device,
        transcript: input.transcript,
        context: input.context,
        format,
      }),
    shape: (draft) => shapeGame(draft, input.device.formFactor),
    signal: c.req.raw.signal,
  })
  return jsonResponse(game)
})

studio.post('/game/revise', async (c) => {
  const blocked = guardModelRequest(c.req.raw)
  if (blocked) return blocked
  const parsed = await readJsonBody(c.req.raw, LIMITS.requestMaxBytes)
  const result = GameReviseRequestSchema.safeParse(parsed)
  if (!result.success) throw new ApiError('BAD_REQUEST')
  const input: GameReviseRequestBody = result.data
  logRequest('game', input)
  const extracted = extractGamePlan(input.previousHtml)
  const previousPlan = extracted ? (GamePlanSchema.safeParse(extracted).data ?? null) : null
  const game = await runStructured({
    purpose: 'game',
    input,
    schema: GamePlanSchema,
    schemaName: 'study_game_plan',
    buildPrompt: (format) =>
      buildGameRevisionPrompt({
        persona: input.persona,
        soul: input.soul,
        device: input.device,
        title: input.title,
        previousPlan,
        changeRequest: input.prompt,
        originalPrompt: input.originalPrompt,
        originalTopic: input.originalTopic,
        transcript: input.transcript,
        context: input.context,
        format,
      }),
    shape: (draft) => shapeGame(draft, input.device.formFactor),
    signal: c.req.raw.signal,
  })
  return jsonResponse(game)
})

studio.post('/cheatsheet', async (c) => {
  const blocked = guardModelRequest(c.req.raw)
  if (blocked) return blocked
  const parsed = await readJsonBody(c.req.raw, LIMITS.requestMaxBytes)
  const result = CheatSheetRequestSchema.safeParse(parsed)
  if (!result.success) throw new ApiError('BAD_REQUEST')
  const input: StudioBaseRequestBody = result.data
  logRequest('cheatsheet', input)
  const sheet = await runStructured({
    purpose: 'cheatsheet',
    input,
    schema: CheatSheetDraftSchema,
    schemaName: 'cheat_sheet',
    buildPrompt: (format) =>
      buildCheatSheetPrompt({
        persona: input.persona,
        soul: input.soul,
        prompt: input.prompt,
        topic: input.topic,
        device: input.device,
        transcript: input.transcript,
        context: input.context,
        format,
      }),
    shape: shapeCheatSheet,
    signal: c.req.raw.signal,
  })
  return jsonResponse(sheet)
})

studio.post('/visual', async (c) => {
  const blocked = guardModelRequest(c.req.raw)
  if (blocked) return blocked
  const parsed = await readJsonBody(c.req.raw, LIMITS.requestMaxBytes)
  const result = VisualRequestSchema.safeParse(parsed)
  if (!result.success) throw new ApiError('BAD_REQUEST')
  const input: VisualRequestBody = result.data
  logRequest('visual', input)
  const visual = await runStructured({
    purpose: 'visual',
    input,
    schema: VisualDraftSchema,
    schemaName: 'one_page_visual',
    buildPrompt: (format) =>
      buildVisualPrompt({
        persona: input.persona,
        soul: input.soul,
        prompt: input.prompt,
        topic: input.topic,
        mode: input.mode,
        device: input.device,
        transcript: input.transcript,
        context: input.context,
        format,
      }),
    shape: shapeVisual,
    signal: c.req.raw.signal,
  })
  return jsonResponse(visual)
})
