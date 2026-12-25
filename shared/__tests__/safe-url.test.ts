import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  isExternalHref,
  safeMarkdownHref,
  safeMarkdownImageSrc,
} from '../safe-url.ts'
import { isAllowedAvatarValue } from '../avatar.ts'

describe('safeMarkdownHref', () => {
  it('allows http(s), mailto and safe relative destinations', () => {
    assert.equal(safeMarkdownHref('https://example.com/a?b=1'), 'https://example.com/a?b=1')
    assert.equal(safeMarkdownHref('mailto:hi@example.com'), 'mailto:hi@example.com')
    assert.equal(safeMarkdownHref('/chat'), '/chat')
    assert.equal(safeMarkdownHref('#section'), '#section')
    assert.equal(safeMarkdownHref('./notes'), './notes')
    assert.equal(isExternalHref('https://example.com'), true)
    assert.equal(isExternalHref('/chat'), false)
  })

  it('blocks script, data, protocol-relative and malformed URLs', () => {
    for (const href of [
      'javascript:alert(1)',
      'JaVaScRiPt:alert(1)',
      'java\tscript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      '//evil.example/x',
      '\\\\evil.example\\x',
      '/\\evil.example/x',
      'https://example.com\\@evil.example',
      'file:///etc/passwd',
      '',
      '   ',
      undefined,
    ]) {
      assert.equal(safeMarkdownHref(href), null, String(href))
    }
  })
})

describe('safeMarkdownImageSrc', () => {
  it('allows https, relative paths and raster data URLs', () => {
    assert.equal(safeMarkdownImageSrc('https://example.com/a.png'), 'https://example.com/a.png')
    assert.equal(safeMarkdownImageSrc('/assets/a.png'), '/assets/a.png')
    assert.equal(
      safeMarkdownImageSrc('data:image/png;base64,iVBORw0KGgo='),
      'data:image/png;base64,iVBORw0KGgo=',
    )
  })

  it('rejects SVG data URLs and unsafe schemes', () => {
    for (const src of [
      'data:image/svg+xml;base64,PHN2Zz4=',
      'data:image/png,not-base64',
      'javascript:alert(1)',
      'blob:https://example.com/id',
      '//evil.example/a.png',
      undefined,
    ]) {
      assert.equal(safeMarkdownImageSrc(src), null, String(src))
    }
  })
})

describe('isAllowedAvatarValue', () => {
  it('accepts valid pixel, legacy preset, raster data and empty avatars', () => {
    assert.equal(isAllowedAvatarValue(undefined), true)
    assert.equal(isAllowedAvatarValue(''), true)
    assert.equal(isAllowedAvatarValue('pixel:pencil'), true)
    assert.equal(isAllowedAvatarValue('/assets/personas/dadi.svg'), true)
    assert.equal(isAllowedAvatarValue('data:image/jpeg;base64,AAAA'), true)
    assert.equal(isAllowedAvatarValue('data:image/webp;base64,AAAA'), true)
  })

  it('rejects unsafe or malformed avatars', () => {
    for (const avatar of [
      'javascript:alert(1)',
      'https://evil.example/avatar.png',
      '/assets/personas/../../secret',
      '/assets/personas/a.svg?x=1',
      'data:image/svg+xml;base64,PHN2Zz4=',
      'data:image/png,raw',
      'pixel:../../x',
      'pixel:',
      `data:image/png;base64,${'A'.repeat(300_000)}`,
    ]) {
      assert.equal(isAllowedAvatarValue(avatar), false, avatar.slice(0, 40))
    }
  })
})
