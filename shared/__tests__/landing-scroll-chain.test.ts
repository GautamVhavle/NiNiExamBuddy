import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

const landingDir = fileURLToPath(new URL('../../src/features/landing', import.meta.url))

function landingFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return landingFiles(path)
    return /\.(tsx?|css)$/.test(entry.name) ? [path] : []
  })
}

describe('landing scroll chaining', () => {
  it('lets inner preview scrollers hand scrolling back to the page at their edges', () => {
    for (const file of landingFiles(landingDir)) {
      const source = readFileSync(file, 'utf8')
      assert.doesNotMatch(
        source,
        /overscroll-(?:contain|none)/,
        `${file} must not block scroll chaining out of the landing preview`,
      )
    }
  })
})
