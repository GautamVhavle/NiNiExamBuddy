// server/tracing.ts — optional LangSmith tracing hook (docs/ai-engineering §11).
// Off by default: tracing turns on only when LANGSMITH_TRACING=true AND LANGSMITH_API_KEY
// is present. Env is wired lazily before the first model call, so a normal deployment
// (vars unset or false) has zero behavior change. Never logs the key or trace payloads.
// Privacy: inputs and outputs are hidden by default (LANGSMITH_HIDE_INPUTS/OUTPUTS=true)
// so message/attachment content never leaves the function unless explicitly opted out
// with a literal 'false'.
import { PROMPT_VERSION } from '../shared/prompt-version.ts'
import type { TierId } from '../shared/types.ts'

export const DEFAULT_LANGSMITH_PROJECT = 'niniexambuddy'

export type TracingState = { enabled: boolean; project: string | null }

export type TraceContext = {
  purpose: string
  tier: TierId
  personaId: string
}

export type TraceRunConfig = {
  runName: string
  tags: string[]
  metadata: Record<string, string>
}

function readEnv(name: string): string {
  return process.env[name]?.trim() ?? ''
}

function isTracingEnabled(): boolean {
  return (
    readEnv('LANGSMITH_TRACING').toLowerCase() === 'true' &&
    readEnv('LANGSMITH_API_KEY').length > 0
  )
}

let loggedOnce = false

/** Hide flag defaults to true; only an explicit `false` turns payload capture on. */
function hideFlag(name: string): 'true' | 'false' {
  return readEnv(name).toLowerCase() === 'false' ? 'false' : 'true'
}

/**
 * Wires the LangSmith env vars LangChain JS reads (modern `LANGSMITH_*` names plus the
 * legacy `LANGCHAIN_*` aliases) when tracing is explicitly enabled. Idempotent and safe
 * to call before every model creation; returns the effective state for callers.
 */
export function ensureTracingFromEnv(): TracingState {
  if (!isTracingEnabled()) return { enabled: false, project: null }

  const apiKey = readEnv('LANGSMITH_API_KEY')
  const project = readEnv('LANGSMITH_PROJECT') || DEFAULT_LANGSMITH_PROJECT
  const hideInputs = hideFlag('LANGSMITH_HIDE_INPUTS')
  const hideOutputs = hideFlag('LANGSMITH_HIDE_OUTPUTS')

  process.env.LANGSMITH_TRACING = 'true'
  process.env.LANGSMITH_API_KEY = apiKey
  process.env.LANGSMITH_PROJECT = project
  process.env.LANGSMITH_HIDE_INPUTS = hideInputs
  process.env.LANGSMITH_HIDE_OUTPUTS = hideOutputs
  process.env.LANGCHAIN_TRACING_V2 = 'true'
  process.env.LANGCHAIN_API_KEY = apiKey
  process.env.LANGCHAIN_PROJECT = project
  process.env.LANGCHAIN_HIDE_INPUTS = hideInputs
  process.env.LANGCHAIN_HIDE_OUTPUTS = hideOutputs

  if (!loggedOnce) {
    loggedOnce = true
    // Safe metadata only — never the key, prompts or payloads.
    console.info(`[tracing] LangSmith tracing enabled project=${project}`)
  }

  return { enabled: true, project }
}

/** Tags/metadata for LangSmith runs (docs/ai-engineering §11). */
export function traceRunConfig(trace: TraceContext): TraceRunConfig {
  return {
    runName: trace.purpose,
    tags: [trace.purpose, trace.tier, trace.personaId, PROMPT_VERSION],
    metadata: {
      purpose: trace.purpose,
      tier: trace.tier,
      personaId: trace.personaId,
      promptVersion: PROMPT_VERSION,
    },
  }
}
