// server/ai/side-calls.ts, best-effort side-calls after the chat reply completes:
// title, digest (suggestions + concept), thread-memory compaction and memory ops.
// Implements docs/ai-engineering §5, §6.3, §8, §9, §10.4. Side-calls run in parallel,
// each with its own timeout, `functionCalling` → `jsonMode` retry and zod validation;
// failures are dropped and can never fail the main reply (Review Focus 5).
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import type { BaseMessage } from '@langchain/core/messages'
import type { ChatDeepSeek } from '@langchain/deepseek'
import { z } from 'zod'
import { LIMITS } from '../../shared/limits.ts'
import { cleanMemeLine, cleanMemeLines, getMemeTemplate } from '../../shared/memes.ts'
import type { MemeTemplate } from '../../shared/memes.ts'
import { isDeniedMemoryText } from '../../shared/memory-safety.ts'
import { stripEmDashes } from '../../shared/text.ts'
import {
  MemoryOpsSchema,
  ThreadMemorySchema,
  TitleSchema,
} from '../../shared/schemas.ts'
import type {
  Feedback,
  LearnProbe,
  LearnProbeOption,
  LearnScope,
  MemeData,
  MemoryKind,
  MemoryOps,
  NiniUIMessage,
  PersonaConfig,
  SelfLearnNote,
  Soul,
  SoulPayload,
  ThreadMemory,
} from '../../shared/types.ts'
import type { AuthUser } from '../auth.ts'
import { createChatModel, sessionCallOptions } from './model.ts'
import type { SessionCallOptions } from './model.ts'
import { resolveModelChoice } from './models.ts'
import type { ModelPurpose } from './models.ts'
import {
  buildCompactionPrompt,
  buildDigestPrompt,
  buildLearnProbePrompt,
  buildMemePrompt,
  buildMemoryOpsPrompt,
  buildTitlePrompt,
} from './prompts/side-calls.ts'
import type {
  CompactionPromptMessage,
  DigestHistoryTurn,
  SideCallPrompt,
} from './prompts/side-calls.ts'
import { createMeme, looksLikeDistress, MEME_MIN_REPLY_CHARS } from './memes.ts'
import { filterMemoryOps, sanitiseUntrusted } from './safety.ts'

const SIDE_CALL_TIER = 'medium' // utility purposes route to flash/low via PURPOSE_PARAMS
const STRUCTURED_METHODS = ['functionCalling', 'jsonMode'] as const
type StructuredMethod = (typeof STRUCTURED_METHODS)[number]

const TITLE_MAX = LIMITS.persona.tagline // matches TitleSchema in shared/schemas.ts
const SUGGESTION_MAX = 70 // §10.4, ≤ 70 chars each
// Some provider models occasionally leak CJK glyphs into Roman-script Hinglish
// suggestions; drop those runs instead of showing garbled chips.
const FOREIGN_SCRIPT_RUNS = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]+/g
const CONCEPT_TEXT_MAX = LIMITS.soul.examGoal // matches DigestSchema
const LEARN_KINDS: readonly MemoryKind[] = ['preference', 'struggle', 'strength', 'goal', 'interest', 'fact']
const THREAD_MEMORY_SUMMARY_MAX = 2_500 // §5, summary ≤ 250 words (schema cap)
const THREAD_MEMORY_ITEM_MAX = 80 // §5, each list item ≤ 80 chars
const THREAD_MEMORY_LIST_MAX = 8 // §5, each list ≤ 8 items
const MESSAGE_ID_MAX = 128 // matches ID_MAX in shared/schemas.ts

// §10.4, compaction returns ThreadMemory without `upToMessageId`; the server anchors it
// to the last compacted message id (docs/ai-engineering §5).
const ThreadMemoryDraftSchema = ThreadMemorySchema.omit({ upToMessageId: true })

// The model is told "exactly 3" suggestions, but a fourth suggestion (or a
// sentence slightly over 70 chars) is a common harmless drift. Parse with a
// tolerant draft shape and normalise down to the strict DigestSchema contract
// instead of throwing the whole digest away on a zod tuple mismatch.
const DigestDraftSchema = z.object({
  suggestions: z.array(z.string().trim().min(1).max(140)).min(1).max(6),
  concept: z
    .object({
      name: z.string().trim().min(1).max(140),
      subject: z.string().max(140).nullable().optional(),
    })
    .nullable()
    .optional(),
})

const MemeDraftSchema = z.object({
  template: z.string().trim().max(64).nullable().optional(),
  lines: z.array(z.string().max(140)).max(6).optional(),
})

const LearnProbeDraftSchema = z.object({
  probe: z
    .object({
      question: z.string().trim().max(240),
      scope: z.string().trim().max(16).optional(),
      kind: z.string().trim().max(24).optional(),
      options: z
        .array(
          z.object({
            label: z.string().trim().max(120),
            insight: z.string().trim().max(240),
          }),
        )
        .max(6),
    })
    .nullable()
    .optional(),
})

type MemeDraftParse =
  | { ok: true; template: MemeTemplate | null; lines: string[] }
  | { ok: false; reason: string }

/**
 * Validates one model pick against the curated catalog: template id, exact
 * line count, one caption per slot and each within the template's line budget.
 * A failure carries a safe reason the correction attempt can act on.
 */
function parseMemeDraft(raw: unknown): MemeDraftParse {
  const parsed = MemeDraftSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      ok: false,
      reason:
        'The response did not match { "template": string | null, "lines": string[] }.',
    }
  }
  const templateId = (parsed.data.template ?? '').trim()
  const rawLines = parsed.data.lines ?? []
  if (templateId.length === 0) return { ok: true, template: null, lines: [] }
  const template = getMemeTemplate(templateId)
  if (!template) {
    return {
      ok: false,
      reason: `Unknown template id "${sanitiseUntrusted(templateId, 24)}". Use one exact id from <memegen_templates>.`,
    }
  }
  const lines = cleanMemeLines(template, rawLines)
  if (!lines) {
    const lengths = rawLines
      .map((line) => cleanMemeLine(line).length)
      .join(', ')
    return {
      ok: false,
      reason: `Template "${template.id}" needs exactly ${template.lines} line${template.lines === 1 ? '' : 's'}, one per slot in order, each non-empty and at most ${template.lineMax} chars. You sent ${rawLines.length} line(s) of lengths: ${lengths || '(none)'}. Pick a template that fits your joke or rewrite it to fit exactly.`,
    }
  }
  return { ok: true, template, lines }
}

export type SideCallArgs = {
  threadId: string
  learnerText: string
  replyText: string
  persona: PersonaConfig
  wantTitle: boolean
  wantMemoryOps: boolean
  compact?: NiniUIMessage[]
  threadMemory?: ThreadMemory
  /** Earlier conversation turns (before the latest user message), oldest first. */
  history?: DigestHistoryTurn[]
  /** Learner profile for personalising the optional meme captions. */
  soulProfile?: Soul | null
  /** True only when the client settings and cadence allow a meme this turn. */
  wantMeme?: boolean
  /** Scoped self-learning notes already on file for this chat/folder. */
  learnNotes?: SelfLearnNote[]
  /** Folder name when the chat lives in a folder (probe scope hints). */
  learnFolderName?: string
  /** True only when client cadence allows one occasional self-learning probe. */
  wantLearnProbe?: boolean
  /** Recent feedback stamps, oldest to newest (probe context). */
  recentFeedback?: Feedback[]
  memories: SoulPayload['memories']
  signal: AbortSignal
  /** Verified caller identity, carried into LangSmith run metadata. */
  user: AuthUser
}

export type SideCallResults = {
  title?: string
  suggestions?: string[]
  concept?: { name: string; subject?: string }
  threadMemory?: ThreadMemory
  memoryOps?: MemoryOps
  meme?: MemeData
  learnProbe?: LearnProbe
}

type DigestResult = {
  suggestions: string[]
  concept?: { name: string; subject?: string }
}

// ---------------------------------------------------------------------------------------------
// Call plumbing: per-call timeout + structured output retry
// ---------------------------------------------------------------------------------------------

type TimeoutSignal = { signal: AbortSignal; cleanup: () => void }

/** Bounds one side-call (both attempts) while still honouring the request abort signal. */
function createTimeoutSignal(parent: AbortSignal, timeoutMs: number): TimeoutSignal {
  const controller = new AbortController()
  const onAbort = () => controller.abort()

  if (parent.aborted) controller.abort()
  else parent.addEventListener('abort', onAbort, { once: true })

  const timer = setTimeout(() => controller.abort(), timeoutMs)

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer)
      parent.removeEventListener('abort', onAbort)
    },
  }
}

type StructuredInvoke = (
  model: ChatDeepSeek,
  method: StructuredMethod,
  callOptions: SessionCallOptions,
) => Promise<unknown>

/**
 * Runs one utility call: `functionCalling` structured output, retrying once with `jsonMode`
 * (§9). Each attempt gets its own slice of the purpose timeout (the fallback keeps a
 * reserve so the retry is actually reachable when the first attempt hangs or errors).
 * Any parse/provider failure resolves to `undefined`. Logs only the purpose/method, never content.
 */
async function callStructured(
  purpose: ModelPurpose,
  threadId: string,
  personaId: string,
  signal: AbortSignal,
  user: AuthUser,
  invoke: StructuredInvoke,
): Promise<unknown> {
  let model: ChatDeepSeek
  try {
    model = createChatModel({ tier: SIDE_CALL_TIER, purpose, hasImages: false }).model
  } catch {
    console.error(`[side-calls] ${purpose} model init failed`)
    return undefined
  }

  const timeoutMs = resolveModelChoice({
    tier: SIDE_CALL_TIER,
    purpose,
    hasImages: false,
  }).timeoutMs
  const deadline = Date.now() + timeoutMs
  // Keep a small reserve for the jsonMode fallback without cutting the primary
  // functionCalling attempt short on cold starts or long replies.
  const fallbackReserve = Math.min(3000, Math.ceil(timeoutMs * 0.2))
  const firstAttemptCap = Math.max(1000, timeoutMs - fallbackReserve)

  try {
    for (let index = 0; index < STRUCTURED_METHODS.length; index += 1) {
      if (signal.aborted) return undefined
      const method = STRUCTURED_METHODS[index]
      if (!method) continue
      const remaining = deadline - Date.now()
      if (remaining <= 0) return undefined
      const attemptBudget = index === 0 ? Math.min(remaining, firstAttemptCap) : remaining
      const attempt = createTimeoutSignal(signal, attemptBudget)
      try {
        const result = await invoke(
          model,
          method,
          sessionCallOptions(threadId, attempt.signal, {
            purpose,
            tier: SIDE_CALL_TIER,
            personaId,
            user,
          }),
        )
        if (result !== undefined && result !== null) return result
        if (!attempt.signal.aborted) {
          console.error(`[side-calls] ${purpose} ${method} returned no result`)
        }
      } catch {
        if (!attempt.signal.aborted) {
          console.error(`[side-calls] ${purpose} ${method} failed`)
        }
      } finally {
        attempt.cleanup()
      }
    }
    return undefined
  } catch {
    return undefined
  }
}

function toMessages(prompt: SideCallPrompt): BaseMessage[] {
  return [new SystemMessage(prompt.system), new HumanMessage(prompt.user)]
}

function messageText(message: NiniUIMessage): string {
  const texts: string[] = []
  for (const part of message.parts) {
    if (part.type !== 'text') continue
    const text = (part as { text?: unknown }).text
    if (typeof text === 'string' && text.length > 0) texts.push(text)
  }
  return texts.join('\n')
}

function sanitiseList(items: string[], countMax: number, itemMax: number): string[] {
  return items
    .slice(0, countMax)
    .map((item) => stripEmDashes(sanitiseUntrusted(item, itemMax)))
    .filter((item) => item.length > 0)
}

// ---------------------------------------------------------------------------------------------
// Title
// ---------------------------------------------------------------------------------------------

function normaliseTitle(raw: string): string | undefined {
  let title = stripEmDashes(sanitiseUntrusted(raw, TITLE_MAX))
  title = title.replace(/^["'“”‘’]+/, '').replace(/["'“”‘’]+$/, '').trim()
  title = title.replace(/[.!?,;:…]+$/u, '').trim()
  title = sanitiseUntrusted(title, TITLE_MAX)
  return title.length > 0 ? title : undefined
}

async function runTitleTask(args: SideCallArgs): Promise<string | undefined> {
  const raw = await callStructured(
    'title',
    args.threadId,
    args.persona.id,
    args.signal,
    args.user,
    async (model, method, callOptions) => {
      const prompt = buildTitlePrompt({
        personaName: args.persona.name,
        learnerText: args.learnerText,
        replyText: args.replyText,
        format: method,
      })
      const structured = model.withStructuredOutput(TitleSchema, { method, name: 'title' })
      return structured.invoke(toMessages(prompt), callOptions)
    },
  )

  const parsed = TitleSchema.safeParse(raw)
  if (!parsed.success) return undefined
  return normaliseTitle(parsed.data.title)
}

// ---------------------------------------------------------------------------------------------
// Digest, suggestions + concept (always runs)
// ---------------------------------------------------------------------------------------------

async function runDigestTask(args: SideCallArgs): Promise<DigestResult | undefined> {
  const raw = await callStructured(
    'digest',
    args.threadId,
    args.persona.id,
    args.signal,
    args.user,
    async (model, method, callOptions) => {
      const prompt = buildDigestPrompt({
        personaName: args.persona.name,
        learnerText: args.learnerText,
        replyText: args.replyText,
        history: args.history,
        threadMemory: args.threadMemory,
        format: method,
      })
      const structured = model.withStructuredOutput(DigestDraftSchema, { method, name: 'digest' })
      return structured.invoke(toMessages(prompt), callOptions)
    },
  )

  const parsed = DigestDraftSchema.safeParse(raw)
  if (!parsed.success) return undefined

  const learnerKey = sanitiseUntrusted(args.learnerText, SUGGESTION_MAX).toLowerCase()
  const seen = new Set<string>()
  const suggestions: string[] = []
  for (const item of parsed.data.suggestions) {
    const clean = stripEmDashes(
      sanitiseUntrusted(item.replace(FOREIGN_SCRIPT_RUNS, ' '), SUGGESTION_MAX),
    ).trim()
    const key = clean.toLowerCase()
    if (clean.length === 0 || key === learnerKey || seen.has(key)) continue
    seen.add(key)
    suggestions.push(clean)
    if (suggestions.length === 3) break
  }
  if (suggestions.length === 0) return undefined

  const result: DigestResult = { suggestions }
  const conceptRaw = parsed.data.concept
  if (conceptRaw) {
    const name = stripEmDashes(sanitiseUntrusted(conceptRaw.name, CONCEPT_TEXT_MAX))
    if (name.length > 0) {
      const subject = conceptRaw.subject
        ? stripEmDashes(sanitiseUntrusted(conceptRaw.subject, CONCEPT_TEXT_MAX))
        : ''
      result.concept = subject.length > 0 ? { name, subject } : { name }
    }
  }

  return result
}

// ---------------------------------------------------------------------------------------------
// Compaction, merge previous ThreadMemory with the overflow messages (§5)
// ---------------------------------------------------------------------------------------------

async function runCompactionTask(args: SideCallArgs): Promise<ThreadMemory | undefined> {
  const compact = args.compact ?? []
  if (compact.length === 0) return undefined

  const lastMessage = compact[compact.length - 1]
  const anchorId = lastMessage.id.trim()
  if (anchorId.length === 0 || anchorId.length > MESSAGE_ID_MAX) return undefined

  const messages: CompactionPromptMessage[] = []
  for (const message of compact) {
    if (message.role !== 'user' && message.role !== 'assistant') continue
    const text = messageText(message)
    if (text.length === 0) continue
    messages.push({ role: message.role, text })
  }

  const raw = await callStructured(
    'compaction',
    args.threadId,
    args.persona.id,
    args.signal,
    args.user,
    async (model, method, callOptions) => {
      const prompt = buildCompactionPrompt({
        threadMemory: args.threadMemory,
        messages,
        format: method,
      })
      const structured = model.withStructuredOutput(ThreadMemoryDraftSchema, {
        method,
        name: 'thread_memory',
      })
      return structured.invoke(toMessages(prompt), callOptions)
    },
  )

  const draft = ThreadMemoryDraftSchema.safeParse(raw)
  if (!draft.success) return undefined

  const summary = stripEmDashes(sanitiseUntrusted(draft.data.summary, THREAD_MEMORY_SUMMARY_MAX))
  const concepts = sanitiseList(
    draft.data.concepts,
    THREAD_MEMORY_LIST_MAX,
    THREAD_MEMORY_ITEM_MAX,
  )
  const struggles = sanitiseList(
    draft.data.struggles,
    THREAD_MEMORY_LIST_MAX,
    THREAD_MEMORY_ITEM_MAX,
  )
  const openLoops = sanitiseList(
    draft.data.openLoops,
    THREAD_MEMORY_LIST_MAX,
    THREAD_MEMORY_ITEM_MAX,
  )

  if (
    summary.length === 0 &&
    concepts.length === 0 &&
    struggles.length === 0 &&
    openLoops.length === 0
  ) {
    return undefined
  }

  const parsed = ThreadMemorySchema.safeParse({
    summary,
    concepts,
    struggles,
    openLoops,
    upToMessageId: anchorId,
  })
  return parsed.success ? parsed.data : undefined
}

// ---------------------------------------------------------------------------------------------
// Memory ops, durable learning facts + deny-list filter (§6.3)
// ---------------------------------------------------------------------------------------------

async function runMemoryOpsTask(args: SideCallArgs): Promise<MemoryOps | undefined> {
  const raw = await callStructured(
    'memory',
    args.threadId,
    args.persona.id,
    args.signal,
    args.user,
    async (model, method, callOptions) => {
      const prompt = buildMemoryOpsPrompt({
        personaName: args.persona.name,
        learnerText: args.learnerText,
        replyText: args.replyText,
        memories: args.memories,
        format: method,
      })
      const structured = model.withStructuredOutput(MemoryOpsSchema, {
        method,
        name: 'memory_ops',
      })
      return structured.invoke(toMessages(prompt), callOptions)
    },
  )

  const parsed = MemoryOpsSchema.safeParse(raw)
  if (!parsed.success) return undefined

  const filtered = filterMemoryOps(parsed.data)
  // The model only sees these notes; ignore hallucinated update/remove ids.
  const knownIds = new Set(args.memories.map((memory) => memory.id))
  const ops: MemoryOps = {
    add: filtered.add.map((item) => ({
      ...item,
      text: stripEmDashes(item.text),
    })),
    update: filtered.update
      .filter((item) => knownIds.has(item.id))
      .map((item) => ({ ...item, text: stripEmDashes(item.text) })),
    remove: filtered.remove.filter((id) => knownIds.has(id)),
  }

  if (ops.add.length === 0 && ops.update.length === 0 && ops.remove.length === 0) {
    return undefined
  }
  return ops
}

// ---------------------------------------------------------------------------------------------
// Occasional meme, curated memegen template + captions (§10.4)
// ---------------------------------------------------------------------------------------------

const MEME_TOTAL_BUDGET_MS = 7_000
const MEME_FIRST_ATTEMPT_MS = 4_500

/**
 * Occasional meme picker: one bounded model call plus at most one correction
 * attempt when the pick breaks a template rule (line count or line length).
 * A valid `null` pick is final; the whole task always fits the digest budget
 * so the reply's finish is never delayed longer than the other side-calls.
 */
async function runMemeTask(args: SideCallArgs): Promise<MemeData | undefined> {
  if (!args.wantMeme) return undefined
  if (args.signal.aborted) return undefined
  if (args.replyText.trim().length < MEME_MIN_REPLY_CHARS) return undefined
  if (looksLikeDistress(args.learnerText)) return undefined

  let model: ChatDeepSeek
  try {
    model = createChatModel({ tier: SIDE_CALL_TIER, purpose: 'meme', hasImages: false }).model
  } catch {
    console.error('[side-calls] meme model init failed')
    return undefined
  }

  const deadline = Date.now() + MEME_TOTAL_BUDGET_MS
  let correction: string | undefined

  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (args.signal.aborted) return undefined
    const remaining = deadline - Date.now()
    if (remaining < 800) return undefined
    const budget = attempt === 0 ? Math.min(remaining, MEME_FIRST_ATTEMPT_MS) : remaining
    const timeout = createTimeoutSignal(args.signal, budget)
    let raw: unknown
    try {
      const prompt = buildMemePrompt({
        personaName: args.persona.name,
        learnerText: args.learnerText,
        replyText: args.replyText,
        learner: args.soulProfile ?? null,
        format: 'functionCalling',
        ...(correction ? { correction } : {}),
      })
      const structured = model.withStructuredOutput(MemeDraftSchema, {
        method: 'functionCalling',
        name: 'meme',
      })
      raw = await structured.invoke(
        toMessages(prompt),
        sessionCallOptions(args.threadId, timeout.signal, {
          purpose: 'meme',
          tier: SIDE_CALL_TIER,
          personaId: args.persona.id,
          user: args.user,
        }),
      )
    } catch {
      if (args.signal.aborted) return undefined
      correction =
        'The previous response failed. Return ONLY the JSON object { "template": "..." | null, "lines": ["..."] } or { "template": null, "lines": [] }.'
      continue
    } finally {
      timeout.cleanup()
    }

    const picked = parseMemeDraft(raw)
    if (picked.ok) {
      if (!picked.template) return undefined
      return createMeme(picked.template.id, picked.lines, args.signal)
    }
    correction = picked.reason
  }

  return undefined
}

// ---------------------------------------------------------------------------------------------
// Self-learning probe, one occasional question about learning preferences (§6.6, §10.4)
// ---------------------------------------------------------------------------------------------

function normaliseLearnProbe(raw: unknown, hasFolder: boolean): LearnProbe | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const record = raw as {
    question?: unknown
    scope?: unknown
    kind?: unknown
    options?: unknown
  }
  if (typeof record.question !== 'string' || !Array.isArray(record.options)) return undefined

  const question = stripEmDashes(
    sanitiseUntrusted(record.question, LIMITS.learn.questionChars),
  ).trim()
  if (question.length === 0) return undefined

  const options: LearnProbeOption[] = []
  const seenLabels = new Set<string>()
  for (const rawOption of record.options.slice(0, LIMITS.learn.optionCount.max + 2)) {
    if (options.length >= LIMITS.learn.optionCount.max) break
    if (!rawOption || typeof rawOption !== 'object') continue
    const option = rawOption as { label?: unknown; insight?: unknown }
    if (typeof option.label !== 'string' || typeof option.insight !== 'string') continue
    const label = stripEmDashes(
      sanitiseUntrusted(option.label, LIMITS.learn.optionLabelChars),
    ).trim()
    const insight = stripEmDashes(
      sanitiseUntrusted(option.insight, LIMITS.learn.optionInsightChars),
    ).trim()
    if (label.length === 0 || insight.length === 0) continue
    if (isDeniedMemoryText(insight)) continue
    const key = label.toLowerCase()
    if (seenLabels.has(key)) continue
    seenLabels.add(key)
    options.push({ id: `opt-${options.length + 1}`, label, insight })
  }
  if (options.length < LIMITS.learn.optionCount.min) return undefined

  const scope: LearnScope =
    record.scope === 'global'
      ? 'global'
      : record.scope === 'folder' && hasFolder
        ? 'folder'
        : 'thread'
  const kind: MemoryKind =
    typeof record.kind === 'string' && LEARN_KINDS.includes(record.kind as MemoryKind)
      ? (record.kind as MemoryKind)
      : 'preference'
  return { question, options, scope, kind }
}

async function runLearnProbeTask(args: SideCallArgs): Promise<LearnProbe | undefined> {
  if (!args.wantLearnProbe) return undefined
  if (args.signal.aborted) return undefined
  const hasFolder = Boolean(args.learnFolderName?.trim())

  const raw = await callStructured(
    'learn-probe',
    args.threadId,
    args.persona.id,
    args.signal,
    args.user,
    async (model, method, callOptions) => {
      const prompt = buildLearnProbePrompt({
        personaName: args.persona.name,
        learnerText: args.learnerText,
        replyText: args.replyText,
        history: args.history,
        threadMemory: args.threadMemory,
        folderName: args.learnFolderName,
        existing: args.learnNotes,
        recentFeedback: args.recentFeedback,
        format: method,
      })
      const structured = model.withStructuredOutput(LearnProbeDraftSchema, {
        method,
        name: 'learn_probe',
      })
      return structured.invoke(toMessages(prompt), callOptions)
    },
  )

  const parsed = LearnProbeDraftSchema.safeParse(raw)
  if (!parsed.success) return undefined
  const probe = parsed.data.probe
  if (!probe) return undefined
  return normaliseLearnProbe(probe, hasFolder)
}

// ---------------------------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------------------------

/**
 * Runs the side-calls in parallel (`Promise.allSettled`): digest always, title when
 * `wantTitle`, compaction when `compact` has messages, memory ops when `wantMemoryOps`.
 * Never throws and never logs content; failed parts are simply omitted.
 */
export async function runSideCalls(args: SideCallArgs): Promise<SideCallResults> {
  if (args.signal.aborted) return {}

  const [
    digestResult,
    titleResult,
    compactionResult,
    memoryResult,
    memeResult,
    learnProbeResult,
  ] = await Promise.allSettled([
    runDigestTask(args),
    args.wantTitle ? runTitleTask(args) : Promise.resolve(undefined),
    args.compact && args.compact.length > 0
      ? runCompactionTask(args)
      : Promise.resolve(undefined),
    args.wantMemoryOps ? runMemoryOpsTask(args) : Promise.resolve(undefined),
    runMemeTask(args),
    runLearnProbeTask(args),
  ])

  const results: SideCallResults = {}

  if (digestResult.status === 'fulfilled' && digestResult.value) {
    results.suggestions = digestResult.value.suggestions
    if (digestResult.value.concept) results.concept = digestResult.value.concept
  }
  if (titleResult.status === 'fulfilled' && titleResult.value) {
    results.title = titleResult.value
  }
  if (compactionResult.status === 'fulfilled' && compactionResult.value) {
    results.threadMemory = compactionResult.value
  }
  if (memoryResult.status === 'fulfilled' && memoryResult.value) {
    results.memoryOps = memoryResult.value
  }
  if (memeResult.status === 'fulfilled' && memeResult.value) {
    results.meme = memeResult.value
  }
  if (learnProbeResult.status === 'fulfilled' && learnProbeResult.value) {
    results.learnProbe = learnProbeResult.value
  }

  return results
}
