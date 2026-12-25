import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { BUILT_IN_PERSONAS } from '../personas.ts'
import { toWirePersona } from '../persona-wire.ts'

describe('toWirePersona', () => {
  it('returns personas without avatars unchanged', () => {
    const builtIn = BUILT_IN_PERSONAS[0]
    assert.ok(builtIn)
    assert.equal(toWirePersona(builtIn), builtIn)
  })

  it('strips avatar data before API requests without mutating the input', () => {
    const builtIn = BUILT_IN_PERSONAS[0]
    assert.ok(builtIn)
    const withAvatar = { ...builtIn, avatar: 'data:image/png;base64,AAAA' }
    const wire = toWirePersona(withAvatar)
    assert.equal('avatar' in wire, false)
    assert.equal(withAvatar.avatar, 'data:image/png;base64,AAAA')
    assert.equal(wire.name, builtIn.name)
  })
})
