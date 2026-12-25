import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { guardModelRequest } from '../http/guard.ts'

const ORIGINAL_ORIGINS = process.env.CORS_ORIGINS

afterEach(() => {
  if (ORIGINAL_ORIGINS === undefined) delete process.env.CORS_ORIGINS
  else process.env.CORS_ORIGINS = ORIGINAL_ORIGINS
})

function request(headers: Record<string, string>, body = '{}'): Request {
  return new Request('https://api.example.test/api/chat', {
    method: 'POST',
    headers,
    body,
  })
}

describe('guardModelRequest', () => {
  it('accepts JSON content type with charset and same-origin browser headers', () => {
    const blocked = guardModelRequest(
      request({
        'content-type': 'application/json; charset=utf-8',
        origin: 'https://api.example.test',
        'sec-fetch-site': 'same-origin',
      }),
    )
    assert.equal(blocked, null)
  })

  it('accepts non-browser callers with no Origin or Sec-Fetch-Site', () => {
    assert.equal(guardModelRequest(request({ 'content-type': 'application/json' })), null)
  })

  it('rejects non-JSON content types with 415', async () => {
    const blocked = guardModelRequest(
      request({ 'content-type': 'text/plain', 'sec-fetch-site': 'same-origin' }),
    )
    assert.ok(blocked)
    assert.equal(blocked.status, 415)
  })

  it('rejects compressed request bodies before buffering', async () => {
    const blocked = guardModelRequest(
      request({
        'content-type': 'application/json',
        'content-encoding': 'gzip',
      }),
    )
    assert.ok(blocked)
    assert.equal(blocked.status, 415)
    const body = (await blocked.json()) as { error: { code: string } }
    assert.equal(body.error.code, 'BAD_REQUEST')
  })

  it('accepts identity content-encoding', () => {
    assert.equal(
      guardModelRequest(
        request({
          'content-type': 'application/json',
          'content-encoding': 'identity',
        }),
      ),
      null,
    )
  })

  it('rejects cross-site browser requests', () => {
    const blocked = guardModelRequest(
      request({
        'content-type': 'application/json',
        origin: 'https://evil.example',
        'sec-fetch-site': 'cross-site',
      }),
    )
    assert.ok(blocked)
    assert.equal(blocked.status, 403)
  })

  it('allows explicitly configured cross-origin browser callers', () => {
    process.env.CORS_ORIGINS = 'https://app.example.test'
    const blocked = guardModelRequest(
      request({
        'content-type': 'application/json',
        origin: 'https://app.example.test',
        'sec-fetch-site': 'cross-site',
      }),
    )
    assert.equal(blocked, null)
  })
})
