// server/ai/studio-artifact.ts, the studio HTML artifact pipeline
// (plan: docs/plans/2026-12-16-studio-generative-ui.md, Task 4).
// One optional JSON design brief (mechanic + art style + facts), then one
// streamed raw-HTML build call, then a cheap static check and at most one
// repair call before the artifact is emitted. Generated HTML is only ever
// rendered inside the sandboxed artifact frame; this module never runs it.
import { Script } from 'node:vm'
import { z } from 'zod'
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import type { BaseMessage } from '@langchain/core/messages'
import type { AIMessageChunk } from '@langchain/core/messages'
import { LIMITS } from '../../shared/limits.ts'
import { StudioDesignBriefSchema } from '../../shared/schemas.ts'
import { stripEmDashes } from '../../shared/text.ts'
import type {
  ApiErrorCode,
  StudioArtifact,
  StudioArtifactKind,
  StudioArtifactMeta,
  StudioDesignBrief,
  StudioModelChoice,
  StudioStreamEvent,
  TierId,
  VisualMode,
} from '../../shared/types.ts'
import { createChatModel, sessionCallOptions } from './model.ts'
import { resolveModelChoice } from './models.ts'
import type { ModelPurpose } from './models.ts'
import {
  buildBriefPrompt,
  buildCheatSheetHtmlPrompt,
  buildGameHtmlPrompt,
  buildRepairPrompt,
  buildReviseHtmlPrompt,
  buildVisualHtmlPrompt,
} from './prompts/studio.ts'
import type { StudioPrompt } from './prompts/studio.ts'
import type { PersonaConfig, SoulPayload, StudioDeviceInfo, ContextChunk } from '../../shared/types.ts'

const IDLE_TIMEOUT_MS = 45_000
const PROGRESS_INTERVAL_MS = 500

export type StudioArtifactBase = {
  threadId: string
  tier: TierId
  persona: PersonaConfig
  soul: SoulPayload
  prompt: string
  topic?: string
  model: StudioModelChoice
  device: StudioDeviceInfo
  transcript: string
  context: ContextChunk[]
}

export type StudioArtifactStreamInput = StudioArtifactBase & {
  kind: StudioArtifactKind
  mode?: VisualMode
  recentStyles?: string[]
  recentMechanics?: string[]
}

export type StudioArtifactReviseInput = StudioArtifactBase & {
  kind: StudioArtifactKind
  mode?: VisualMode
  previousHtml: string
  title: string
}

export type StudioArtifactRepairInput = StudioArtifactBase & {
  kind: StudioArtifactKind
  mode?: VisualMode
  html: string
  errors: string[]
}

export type StudioStreamEmitter = (event: StudioStreamEvent) => void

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

function errorName(error: unknown): string {
  if (error instanceof Error) return error.name || 'Error'
  return typeof error
}

/** Short non-content detail for server logs (status + error code only). */
function safeErrorDetail(error: unknown): string {
  const status = readStatus(error)
  const code = (error as { code?: unknown; lc_error_code?: unknown } | null)?.code
  const lc = (error as { lc_error_code?: unknown } | null)?.lc_error_code
  return [status !== undefined ? `status=${status}` : '', typeof code === 'string' ? `code=${code}` : '', typeof lc === 'string' ? `lc=${lc}` : '']
    .filter(Boolean)
    .join(' ')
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

// ---------------------------------------------------------------------------
// Chunk text + run metadata
// ---------------------------------------------------------------------------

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

function chunkFinishReason(chunk: AIMessageChunk): string | null {
  const metadata = chunk.response_metadata as { finish_reason?: unknown } | undefined
  return typeof metadata?.finish_reason === 'string' ? metadata.finish_reason : null
}

// ---------------------------------------------------------------------------
// Model plumbing
// ---------------------------------------------------------------------------

function modelFor(input: StudioArtifactBase, purpose: ModelPurpose) {
  const { model } = createChatModel({
    tier: input.tier,
    purpose,
    hasImages: false,
    modelPreference: input.model,
  })
  const { timeoutMs, model: modelId } = resolveModelChoice({
    tier: input.tier,
    purpose,
    hasImages: false,
    modelPreference: input.model,
  })
  return { model, timeoutMs, modelId }
}

function messagesFor(prompt: StudioPrompt): BaseMessage[] {
  return [new SystemMessage(prompt.system), new HumanMessage(prompt.user)]
}

function safeLogValue(value: string | undefined, max = 40): string {
  if (!value) return '-'
  return value.replace(/[\r\n]+/g, ' ').slice(0, max)
}

// The provider occasionally writes a brief field a little over the shared caps
// (e.g. a 300-char `layout`). Parse with a shape-only schema, then normalise
// and clip into `StudioDesignBriefSchema` instead of losing the whole brief.
const BriefDraftSchema = z.object({
  title: z.string(),
  mechanic: z.string(),
  artStyle: z.string(),
  layout: z.string(),
  levels: z.array(z.string()).min(1),
  keyFacts: z.array(z.string()).min(1),
  avoid: z.array(z.string()).default([]),
})

function briefText(value: string, max: number): string {
  return stripEmDashes(value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim())
    .slice(0, max)
    .trim()
}

type BriefDraft = z.input<typeof BriefDraftSchema>

function normaliseBrief(raw: BriefDraft): StudioDesignBrief | null {
  const levels = raw.levels
    .map((item) => briefText(item, 240))
    .filter((item) => item.length > 0)
    .slice(0, 4)
  const keyFacts = raw.keyFacts
    .map((item) => briefText(item, 240))
    .filter((item) => item.length > 0)
    .slice(0, 10)
  const avoid = (raw.avoid ?? [])
    .map((item) => briefText(item, 200))
    .filter((item) => item.length > 0)
    .slice(0, 8)
  const candidate = {
    title: briefText(raw.title, LIMITS.persona.tagline),
    mechanic: briefText(raw.mechanic, 120),
    artStyle: briefText(raw.artStyle, 120),
    layout: briefText(raw.layout, 400),
    levels,
    keyFacts,
    avoid,
  }
  if (
    candidate.title.length === 0 ||
    candidate.mechanic.length === 0 ||
    candidate.artStyle.length === 0 ||
    candidate.layout.length === 0
  ) {
    return null
  }
  const parsed = StudioDesignBriefSchema.safeParse(candidate)
  return parsed.success ? parsed.data : null
}

async function tryBrief(
  input: StudioArtifactStreamInput,
  signal: AbortSignal,
): Promise<StudioDesignBrief | null> {
  const { model, timeoutMs } = modelFor(input, 'studio-brief')
  const guard = createStreamGuard(signal, timeoutMs, timeoutMs)
  try {
    const prompt = buildBriefPrompt({
      kind: input.kind,
      mode: input.mode,
      persona: input.persona,
      soul: input.soul,
      prompt: input.prompt,
      topic: input.topic,
      device: input.device,
      transcript: input.transcript,
      context: input.context,
      recentStyles: input.recentStyles,
      recentMechanics: input.recentMechanics,
    })
    const structured = model.withStructuredOutput(BriefDraftSchema, { method: 'jsonMode' })
    const raw = await structured.invoke(
      messagesFor(prompt),
      sessionCallOptions(input.threadId, guard.signal, {
        purpose: 'studio-brief',
        tier: input.tier,
        personaId: input.persona.id,
      }),
    )
    const brief = normaliseBrief(raw)
    if (!brief) console.error(`[studio] ${input.kind} brief invalid`)
    return brief
  } catch (error) {
    if (signal.aborted) return null
    const reason = guard.timedOut() || guard.idle() ? 'timeout' : errorName(error)
    console.error(`[studio] ${input.kind} brief failed (${reason}) ${safeErrorDetail(error)}`)
    return null
  } finally {
    guard.cleanup()
  }
}

type StreamRun = {
  text: string
  finishReason: string | null
  clientAborted: boolean
  errorCode: ApiErrorCode | null
}

async function runHtmlStream(opts: {
  purpose: 'studio-build' | 'studio-repair'
  kind: StudioArtifactKind
  input: StudioArtifactBase
  prompt: StudioPrompt
  emit: StudioStreamEmitter
  signal: AbortSignal
}): Promise<StreamRun> {
  const { model, timeoutMs } = modelFor(opts.input, opts.purpose)
  const guard = createStreamGuard(opts.signal, timeoutMs, IDLE_TIMEOUT_MS)
  let text = ''
  let finishReason: string | null = null
  let lastEmit = 0
  try {
    const rawStream = await model.stream(
      messagesFor(opts.prompt),
      sessionCallOptions(opts.input.threadId, guard.signal, {
        purpose: opts.purpose,
        tier: opts.input.tier,
        personaId: opts.input.persona.id,
      }),
    )
    for await (const chunk of rawStream) {
      if (opts.signal.aborted) return { text, finishReason, clientAborted: true, errorCode: null }
      guard.touch()
      const piece = chunkText(chunk)
      if (piece.length > 0) {
        text += piece
        const now = Date.now()
        if (now - lastEmit >= PROGRESS_INTERVAL_MS) {
          lastEmit = now
          opts.emit({ type: 'progress', chars: text.length })
        }
      }
      const reason = chunkFinishReason(chunk)
      if (reason) finishReason = reason
    }
    if (opts.signal.aborted) return { text, finishReason, clientAborted: true, errorCode: null }
    if (text.length > 0 && text.length !== lastEmit) opts.emit({ type: 'progress', chars: text.length })
    return { text, finishReason, clientAborted: false, errorCode: null }
  } catch (error) {
    if (opts.signal.aborted) return { text, finishReason, clientAborted: true, errorCode: null }
    if (guard.timedOut() || guard.idle()) {
      console.error(`[studio] ${opts.kind} ${guard.timedOut() ? 'UPSTREAM_TIMEOUT' : 'idle timeout'}`)
      return { text, finishReason, clientAborted: false, errorCode: 'UPSTREAM_TIMEOUT' }
    }
    const code = upstreamErrorCode(error)
    console.error(`[studio] ${opts.kind} ${opts.purpose} failed (${errorName(error)}) ${safeErrorDetail(error)} ${code}`)
    return { text, finishReason, clientAborted: false, errorCode: code }
  } finally {
    guard.cleanup()
  }
}

// ---------------------------------------------------------------------------
// Static check + metadata
// ---------------------------------------------------------------------------

const FORBIDDEN_PATTERNS: readonly { label: string; pattern: RegExp }[] = [
  { label: 'external src/href URL', pattern: /\b(?:src|href)\s*=\s*["']?\s*https?:\/\//i },
  { label: 'external url()', pattern: /url\(\s*["']?\s*https?:\/\//i },
  { label: 'fetch()', pattern: /\bfetch\s*\(/ },
  { label: 'XMLHttpRequest', pattern: /\bXMLHttpRequest\b/ },
  { label: 'WebSocket', pattern: /\bWebSocket\b/ },
  { label: 'EventSource', pattern: /\bEventSource\b/ },
  { label: 'importScripts', pattern: /\bimportScripts\s*\(/ },
  { label: 'dynamic import()', pattern: /\bimport\s*\(/ },
  { label: 'new Worker', pattern: /\bnew\s+Worker\b/ },
  { label: '<iframe>', pattern: /<iframe\b/i },
  { label: '<object>', pattern: /<object\b/i },
  { label: '<embed>', pattern: /<embed\b/i },
  { label: '<base>', pattern: /<base\b/i },
  { label: '<meta http-equiv>', pattern: /<meta\b[^>]*\bhttp-equiv\b/i },
  { label: '<form action>', pattern: /<form\b[^>]*\baction\s*=/i },
  { label: 'localStorage', pattern: /\blocalStorage\b/ },
  { label: 'sessionStorage', pattern: /\bsessionStorage\b/ },
  { label: 'indexedDB', pattern: /\bindexedDB\b/ },
  { label: 'document.cookie', pattern: /\bdocument\.cookie\b/ },
  { label: 'eval()', pattern: /\beval\s*\(/ },
  { label: 'new Function', pattern: /\bnew\s+Function\b/ },
]

export type ArtifactCheckResult =
  | { ok: true; html: string; meta: StudioArtifactMeta }
  | { ok: false; reason: string; repairable: boolean }

function decodeBasicEntities(value: string): string {
  return value
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
}

function cleanMetaText(value: string, max: number): string {
  return stripEmDashes(decodeBasicEntities(value).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, max).trim()
}

function readMetaTags(html: string): Map<string, string> {
  const out = new Map<string, string>()
  const tags = html.match(/<meta\b[^>]*>/gi) ?? []
  const attrRe = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g
  for (const tag of tags) {
    let name = ''
    let content = ''
    let matches = 0
    attrRe.lastIndex = 0
    let match: RegExpExecArray | null
    while ((match = attrRe.exec(tag)) !== null) {
      const attr = (match[1] ?? '').toLowerCase()
      const value = match[2] ?? match[3] ?? match[4] ?? ''
      if (attr === 'name') name = value.trim().toLowerCase()
      else if (attr === 'content') content = value
      matches += 1
    }
    if (matches > 0 && name && !out.has(name)) out.set(name, content)
  }
  return out
}

function readTitleTag(html: string): string {
  const match = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)
  return match?.[1] ?? ''
}

/** Reads `<meta name="nini:*">` metadata with safe fallbacks from `<title>` and the request. */
export function readArtifactMeta(
  html: string,
  kind: StudioArtifactKind,
  fallback?: { title?: string; topic?: string },
): StudioArtifactMeta {
  const metas = readMetaTags(html)
  const title =
    cleanMetaText(metas.get('nini:title') ?? '', LIMITS.persona.tagline) ||
    cleanMetaText(readTitleTag(html), LIMITS.persona.tagline) ||
    cleanMetaText(fallback?.title ?? '', LIMITS.persona.tagline) ||
    'NiNi Studio'
  const description =
    cleanMetaText(metas.get('nini:description') ?? '', 220) ||
    cleanMetaText(metas.get('description') ?? '', 220) ||
    (kind === 'game'
      ? 'Khel ke samjho, ratna nahi.'
      : kind === 'cheatsheet'
        ? 'Ek page, poora revision.'
        : 'Ek page, poora concept.')
  const topic =
    cleanMetaText(fallback?.topic ?? '', LIMITS.memory.text) ||
    cleanMetaText(metas.get('nini:topic') ?? '', LIMITS.memory.text) ||
    title
  const meta: StudioArtifactMeta = { title, topic, description }
  if (kind === 'game') {
    const mechanic = cleanMetaText(metas.get('nini:mechanic') ?? '', 80)
    const howToRaw = cleanMetaText(metas.get('nini:howto') ?? '', 600)
    if (mechanic) meta.mechanic = mechanic
    if (howToRaw) {
      const steps = howToRaw
        .split('|')
        .map((step) => step.trim())
        .filter((step) => step.length > 0)
        .slice(0, 6)
      if (steps.length > 0) meta.howToPlay = steps
    }
  }
  const artStyle = cleanMetaText(metas.get('nini:style') ?? '', 80)
  if (artStyle) meta.artStyle = artStyle
  return meta
}

function normaliseHtmlDocument(raw: string): string {
  let text = raw.trim()
  text = text.replace(/^```(?:html|HTML)?\s*/, '')
  text = text.replace(/\s*```\s*$/, '')
  text = text.trim()
  const htmlStart = text.search(/<html[\s>]/i)
  if (htmlStart > 0 && !/^<!doctype\s+html/i.test(text)) {
    text = `<!doctype html>\n${text.slice(htmlStart)}`
  }
  return text
}

function inlineScripts(html: string): string[] {
  const scripts: string[] = []
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi
  let match: RegExpExecArray | null
  while ((match = re.exec(html)) !== null) {
    const attrs = (match[1] ?? '').toLowerCase()
    const body = match[2] ?? ''
    if (body.trim().length === 0) continue
    const typeMatch = /\btype\s*=\s*["']?([a-z0-9/+.-]+)/i.exec(attrs)
    const type = typeMatch?.[1]?.toLowerCase() ?? ''
    if (type && type !== 'text/javascript' && type !== 'application/javascript' && type !== 'module') continue
    scripts.push(body)
  }
  return scripts
}

function compileScripts(html: string): string | null {
  const scripts = inlineScripts(html)
  for (let index = 0; index < scripts.length; index += 1) {
    const code = scripts[index] ?? ''
    try {
      // Compile only, never run: catches syntax errors before the frame tries to load it.
      new Script(code, { filename: `artifact-script-${index}.js` })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'syntax error'
      return message.slice(0, 160)
    }
  }
  return null
}

/**
 * Cheap server-side check of a generated HTML artifact (plan Task 4 Step 3):
 * document shape, size, forbidden APIs/resources and JS syntax (compiled, not run).
 */
export function checkArtifactHtml(
  rawHtml: string,
  kind: StudioArtifactKind,
  fallback?: { title?: string; topic?: string },
): ArtifactCheckResult {
  const html = normaliseHtmlDocument(rawHtml)
  if (!/^<!doctype\s+html/i.test(html) || !/<\/html>\s*$/i.test(html)) {
    return { ok: false, reason: 'document is incomplete (missing <!doctype html> or closing </html>)', repairable: false }
  }
  if (html.length < LIMITS.studioHtmlMinChars || html.length > LIMITS.studioHtmlMaxChars) {
    return {
      ok: false,
      reason: `document length ${html.length} is outside ${LIMITS.studioHtmlMinChars}-${LIMITS.studioHtmlMaxChars} characters`,
      repairable: false,
    }
  }
  const found = FORBIDDEN_PATTERNS.filter((item) => item.pattern.test(html)).map((item) => item.label)
  if (found.length > 0) {
    return { ok: false, reason: `forbidden API or resource used: ${[...new Set(found)].join(', ')}`, repairable: true }
  }
  const syntaxError = compileScripts(html)
  if (syntaxError) {
    return { ok: false, reason: `JavaScript syntax error: ${syntaxError}`, repairable: true }
  }
  return {
    ok: true,
    html: stripEmDashes(html),
    meta: readArtifactMeta(html, kind, fallback),
  }
}

// ---------------------------------------------------------------------------
// Artifact orchestration
// ---------------------------------------------------------------------------

function buildPromptFor(input: StudioArtifactStreamInput, brief: StudioDesignBrief | null): StudioPrompt {
  const base = {
    persona: input.persona,
    soul: input.soul,
    prompt: input.prompt,
    topic: input.topic,
    device: input.device,
    transcript: input.transcript,
    context: input.context,
    brief,
  }
  if (input.kind === 'game') return buildGameHtmlPrompt(base)
  if (input.kind === 'cheatsheet') return buildCheatSheetHtmlPrompt(base)
  return buildVisualHtmlPrompt({ ...base, mode: input.mode ?? 'nini' })
}

async function repairOnce(opts: {
  kind: StudioArtifactKind
  mode?: VisualMode
  input: StudioArtifactBase
  html: string
  errors: string[]
  emit: StudioStreamEmitter
  signal: AbortSignal
}): Promise<{ html: string; meta: StudioArtifactMeta } | null> {
  const prompt = buildRepairPrompt({ kind: opts.kind, html: opts.html.slice(0, LIMITS.studioHtmlMaxChars), errors: opts.errors })
  const run = await runHtmlStream({
    purpose: 'studio-repair',
    kind: opts.kind,
    input: opts.input,
    prompt,
    emit: opts.emit,
    signal: opts.signal,
  })
  if (run.clientAborted || run.errorCode || run.finishReason === 'length') return null
  const check = checkArtifactHtml(run.text, opts.kind, { topic: opts.input.topic })
  if (!check.ok) return null
  return { html: check.html, meta: check.meta }
}

function logDone(opts: {
  kind: StudioArtifactKind
  input: StudioArtifactBase
  modelId: string
  meta: StudioArtifactMeta
  chars: number
  repaired: boolean
  startedAt: number
  stage: string
}): void {
  console.info(
    `[studio] ${opts.kind} ${opts.stage} ms=${Date.now() - opts.startedAt} tier=${opts.input.tier} model=${opts.modelId} mechanic=${safeLogValue(opts.meta.mechanic)} style=${safeLogValue(opts.meta.artStyle)} chars=${opts.chars} repaired=${opts.repaired}`,
  )
}

/**
 * Generates a fresh studio HTML artifact: optional design brief, streamed build,
 * static check, and at most one repair. Emits `brief`, `progress`, then `done`
 * or `error`. Never throws for expected failures and never emits after abort.
 */
export async function streamStudioArtifact(
  input: StudioArtifactStreamInput,
  emit: StudioStreamEmitter,
  signal: AbortSignal,
): Promise<void> {
  const startedAt = Date.now()
  const brief = await tryBrief(input, signal)
  if (signal.aborted) return
  if (brief) emit({ type: 'brief', brief })

  const prompt = buildPromptFor(input, brief)
  const run = await runHtmlStream({
    purpose: 'studio-build',
    kind: input.kind,
    input,
    prompt,
    emit,
    signal,
  })
  if (run.clientAborted || signal.aborted) return
  if (run.errorCode) {
    emit({ type: 'error', code: run.errorCode })
    return
  }
  if (run.finishReason === 'length') {
    console.error(`[studio] ${input.kind} truncated (finish_reason=length)`)
    emit({ type: 'error', code: 'UPSTREAM_ERROR' })
    return
  }

  const check = checkArtifactHtml(run.text, input.kind, { topic: input.topic, title: brief?.title })
  if (check.ok) {
    const artifact: StudioArtifact = { ...check.meta, kind: input.kind, html: check.html }
    logDone({
      kind: input.kind,
      input,
      modelId: modelFor(input, 'studio-build').modelId,
      meta: check.meta,
      chars: check.html.length,
      repaired: false,
      startedAt,
      stage: 'done',
    })
    emit({ type: 'done', artifact })
    return
  }

  console.error(`[studio] ${input.kind} check failed repairable=${check.repairable}: ${check.reason.slice(0, 200)}`)
  if (!check.repairable) {
    emit({ type: 'error', code: 'UPSTREAM_ERROR' })
    return
  }

  const repaired = await repairOnce({
    kind: input.kind,
    mode: input.mode,
    input,
    html: normaliseHtmlDocument(run.text),
    errors: [check.reason],
    emit,
    signal,
  })
  if (signal.aborted) return
  if (!repaired) {
    emit({ type: 'error', code: 'UPSTREAM_ERROR' })
    return
  }
  const artifact: StudioArtifact = { ...repaired.meta, kind: input.kind, html: repaired.html, repaired: true }
  logDone({
    kind: input.kind,
    input,
    modelId: modelFor(input, 'studio-repair').modelId,
    meta: repaired.meta,
    chars: repaired.html.length,
    repaired: true,
    startedAt,
    stage: 'done',
  })
  emit({ type: 'done', artifact })
}

/** Revises an existing artifact (full HTML rewrite from the previous document). */
export async function streamReviseStudioArtifact(
  input: StudioArtifactReviseInput,
  emit: StudioStreamEmitter,
  signal: AbortSignal,
): Promise<void> {
  const startedAt = Date.now()
  const prompt = buildReviseHtmlPrompt({
    kind: input.kind,
    persona: input.persona,
    soul: input.soul,
    device: input.device,
    title: input.title,
    previousHtml: input.previousHtml,
    changeRequest: input.prompt,
    originalTopic: input.topic,
    transcript: input.transcript,
    context: input.context,
    mode: input.mode,
  })
  const run = await runHtmlStream({
    purpose: 'studio-build',
    kind: input.kind,
    input,
    prompt,
    emit,
    signal,
  })
  if (run.clientAborted || signal.aborted) return
  if (run.errorCode) {
    emit({ type: 'error', code: run.errorCode })
    return
  }
  if (run.finishReason === 'length') {
    emit({ type: 'error', code: 'UPSTREAM_ERROR' })
    return
  }
  const check = checkArtifactHtml(run.text, input.kind, { topic: input.topic, title: input.title })
  if (check.ok) {
    logDone({
      kind: input.kind,
      input,
      modelId: modelFor(input, 'studio-build').modelId,
      meta: check.meta,
      chars: check.html.length,
      repaired: false,
      startedAt,
      stage: 'revise',
    })
    emit({ type: 'done', artifact: { ...check.meta, kind: input.kind, html: check.html } })
    return
  }
  console.error(`[studio] ${input.kind} revise check failed repairable=${check.repairable}: ${check.reason.slice(0, 200)}`)
  if (!check.repairable) {
    emit({ type: 'error', code: 'UPSTREAM_ERROR' })
    return
  }
  const repaired = await repairOnce({
    kind: input.kind,
    mode: input.mode,
    input,
    html: normaliseHtmlDocument(run.text),
    errors: [check.reason],
    emit,
    signal,
  })
  if (signal.aborted) return
  if (!repaired) {
    emit({ type: 'error', code: 'UPSTREAM_ERROR' })
    return
  }
  emit({ type: 'done', artifact: { ...repaired.meta, kind: input.kind, html: repaired.html, repaired: true } })
}

/** Repairs a broken artifact (runtime errors reported by the frame or static check failures). */
export async function streamRepairStudioArtifact(
  input: StudioArtifactRepairInput,
  emit: StudioStreamEmitter,
  signal: AbortSignal,
): Promise<void> {
  const startedAt = Date.now()
  const repaired = await repairOnce({
    kind: input.kind,
    mode: input.mode,
    input,
    html: input.html,
    errors: input.errors,
    emit,
    signal,
  })
  if (signal.aborted) return
  if (!repaired) {
    emit({ type: 'error', code: 'UPSTREAM_ERROR' })
    return
  }
  logDone({
    kind: input.kind,
    input,
    modelId: modelFor(input, 'studio-repair').modelId,
    meta: repaired.meta,
    chars: repaired.html.length,
    repaired: true,
    startedAt,
    stage: 'repair',
  })
  emit({ type: 'done', artifact: { ...repaired.meta, kind: input.kind, html: repaired.html, repaired: true } })
}
