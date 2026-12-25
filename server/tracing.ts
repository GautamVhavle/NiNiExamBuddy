// server/tracing.ts, optional LangSmith tracing hook (docs/ai-engineering §11).
// Off by default: tracing turns on only when any LangChain/LangSmith tracing flag
// (LANGSMITH_TRACING, LANGSMITH_TRACING_V2, LANGCHAIN_TRACING, LANGCHAIN_TRACING_V2)
// is truthy AND an API key (LANGSMITH_API_KEY or legacy LANGCHAIN_API_KEY) is present.
// Env is wired lazily before the first model call, so a normal deployment
// (vars unset or false) has zero behavior change. Never logs the key or trace payloads.
// Privacy: whenever any tracing flag is active, inputs and outputs are forced hidden by
// default (LANGSMITH_HIDE_INPUTS/OUTPUTS and legacy LANGCHAIN_HIDE_INPUTS/OUTPUTS = true)
// so message/attachment content never leaves the function unless explicitly opted out
// with a literal 'false' on either alias.
import { createHash } from 'node:crypto'
import { PROMPT_VERSION } from '../shared/prompt-version.ts'
import type { TierId } from '../shared/types.ts'
import type { AuthUser } from './auth.ts'

/** Stable pseudonymous account key for traces; never raw Auth0 sub, email or name. */
function hashUserId(sub: string): string {
  return createHash('sha256').update(sub).digest('hex').slice(0, 16)
}

export const DEFAULT_LANGSMITH_PROJECT = 'niniexambuddy'

export type TracingState = { enabled: boolean; project: string | null }

export type TraceContext = {
  purpose: string
  tier: TierId
  personaId: string
  /** Verified caller identity (docs/operations.md, Authentication). */
  user?: AuthUser
}

export type TraceRunConfig = {
  runName: string
  tags: string[]
  metadata: Record<string, string>
}

function readEnv(name: string): string {
  return process.env[name]?.trim() ?? ''
}

const TRACING_FLAGS = [
  'LANGSMITH_TRACING_V2',
  'LANGCHAIN_TRACING_V2',
  'LANGSMITH_TRACING',
  'LANGCHAIN_TRACING',
] as const

function flagIsTruthy(name: string): boolean {
  const value = readEnv(name).toLowerCase()
  return value === 'true' || value === '1'
}

function tracingFlagActive(): boolean {
  return TRACING_FLAGS.some(flagIsTruthy)
}

function apiKeyFromEnv(): string {
  return readEnv('LANGSMITH_API_KEY') || readEnv('LANGCHAIN_API_KEY')
}

let loggedOnce = false

/** Hide flag defaults to true; only an explicit `false` on either alias turns payload capture on. */
function hideFlag(modern: string, legacy: string): 'true' | 'false' {
  return readEnv(modern).toLowerCase() === 'false' || readEnv(legacy).toLowerCase() === 'false'
    ? 'false'
    : 'true'
}

/**
 * Wires the LangSmith env vars LangChain JS reads (modern `LANGSMITH_*` names plus the
 * legacy `LANGCHAIN_*` aliases) when tracing is enabled by any of the four tracing
 * flags. Hide flags are forced to safe defaults whenever a tracing flag is active,
 * even before a key is found, so LangChain can never capture payloads unguarded.
 * Idempotent and safe to call before every model creation; returns the effective state.
 */
export function ensureTracingFromEnv(): TracingState {
  if (!tracingFlagActive()) return { enabled: false, project: null }

  const hideInputs = hideFlag('LANGSMITH_HIDE_INPUTS', 'LANGCHAIN_HIDE_INPUTS')
  const hideOutputs = hideFlag('LANGSMITH_HIDE_OUTPUTS', 'LANGCHAIN_HIDE_OUTPUTS')
  process.env.LANGSMITH_HIDE_INPUTS = hideInputs
  process.env.LANGSMITH_HIDE_OUTPUTS = hideOutputs
  process.env.LANGCHAIN_HIDE_INPUTS = hideInputs
  process.env.LANGCHAIN_HIDE_OUTPUTS = hideOutputs

  const apiKey = apiKeyFromEnv()
  if (apiKey.length === 0) return { enabled: false, project: null }

  const project =
    readEnv('LANGSMITH_PROJECT') || readEnv('LANGCHAIN_PROJECT') || DEFAULT_LANGSMITH_PROJECT

  process.env.LANGSMITH_TRACING = 'true'
  process.env.LANGSMITH_TRACING_V2 = 'true'
  process.env.LANGSMITH_API_KEY = apiKey
  process.env.LANGSMITH_PROJECT = project
  process.env.LANGCHAIN_TRACING = 'true'
  process.env.LANGCHAIN_TRACING_V2 = 'true'
  process.env.LANGCHAIN_API_KEY = apiKey
  process.env.LANGCHAIN_PROJECT = project

  if (!loggedOnce) {
    loggedOnce = true
    // Safe metadata only, never the key, prompts or payloads.
    console.info(`[tracing] LangSmith tracing enabled project=${project}`)
  }

  return { enabled: true, project }
}

/**
 * Tags/metadata for LangSmith runs (docs/ai-engineering §11). When the call
 * came from an authenticated request, only a one-way hashed account id rides
 * along as metadata (never raw sub, email, name, tags, inputs or outputs).
 */
export function traceRunConfig(trace: TraceContext): TraceRunConfig {
  const metadata: Record<string, string> = {
    purpose: trace.purpose,
    tier: trace.tier,
    personaId: trace.personaId,
    promptVersion: PROMPT_VERSION,
  }
  if (trace.user) {
    metadata.userIdHash = hashUserId(trace.user.sub)
  }
  return {
    runName: trace.purpose,
    tags: [trace.purpose, trace.tier, trace.personaId, PROMPT_VERSION],
    metadata,
  }
}
