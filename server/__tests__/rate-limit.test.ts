import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import {
  consumeRateLimit,
  RATE_LIMIT_MAX_KEYS,
  RATE_LIMIT_POLICIES,
  rateLimitHeaders,
  rateLimitStoreSize,
  resetRateLimits,
} from '../http/rate-limit.ts'

describe('consumeRateLimit', () => {
  beforeEach(() => resetRateLimits())

  it('allows requests up to the policy limit and reports remaining quota', () => {
    const limit = RATE_LIMIT_POLICIES.chat.limit
    const first = consumeRateLimit('chat', 'user-a', 1_000)
    assert.equal(first.allowed, true)
    assert.equal(first.limit, limit)
    assert.equal(first.remaining, limit - 1)
    assert.equal(first.resetSeconds, 60)

    for (let index = 1; index < limit; index += 1) {
      const next = consumeRateLimit('chat', 'user-a', 1_000)
      assert.equal(next.allowed, true)
      assert.equal(next.remaining, limit - 1 - index)
    }

    const denied = consumeRateLimit('chat', 'user-a', 1_000)
    assert.equal(denied.allowed, false)
    assert.equal(denied.remaining, 0)
    assert.equal(denied.retryAfterSeconds, 60)
    assert.equal(rateLimitHeaders(denied)['Retry-After'], '60')
  })

  it('isolates owners and buckets', () => {
    const limit = RATE_LIMIT_POLICIES.quiz.limit
    for (let index = 0; index < limit; index += 1) consumeRateLimit('quiz', 'user-a', 5_000)
    assert.equal(consumeRateLimit('quiz', 'user-a', 5_000).allowed, false)
    assert.equal(consumeRateLimit('quiz', 'user-b', 5_000).allowed, true)
    assert.equal(consumeRateLimit('chat', 'user-a', 5_000).allowed, true)
  })

  it('resets after the fixed window expires', () => {
    const limit = RATE_LIMIT_POLICIES.flashcards.limit
    for (let index = 0; index < limit; index += 1) {
      consumeRateLimit('flashcards', 'user-a', 10_000)
    }
    assert.equal(consumeRateLimit('flashcards', 'user-a', 10_000).allowed, false)
    const next = consumeRateLimit('flashcards', 'user-a', 70_000)
    assert.equal(next.allowed, true)
    assert.equal(next.remaining, limit - 1)
  })

  it('reports accurate retry-after mid-window', () => {
    const limit = RATE_LIMIT_POLICIES.voice.limit
    for (let index = 0; index < limit; index += 1) {
      consumeRateLimit('voice', 'user-a', 1_000)
    }
    const denied = consumeRateLimit('voice', 'user-a', 15_500)
    assert.equal(denied.allowed, false)
    assert.equal(denied.retryAfterSeconds, 46)
  })

  it('keeps the counter map bounded under key floods', () => {
    for (let index = 0; index < RATE_LIMIT_MAX_KEYS + 75; index += 1) {
      consumeRateLimit('chat', `user-${index}`, 1_000)
    }
    assert.ok(rateLimitStoreSize() <= RATE_LIMIT_MAX_KEYS)
  })
})
