// server/ai/studio-verify.ts, the separate AI verification pass for cheat
// sheets and one-page visuals. One structured call (no HTML, JSON verdict only)
// inspects the generated document against the learner request and the studio
// rules; its issues become the feedback for the fix call that follows.
// Verification is advisory: when the call fails or times out, the pipeline
// falls back to static checks and runtime frame verification instead of failing
// the artifact.
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import type { BaseMessage } from '@langchain/core/messages'
import type { ChatDeepSeek } from '@langchain/deepseek'
import { z } from 'zod'
import { stripEmDashes } from '../../shared/text.ts'
import type { TierId, VisualMode } from '../../shared/types.ts'
import type { AuthUser } from '../auth.ts'
import { createChatModel, sessionCallOptions } from './model.ts'
import type { SessionCallOptions } from './model.ts'
import { resolveModelChoice } from './models.ts'
import { buildVerifyPrompt } from './prompts/studio.ts'
import type { StudioBasePromptInput } from './prompts/studio.ts'
import { sanitiseUntrusted } from './safety.ts'
import { stripStudioKit } from './studio-kit.ts'

export type StudioVerifySeverity = 'blocker' | 'major' | 'minor'

export type StudioVerifyIssue = {
  area: string
  severity: StudioVerifySeverity
  problem: string
  fix: string
}

export type StudioVerifyResult = {
  verdict: 'pass' | 'fix'
  summary: string
  issues: StudioVerifyIssue[]
}

const STRUCTURED_METHODS = ['functionCalling', 'jsonMode'] as const
type StructuredMethod = (typeof STRUCTURED_METHODS)[number]

const MAX_ISSUES = 8
const AREA_MAX = 24
const TEXT_MAX = 260
const SUMMARY_MAX = 240

// Permissive on purpose: the provider occasionally returns a synonym for
// severity ('high', 'critical'), a 'fail' verdict or slightly long strings.
// Strict zod validation here used to throw away the whole verification; all
// values are cleaned, capped and re-classified in normaliseVerifyResult.
const StudioVerifyDraftSchema = z.object({
  verdict: z.string().optional(),
  summary: z.string().optional(),
  issues: z
    .array(
      z.object({
        area: z.string().optional(),
        severity: z.string().optional(),
        problem: z.string().optional(),
        fix: z.string().optional(),
      }),
    )
    .optional(),
})

function normaliseSeverity(value: string | undefined): StudioVerifySeverity {
  const key = (value ?? '').trim().toLowerCase()
  if (key === 'blocker' || key === 'critical' || key === 'fatal' || key === 'high') return 'blocker'
  if (key === 'minor' || key === 'low' || key === 'nit' || key === 'polish') return 'minor'
  return 'major'
}

type TimeoutSignal = { signal: AbortSignal; cleanup: () => void }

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

function toMessages(system: string, user: string): BaseMessage[] {
  return [new SystemMessage(system), new HumanMessage(user)]
}

/** Normalises a raw structured result: safe strings, capped issues, verdict derived from severity. */
export function normaliseVerifyResult(raw: unknown): StudioVerifyResult | null {
  const parsed = StudioVerifyDraftSchema.safeParse(raw)
  if (!parsed.success) return null
  const issues: StudioVerifyIssue[] = []
  for (const item of parsed.data.issues ?? []) {
    const problem = stripEmDashes(sanitiseUntrusted(item.problem ?? '', TEXT_MAX))
    if (problem.length === 0) continue
    const fix = stripEmDashes(sanitiseUntrusted(item.fix ?? '', TEXT_MAX))
    const area = sanitiseUntrusted(item.area ?? '', AREA_MAX).toLowerCase() || 'general'
    issues.push({ area, severity: normaliseSeverity(item.severity), problem, fix })
    if (issues.length >= MAX_ISSUES) break
  }
  const summary = stripEmDashes(sanitiseUntrusted(parsed.data.summary ?? '', SUMMARY_MAX))
  const rawVerdict = (parsed.data.verdict ?? '').trim().toLowerCase()
  const hasBlocking = issues.some((issue) => issue.severity !== 'minor')
  const verdict: StudioVerifyResult['verdict'] =
    hasBlocking || (rawVerdict !== 'pass' && summary.length > 0) ? 'fix' : 'pass'
  return { verdict, summary, issues }
}

/** Formats verifier issues as feedback lines for the fix prompt. */
export function verifyFeedbackLines(result: StudioVerifyResult): string[] {
  const lines = result.issues
    .filter((issue) => issue.severity !== 'minor')
    .map(
      (issue) =>
        `[${issue.severity} · ${issue.area}] ${issue.problem}${issue.fix ? ` Fix: ${issue.fix}` : ''}`,
    )
  if (lines.length === 0 && result.verdict === 'fix' && result.summary.length > 0) {
    lines.push(`[major · review] ${result.summary}`)
  }
  return lines
}

async function callStructuredVerify(
  model: ChatDeepSeek,
  messages: BaseMessage[],
  callOptionsFor: (signal: AbortSignal) => SessionCallOptions,
  signal: AbortSignal,
  timeoutMs: number,
): Promise<StudioVerifyResult | null> {
  const deadline = Date.now() + timeoutMs
  const fallbackReserve = Math.min(12_000, Math.ceil(timeoutMs * 0.3))
  const firstAttemptCap = Math.max(2_000, timeoutMs - fallbackReserve)

  for (let index = 0; index < STRUCTURED_METHODS.length; index += 1) {
    if (signal.aborted) return null
    const method = STRUCTURED_METHODS[index] as StructuredMethod
    const remaining = deadline - Date.now()
    if (remaining <= 0) return null
    const attemptBudget = index === 0 ? Math.min(remaining, firstAttemptCap) : remaining
    const attempt = createTimeoutSignal(signal, attemptBudget)
    try {
      const structured = model.withStructuredOutput(StudioVerifyDraftSchema, {
        method,
        name: 'studio_verification',
      })
      const raw = await structured.invoke(messages, callOptionsFor(attempt.signal))
      const normalised = normaliseVerifyResult(raw)
      if (normalised) return normalised
      if (!attempt.signal.aborted) {
        console.error(`[studio] verify ${method} returned an invalid verdict`)
      }
    } catch (error) {
      if (!attempt.signal.aborted) {
        const name = error instanceof Error ? error.name : typeof error
        console.error(`[studio] verify ${method} failed (${name})`)
      }
    } finally {
      attempt.cleanup()
    }
  }
  return null
}

export type VerifyStudioArtifactArgs = {
  kind: 'cheatsheet' | 'visual'
  mode?: VisualMode
  base: StudioBasePromptInput
  threadId: string
  tier: TierId
  signal: AbortSignal
  user: AuthUser
  /** Raw build HTML without the kit stylesheet. */
  html: string
  staticIssues: string[]
}

/**
 * Runs the separate verification call. Never throws; returns `null` when the
 * verifier is unavailable so the caller can fall back to static checks.
 */
export async function verifyStudioArtifact(
  args: VerifyStudioArtifactArgs,
): Promise<{ result: StudioVerifyResult | null; ms: number }> {
  const startedAt = Date.now()
  if (args.signal.aborted) return { result: null, ms: 0 }
  try {
    const { model } = createChatModel({
      tier: args.tier,
      purpose: 'studio-verify',
      hasImages: false,
    })
    const { timeoutMs } = resolveModelChoice({
      tier: args.tier,
      purpose: 'studio-verify',
      hasImages: false,
    })
    const prompt = buildVerifyPrompt({
      kind: args.kind,
      ...(args.mode ? { mode: args.mode } : {}),
      base: args.base,
      html: stripStudioKit(args.html),
      staticIssues: args.staticIssues,
    })
    const messages = toMessages(prompt.system, prompt.user)
    const result = await callStructuredVerify(
      model,
      messages,
      (signal) =>
        sessionCallOptions(args.threadId, signal, {
          purpose: 'studio-verify',
          tier: args.tier,
          personaId: args.base.persona.id,
          user: args.user,
        }),
      args.signal,
      timeoutMs,
    )
    return { result, ms: Date.now() - startedAt }
  } catch {
    return { result: null, ms: Date.now() - startedAt }
  }
}
