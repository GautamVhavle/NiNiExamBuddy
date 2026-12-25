// server/ai/model.ts, ChatDeepSeek factory and per-thread call options
import { ChatDeepSeek } from '@langchain/deepseek'
import { sessionCacheKey } from '../../shared/session-key.ts'
import type { StudioModelChoice, TierId } from '../../shared/types.ts'
import { getAppVersion, getEnv } from '../env.ts'
import { ensureTracingFromEnv, traceRunConfig } from '../tracing.ts'
import type { TraceContext } from '../tracing.ts'
import { resolveModelChoice } from './models.ts'
import type { ModelPurpose } from './models.ts'

export type CreateChatModelOptions = {
  tier: TierId
  purpose: ModelPurpose
  hasImages: boolean
  modelPreference?: StudioModelChoice
}

export type ChatModelResult = {
  model: ChatDeepSeek
  fellBack: boolean
  teachMode: boolean
}

export function createChatModel(opts: CreateChatModelOptions): ChatModelResult {
  // Optional LangSmith tracing (docs/ai-engineering §11); off unless env opts in.
  ensureTracingFromEnv()
  const env = getEnv()
  const resolved = resolveModelChoice({
    tier: opts.tier,
    purpose: opts.purpose,
    hasImages: opts.hasImages,
    ...(opts.modelPreference ? { modelPreference: opts.modelPreference } : {}),
  })

  const model = new ChatDeepSeek({
    apiKey: env.OPENCODE_API_KEY,
    model: resolved.model,
    temperature: resolved.temperature,
    maxTokens: resolved.maxOutputTokens,
    streamUsage: true,
    timeout: resolved.timeoutMs,
    // @langchain/openai drops `reasoning.effort` for non-OpenAI model names
    // (its isReasoningModel() only matches o*/gpt-5/gpt-6), so forward it via
    // modelKwargs, which invocationParams() spreads straight into the request. This is
    // also how studio HTML writers send `reasoning_effort: 'none'` (plan Task 1).
    modelKwargs: { reasoning_effort: resolved.effort },
    configuration: {
      baseURL: env.OPENCODE_BASE_URL,
      defaultHeaders: { 'User-Agent': `niniexambuddy/${env.APP_VERSION}` },
    },
  })

  return { model, fellBack: resolved.fellBack, teachMode: resolved.teachMode }
}

export type SessionCallOptions = {
  signal: AbortSignal
  headers: Record<string, string>
  options: { headers: Record<string, string> }
  runName?: string
  tags?: string[]
  metadata?: Record<string, string>
}

/**
 * Call options for ChatDeepSeek.stream()/invoke() so the request carries
 * `x-opencode-session` for prompt-cache affinity (docs/ai-engineering §1).
 * Chat uses the bare thread id; side-calls/quiz/studio get a purpose-scoped
 * key because their prompts share no prefix with the main chat.
 *
 * LangChain quirk: the streaming path reads top-level `headers` (ChatDeepSeekCallOptions),
 * while invoke() reads nested `options.headers`; `configuration.defaultHeaders['User-Agent']` is
 * overwritten by LangChain's own UA helper. We therefore send both shapes plus the User-Agent.
 * When LangSmith tracing is enabled, `trace` adds run tags/metadata (docs/ai-engineering §11).
 */
export function sessionCallOptions(
  threadId: string,
  signal: AbortSignal,
  trace?: TraceContext,
): SessionCallOptions {
  const headers: Record<string, string> = {
    'x-opencode-session': sessionCacheKey(threadId, trace?.purpose ?? 'chat'),
    'User-Agent': `niniexambuddy/${getAppVersion()}`,
  }

  const options: SessionCallOptions = {
    signal,
    headers: { ...headers },
    options: { headers: { ...headers } },
  }

  if (trace && ensureTracingFromEnv().enabled) {
    Object.assign(options, traceRunConfig(trace))
  }

  return options
}
