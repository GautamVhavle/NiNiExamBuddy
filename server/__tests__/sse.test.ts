import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ApiError } from '../http/errors.ts'
import { sseResponse } from '../http/sse.ts'

async function readAll(response: Response): Promise<string> {
  return new Response(response.body).text()
}

describe('sseResponse', () => {
  it('streams data events with no-store SSE security headers', async () => {
    const response = sseResponse<{ type: string }>(
      new AbortController().signal,
      (code) => ({ type: `error:${code}` }),
      async (emit) => {
        emit({ type: 'progress' })
        emit({ type: 'done' })
      },
    )
    assert.equal(response.status, 200)
    assert.match(response.headers.get('content-type') ?? '', /^text\/event-stream/)
    assert.equal(response.headers.get('cache-control'), 'no-store, no-transform')
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
    const text = await readAll(response)
    assert.match(text, /data: \{"type":"progress"\}/)
    assert.match(text, /data: \{"type":"done"\}/)
  })

  it('maps thrown errors to safe code events', async () => {
    const response = sseResponse<{ type: string; code?: string }>(
      new AbortController().signal,
      (code) => ({ type: 'error', code }),
      async () => {
        throw new ApiError('UPSTREAM_TIMEOUT')
      },
    )
    const text = await readAll(response)
    assert.match(text, /"type":"error"/)
    assert.match(text, /"code":"UPSTREAM_TIMEOUT"/)
  })

  it('aborts the upstream signal when the client cancels the stream', async () => {
    let aborted = false
    const holder: { release?: () => void } = {}
    const response = sseResponse<{ type: string }>(
      new AbortController().signal,
      () => ({ type: 'error' }),
      async (_emit, signal) => {
        signal.addEventListener('abort', () => {
          aborted = true
        })
        await new Promise<void>((resolve) => {
          holder.release = resolve
        })
      },
    )
    const reader = response.body?.getReader()
    assert.ok(reader)
    await reader.cancel()
    await new Promise((resolve) => setTimeout(resolve, 10))
    assert.equal(aborted, true)
    holder.release?.()
  })
})
