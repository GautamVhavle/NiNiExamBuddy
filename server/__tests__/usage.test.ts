import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { extractUsage } from '../ai/usage.ts'

describe('extractUsage', () => {
  it('reads LangChain normalized usage metadata including cache details', () => {
    const usage = extractUsage({
      usage_metadata: {
        input_tokens: 1200,
        output_tokens: 300,
        input_token_details: { cache_read: 900, cache_creation: 100 },
      },
    })
    assert.deepEqual(usage, {
      inputTokens: 1200,
      outputTokens: 300,
      cacheReadTokens: 900,
      cacheWriteTokens: 100,
    })
  })

  it('falls back to raw DeepSeek usage fields', () => {
    const usage = extractUsage({
      response_metadata: {
        usage: {
          prompt_tokens: 800,
          completion_tokens: 120,
          prompt_cache_hit_tokens: 640,
          prompt_cache_miss_tokens: 160,
        },
      },
    })
    assert.deepEqual(usage, {
      inputTokens: 800,
      outputTokens: 120,
      cacheReadTokens: 640,
    })
  })

  it('reads OpenAI prompt_tokens_details.cached_tokens', () => {
    const usage = extractUsage({
      response_metadata: {
        usage: {
          prompt_tokens: 500,
          completion_tokens: 50,
          prompt_tokens_details: { cached_tokens: 400, cache_write_tokens: 25 },
        },
      },
    })
    assert.deepEqual(usage, {
      inputTokens: 500,
      outputTokens: 50,
      cacheReadTokens: 400,
      cacheWriteTokens: 25,
    })
  })

  it('returns undefined when no usable usage exists and ignores invalid numbers', () => {
    assert.equal(extractUsage(null), undefined)
    assert.equal(extractUsage({}), undefined)
    assert.equal(
      extractUsage({
        usage_metadata: { input_tokens: 0, output_tokens: 0 },
      }),
      undefined,
    )
    const usage = extractUsage({
      usage_metadata: {
        input_tokens: 200,
        output_tokens: 20,
        input_token_details: { cache_read: -5, cache_creation: Number.NaN },
      },
    })
    assert.deepEqual(usage, { inputTokens: 200, outputTokens: 20 })
  })
})
