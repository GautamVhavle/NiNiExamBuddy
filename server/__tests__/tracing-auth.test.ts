import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { describe, it } from 'node:test'
import { readBearerToken } from '../auth.ts'
import { traceRunConfig } from '../tracing.ts'

describe('traceRunConfig privacy', () => {
  it('sends only a pseudonymous user hash, never raw sub, email or name', () => {
    const sub = 'google-oauth2|110000000000000000001'
    const config = traceRunConfig({
      purpose: 'chat',
      tier: 'medium',
      personaId: 'nini',
      user: { sub, email: 'riya@example.test', name: 'Riya Sharma' },
    })
    const hash = createHash('sha256').update(sub).digest('hex').slice(0, 16)
    assert.equal(config.metadata.userIdHash, hash)
    assert.equal(config.metadata.userId, undefined)
    assert.equal(config.metadata.userEmail, undefined)
    assert.equal(config.metadata.userName, undefined)
    const serialized = JSON.stringify(config)
    assert.equal(serialized.includes(sub), false)
    assert.equal(serialized.includes('riya@example.test'), false)
    assert.equal(serialized.includes('Riya Sharma'), false)
    assert.deepEqual(config.tags, ['chat', 'medium', 'nini', config.tags?.[3] ?? ''])
  })

  it('omits user metadata when no verified user is present', () => {
    const config = traceRunConfig({ purpose: 'title', tier: 'chhota', personaId: 'nini' })
    assert.equal(config.metadata.userIdHash, undefined)
  })
})

describe('readBearerToken', () => {
  it('reads a normal bearer token case-insensitively', () => {
    assert.equal(readBearerToken('Bearer abc.def.ghi'), 'abc.def.ghi')
    assert.equal(readBearerToken('bearer token-123'), 'token-123')
  })

  it('rejects missing, malformed and oversized headers', () => {
    assert.equal(readBearerToken(null), null)
    assert.equal(readBearerToken('Basic abc'), null)
    assert.equal(readBearerToken('Bearer '), null)
    assert.equal(readBearerToken(`Bearer ${'a'.repeat(4097)}`), null)
    assert.equal(readBearerToken(`Bearer ${'a'.repeat(4096)}`), 'a'.repeat(4096))
  })
})
