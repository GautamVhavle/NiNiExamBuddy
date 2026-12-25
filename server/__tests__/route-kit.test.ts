import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { Hono } from 'hono'
import { z } from 'zod'
import type { AuthUser } from '../auth.ts'
import { toErrorResponse } from '../http/errors.ts'
import { parseProtectedJson, replyWith } from '../http/route-kit.ts'
import { resetRateLimits } from '../http/rate-limit.ts'

const fakeUser: AuthUser = { sub: 'auth0|test-user', email: null, name: null }
const schema = z.object({ text: z.string().min(1) }).strict()
const app = new Hono()
let verifyCalls = 0

app.onError((error) => toErrorResponse(error))
app.post('/test', async (c) => {
  const parsed = await parseProtectedJson(c, schema, {
    maxBytes: 128,
    rateLimit: 'chat',
    verifyUser: async () => {
      verifyCalls += 1
      return fakeUser
    },
  })
  if (!parsed.ok) return parsed.response
  return c.json({ ok: true, user: parsed.user.sub, data: parsed.data })
})

function post(
  body: string,
  headers: Record<string, string> = {},
): Promise<Response> {
  return Promise.resolve(
    app.request('/test', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body,
    }),
  )
}

describe('parseProtectedJson', () => {
  beforeEach(() => {
    resetRateLimits()
    verifyCalls = 0
  })

  it('parses valid JSON, sets rate-limit headers, and returns the verified user', async () => {
    const response = await post(JSON.stringify({ text: 'hi' }))
    assert.equal(response.status, 200)
    assert.equal((await response.json()).user, fakeUser.sub)
    assert.equal(response.headers.get('ratelimit-limit'), '24')
    assert.equal(response.headers.get('ratelimit-remaining'), '23')
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.equal(verifyCalls, 1)
  })

  it('rejects malformed or schema-invalid JSON with 400', async () => {
    const badJson = await post('{not-json')
    assert.equal(badJson.status, 400)
    assert.equal(verifyCalls, 1)
    const invalid = await post(JSON.stringify({ text: '' }))
    assert.equal(invalid.status, 400)
    assert.equal(verifyCalls, 2)
  })

  it('rejects bodies over the byte cap with 413', async () => {
    const response = await post(JSON.stringify({ text: 'x'.repeat(200) }))
    assert.equal(response.status, 413)
    assert.equal(verifyCalls, 1)
  })

  it('short-circuits before auth when the request guard rejects', async () => {
    const response = await post('{}', { 'content-encoding': 'gzip' })
    assert.equal(response.status, 415)
    assert.equal(verifyCalls, 0)
  })

  it('returns 429 with Retry-After once the bucket is exhausted', async () => {
    let last: Response | null = null
    for (let index = 0; index < 25; index += 1) {
      last = await post(JSON.stringify({ text: 'hi' }))
    }
    assert.ok(last)
    assert.equal(last.status, 429)
    assert.equal(last.headers.get('retry-after'), '60')
    assert.equal(last.headers.get('ratelimit-remaining'), '0')
    const body = (await last.json()) as { error: { code: string } }
    assert.equal(body.error.code, 'RATE_LIMITED')
    assert.equal(verifyCalls, 25)
  })

  it('defaults to real Auth0 verification when no test verifier is injected', async () => {
    const authApp = new Hono()
    authApp.onError((error) => toErrorResponse(error))
    authApp.post('/auth-test', async (c) => {
      const parsed = await parseProtectedJson(c, schema, { maxBytes: 128 })
      if (!parsed.ok) return parsed.response
      return c.json({ ok: true })
    })
    const response = await authApp.request('/auth-test', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: 'hi' }),
    })
    assert.equal(response.status, 401)
    const body = (await response.json()) as { error: { code: string } }
    assert.equal(body.error.code, 'UNAUTHORIZED')
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  })

  it('replyWith merges context headers onto direct stream responses', async () => {
    const streamApp = new Hono()
    streamApp.use('*', async (c, next) => {
      c.header('Access-Control-Allow-Origin', 'https://app.example.test')
      await next()
    })
    streamApp.onError((error) => toErrorResponse(error))
    streamApp.post('/stream', async (c) => {
      const parsed = await parseProtectedJson(c, schema, {
        maxBytes: 128,
        rateLimit: 'studio',
        verifyUser: async () => fakeUser,
      })
      if (!parsed.ok) return replyWith(c, parsed.response)
      return replyWith(
        c,
        new Response('data: ok\n\n', {
          status: 200,
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-store, no-transform',
          },
        }),
      )
    })
    const response = await streamApp.request('/stream', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: 'hi' }),
    })
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('access-control-allow-origin'), 'https://app.example.test')
    assert.equal(response.headers.get('ratelimit-limit'), '12')
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(response.headers.get('cache-control'), 'no-store, no-transform')
    assert.equal(await response.text(), 'data: ok\n\n')
  })
})
