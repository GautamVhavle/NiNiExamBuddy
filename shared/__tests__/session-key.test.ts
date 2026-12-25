import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { sessionCacheKey } from '../session-key.ts'

describe('sessionCacheKey', () => {
  it('keeps the bare thread id for the main chat stream', () => {
    assert.equal(sessionCacheKey('thread-1', 'chat'), 'thread-1')
  })

  it('gives every side-call purpose its own affinity lane', () => {
    assert.equal(sessionCacheKey('thread-1', 'digest'), 'thread-1:digest')
    assert.notEqual(
      sessionCacheKey('thread-1', 'digest'),
      sessionCacheKey('thread-1', 'memory'),
    )
  })

  it('falls back safely for blank thread ids and trims whitespace', () => {
    assert.equal(sessionCacheKey('  thread-1  ', 'chat'), 'thread-1')
    assert.equal(sessionCacheKey('', 'chat'), 'chat')
    assert.equal(sessionCacheKey('   ', 'title'), 'chat:title')
  })
})
