import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { describe, it } from 'node:test'
import {
  createTimeoutSignal,
  errorName,
  upstreamErrorCode,
  upstreamErrorDetail,
} from '../ai/upstream.ts'

describe('upstream error classification', () => {
  it('maps 429 and nested rate-limit failures to RATE_LIMITED', () => {
    assert.equal(upstreamErrorCode({ status: 429 }), 'RATE_LIMITED')
    assert.equal(
      upstreamErrorCode({ response: { error: { status: 429 } } }),
      'RATE_LIMITED',
    )
    assert.equal(
      upstreamErrorCode(new Error('Too Many Requests: rate_limit exceeded')),
      'RATE_LIMITED',
    )
  })

  it('maps 408/504, timeout text and aborts to UPSTREAM_TIMEOUT', () => {
    assert.equal(upstreamErrorCode({ statusCode: 504 }), 'UPSTREAM_TIMEOUT')
    assert.equal(upstreamErrorCode({ error: { status: 408 } }), 'UPSTREAM_TIMEOUT')
    assert.equal(upstreamErrorCode(new Error('request timed out')), 'UPSTREAM_TIMEOUT')
    assert.equal(
      upstreamErrorCode(Object.assign(new Error('aborted'), { name: 'AbortError' })),
      'UPSTREAM_TIMEOUT',
    )
  })

  it('falls back to UPSTREAM_ERROR for unknown failures', () => {
    assert.equal(upstreamErrorCode(new Error('socket hang up')), 'UPSTREAM_ERROR')
    assert.equal(upstreamErrorCode('weird'), 'UPSTREAM_ERROR')
    assert.equal(upstreamErrorCode(null), 'UPSTREAM_ERROR')
  })

  it('logs only safe metadata, never error message text', () => {
    const error = Object.assign(new Error('secret user prompt leaked'), {
      status: 502,
      code: 'ECONNRESET',
    })
    const detail = upstreamErrorDetail(error)
    assert.equal(detail, 'status=502 code=ECONNRESET')
    assert.equal(detail.includes('secret'), false)
    assert.equal(errorName(error), 'Error')
    assert.equal(errorName('plain'), 'string')
  })
})

describe('createTimeoutSignal', () => {
  it('aborts and reports timedOut after the deadline, then cleans up', async () => {
    const parent = new AbortController()
    const timeout = createTimeoutSignal(parent.signal, 15)
    assert.equal(timeout.signal.aborted, false)
    await sleep(35)
    assert.equal(timeout.timedOut(), true)
    assert.equal(timeout.signal.aborted, true)
    timeout.cleanup()
  })

  it('aborts when the parent signal aborts and reports parent abort as not timedOut', () => {
    const parent = new AbortController()
    const timeout = createTimeoutSignal(parent.signal, 10_000)
    parent.abort()
    assert.equal(timeout.signal.aborted, true)
    assert.equal(timeout.timedOut(), false)
    timeout.cleanup()
  })

  it('honours an already-aborted parent', () => {
    const parent = new AbortController()
    parent.abort()
    const timeout = createTimeoutSignal(parent.signal, 10_000)
    assert.equal(timeout.signal.aborted, true)
    timeout.cleanup()
  })
})
