// server/ai/usage.ts, provider token-usage extraction for the Dimaag map.
// Reads LangChain's normalized usage_metadata first, then falls back to raw
// OpenAI-compatible / DeepSeek response usage fields. Cache numbers come from
// whichever provider reported them; missing fields stay undefined (never 0),
// so the UI can tell "not reported" apart from "0 cached tokens".
import type { TokenUsage } from '../../shared/types.ts'

type UnknownRecord = Record<string, unknown>

function asRecord(value: unknown): UnknownRecord | null {
  return typeof value === 'object' && value !== null ? (value as UnknownRecord) : null
}

function readFinite(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return undefined
  return Math.round(value)
}

function firstFinite(...values: unknown[]): number | undefined {
  for (const value of values) {
    const read = readFinite(value)
    if (read !== undefined) return read
  }
  return undefined
}

function withCacheBreakdown(
  usage: TokenUsage,
  cacheRead: number | undefined,
  cacheWrite: number | undefined,
): TokenUsage {
  return {
    ...usage,
    ...(cacheRead !== undefined ? { cacheReadTokens: cacheRead } : {}),
    ...(cacheWrite !== undefined ? { cacheWriteTokens: cacheWrite } : {}),
  }
}

/**
 * Extracts input/output tokens and optional cache reads/writes from one
 * LangChain chunk. Accepts an `AIMessageChunk`-shaped object so unit tests can
 * pin provider field names without constructing SDK messages.
 */
export function extractUsage(chunk: unknown): TokenUsage | undefined {
  const record = asRecord(chunk)
  if (!record) return undefined

  const usageMetadata = asRecord(record.usage_metadata)
  const responseMetadata = asRecord(record.response_metadata)
  const responseUsage = asRecord(responseMetadata?.usage)

  // LangChain normalized metadata: input_tokens, output_tokens and optional
  // input_token_details.cache_read / cache_creation (OpenAI-compatible path).
  let inputTokens = readFinite(usageMetadata?.input_tokens)
  let outputTokens = readFinite(usageMetadata?.output_tokens)
  const inputDetails = asRecord(usageMetadata?.input_token_details)

  // Raw provider usage fallback (OpenAI chat.completions / DeepSeek). DeepSeek's
  // context caching reports prompt_cache_hit_tokens + prompt_cache_miss_tokens,
  // and OpenAI-compatible responses expose prompt_tokens_details.cached_tokens.
  const rawPrompt = readFinite(responseUsage?.prompt_tokens)
  const rawCompletion = readFinite(responseUsage?.completion_tokens)
  if (inputTokens === undefined && outputTokens === undefined) {
    inputTokens = rawPrompt
    outputTokens = rawCompletion
  }
  if (inputTokens === undefined && outputTokens === undefined) return undefined
  if ((inputTokens ?? 0) === 0 && (outputTokens ?? 0) === 0) return undefined

  const promptDetails = asRecord(responseUsage?.prompt_tokens_details)
  const cacheRead = firstFinite(
    inputDetails?.cache_read,
    responseUsage?.prompt_cache_hit_tokens,
    responseUsage?.cache_read_input_tokens,
    promptDetails?.cached_tokens,
  )
  const cacheWrite = firstFinite(
    inputDetails?.cache_creation,
    responseUsage?.cache_creation_input_tokens,
    responseUsage?.cache_write_input_tokens,
    promptDetails?.cache_write_tokens,
  )

  return withCacheBreakdown(
    { inputTokens: inputTokens ?? 0, outputTokens: outputTokens ?? 0 },
    cacheRead,
    cacheWrite,
  )
}
