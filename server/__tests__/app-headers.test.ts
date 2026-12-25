import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { app } from '../app.ts'

const ORIGINAL_ORIGINS = process.env.CORS_ORIGINS

afterEach(() => {
  if (ORIGINAL_ORIGINS === undefined) delete process.env.CORS_ORIGINS
  else process.env.CORS_ORIGINS = ORIGINAL_ORIGINS
})

describe('API security headers and CORS', () => {
  it('adds no-store, nosniff, referrer policy and Vary: Origin to API responses', async () => {
    const response = await app.request('/api/health')
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer')
    assert.match(response.headers.get('vary') ?? '', /Origin/i)
  })

  it('keeps the same headers on 404 and error responses', async () => {
    const notFound = await app.request('/api/nope')
    assert.equal(notFound.status, 404)
    assert.equal(notFound.headers.get('cache-control'), 'no-store')
    assert.equal(notFound.headers.get('x-content-type-options'), 'nosniff')
  })

  it('does not emit CORS allow headers for unknown origins', async () => {
    const response = await app.request('/api/health', {
      headers: { origin: 'https://evil.example' },
    })
    assert.equal(response.headers.get('access-control-allow-origin'), null)
    assert.match(response.headers.get('vary') ?? '', /Origin/i)
  })

  it('allows configured origins on preflight and exposes rate-limit headers', async () => {
    process.env.CORS_ORIGINS = 'https://app.example.test'
    const response = await app.request('/api/chat', {
      method: 'OPTIONS',
      headers: { origin: 'https://app.example.test' },
    })
    assert.equal(response.status, 204)
    assert.equal(response.headers.get('access-control-allow-origin'), 'https://app.example.test')
    assert.match(response.headers.get('access-control-expose-headers') ?? '', /Retry-After/)
    assert.match(response.headers.get('access-control-allow-methods') ?? '', /POST/)
  })

  it('keeps CORS and security headers on not-found and guard-rejected responses', async () => {
    process.env.CORS_ORIGINS = 'https://app.example.test'
    const headers = { origin: 'https://app.example.test' }
    const notFound = await app.request('/api/nope', { headers })
    assert.equal(notFound.status, 404)
    assert.equal(notFound.headers.get('access-control-allow-origin'), 'https://app.example.test')
    assert.equal(notFound.headers.get('cache-control'), 'no-store')
    assert.equal(notFound.headers.get('x-content-type-options'), 'nosniff')

    const rejected = await app.request('/api/chat', {
      method: 'POST',
      headers: { ...headers, 'content-type': 'text/plain' },
      body: '{}',
    })
    assert.equal(rejected.status, 415)
    assert.equal(rejected.headers.get('access-control-allow-origin'), 'https://app.example.test')
    assert.equal(rejected.headers.get('x-content-type-options'), 'nosniff')
  })
})
