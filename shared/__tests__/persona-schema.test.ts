import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { PersonaConfigSchema } from '../schemas.ts'

const basePersona = {
  id: 'custom-persona',
  name: 'Test Teacher',
  emoji: '🙂',
  tagline: 'Testing',
  soul: 'A test persona.',
  sarcasm: 2,
  style: 'analogies',
  analogyWorlds: ['cricket'],
  catchphrases: [],
  greeting: 'Hello',
  accent: 0,
  builtIn: false,
} as const

describe('PersonaConfigSchema avatar guard', () => {
  it('accepts omitted, pixel, preset and raster data avatars', () => {
    for (const avatar of [
      undefined,
      'pixel:pencil',
      '/assets/personas/dadi.svg',
      'data:image/png;base64,iVBORw0KGgo=',
      'data:image/jpeg;base64,AAAA',
    ]) {
      const parsed = PersonaConfigSchema.safeParse({
        ...basePersona,
        ...(avatar === undefined ? {} : { avatar }),
      })
      assert.equal(parsed.success, true, String(avatar))
    }
  })

  it('rejects script URLs, SVG data URLs, remote URLs and traversal paths', () => {
    for (const avatar of [
      'javascript:alert(1)',
      'data:image/svg+xml;base64,PHN2Zz4=',
      'https://evil.example/a.png',
      '/assets/personas/../secret',
      '/assets/personas/a.svg?x=1',
    ]) {
      const parsed = PersonaConfigSchema.safeParse({ ...basePersona, avatar })
      assert.equal(parsed.success, false, avatar)
    }
  })
})
