// Keeps README.md honest: `--write` refreshes the AUTO blocks (cast table from
// shared/personas.ts, stack table from package.json), and the default/--check
// mode validates links, anchors, imagery, copy rules and facts tied to the repo.
// Usage: npx tsx scripts/readme.ts --check | npx tsx scripts/readme.ts --write
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BUILT_IN_PERSONAS } from '../shared/personas.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const README_PATH = resolve(ROOT, 'README.md')
const README = readFileSync(README_PATH, 'utf8')
const FAILURES: string[] = []

function fail(message: string): void {
  FAILURES.push(message)
}

function readJson(path: string): Record<string, unknown> {
  return JSON.parse(readFileSync(resolve(ROOT, path), 'utf8')) as Record<string, unknown>
}

function escapeCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim()
}

function shortVersion(pkg: Record<string, string>, name: string): string {
  const raw = pkg[name]
  if (!raw) return 'missing'
  const parts = raw.replace(/^[^\d]*/, '').split('.')
  return parts.length >= 2 ? `${parts[0]}.${parts[1]}` : (parts[0] ?? 'missing')
}

function buildCastBlock(): string {
  const rows = BUILT_IN_PERSONAS.map((persona) => {
    const catchphrase = persona.catchphrases?.[0] ?? ''
    return `| **${escapeCell(persona.name)}** | ${escapeCell(persona.tagline)} | *${escapeCell(catchphrase)}* |`
  })
  return [
    '<!-- AUTO:cast:start -->',
    '| Character | Vibe | Signature line |',
    '| --- | --- | --- |',
    ...rows,
    '<!-- AUTO:cast:end -->',
  ].join('\n')
}

function buildStackBlock(): string {
  const pkg = readJson('package.json')
  const deps = {
    ...((pkg.dependencies as Record<string, string> | undefined) ?? {}),
    ...((pkg.devDependencies as Record<string, string> | undefined) ?? {}),
  }
  const v = (name: string): string => shortVersion(deps, name)
  const rows = [
    `| Frontend | React ${v('react')} · Vite ${v('vite')} · TypeScript ${v('typescript')} · Tailwind CSS ${v('tailwindcss')} · Motion ${v('motion')} · React Router ${v('react-router')} |`,
    `| UI | shadcn/ui + Base UI (\`@base-ui/react\` ${v('@base-ui/react')}) · Streamdown ${v('streamdown')} (KaTeX, Shiki, Mermaid) · Sonner ${v('sonner')} |`,
    `| Backend | Hono ${v('hono')} on Vercel Function or Cloud Run · zod ${v('zod')} · AI SDK ${v('ai')} |`,
    `| AI | LangChain.js ${v('@langchain/core')} · \`@langchain/deepseek\` ${v('@langchain/deepseek')} · optional LangSmith tracing |`,
    `| Auth | Auth0 SPA SDK (\`@auth0/auth0-react\` ${v('@auth0/auth0-react')}) · \`jose\` ${v('jose')} JWT verification |`,
    `| Local data and retrieval | Dexie ${v('dexie')} (IndexedDB) · Zustand ${v('zustand')} · MiniSearch ${v('minisearch')} · unpdf ${v('unpdf')} · mammoth ${v('mammoth')} · browser-image-compression ${v('browser-image-compression')} |`,
  ]
  return [
    '<!-- AUTO:stack:start -->',
    '| Layer | Built with |',
    '| --- | --- |',
    ...rows,
    '<!-- AUTO:stack:end -->',
  ].join('\n')
}

function syncBlocks(source: string): string {
  const blocks: Record<string, string> = { cast: buildCastBlock(), stack: buildStackBlock() }
  let output = source
  for (const [name, block] of Object.entries(blocks)) {
    const pattern = new RegExp(`<!-- AUTO:${name}:start -->[\\s\\S]*?<!-- AUTO:${name}:end -->`)
    if (!pattern.test(output)) {
      fail(`README.md: missing AUTO:${name} markers`)
      continue
    }
    output = output.replace(pattern, block)
  }
  return output
}

function githubSlug(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/`/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
}

function headingSlugs(markdown: string): Set<string> {
  const slugs = new Set<string>()
  const counts = new Map<string, number>()
  let fenced = false
  for (const line of markdown.split('\n')) {
    if (/^\s*```/.test(line)) {
      fenced = !fenced
      continue
    }
    if (fenced) continue
    const match = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line)
    if (!match) continue
    const base = githubSlug(match[2])
    const seen = counts.get(base) ?? 0
    counts.set(base, seen + 1)
    slugs.add(seen === 0 ? base : `${base}-${seen}`)
  }
  return slugs
}

function localTarget(target: string): { path: string; fragment: string } | null {
  const trimmed = target.trim().replace(/^<|>$/g, '')
  if (!trimmed || /^(?:[a-z]+:|\/\/)/i.test(trimmed)) return null
  if (/^(?:mailto|tel|data):/i.test(trimmed)) return null
  if (trimmed.includes('{{')) return null
  const [pathPart, fragment = ''] = trimmed.split('#')
  return { path: pathPart ?? '', fragment }
}

function checkLinks(readme: string): void {
  const checked = new Set<string>()
  const anchorsByFile = new Map<string, Set<string>>()
  const getSlugs = (filePath: string): Set<string> => {
    const cached = anchorsByFile.get(filePath)
    if (cached) return cached
    const slugs = headingSlugs(readFileSync(filePath, 'utf8'))
    anchorsByFile.set(filePath, slugs)
    return slugs
  }
  const verify = (target: string, context: string): void => {
    const parsed = localTarget(target)
    if (!parsed) return
    const key = `${parsed.path}#${parsed.fragment}`
    if (checked.has(key)) return
    checked.add(key)
    const isAnchorOnly = parsed.path === ''
    const filePath = isAnchorOnly ? README_PATH : resolve(ROOT, parsed.path.replace(/^\//, ''))
    if (!existsSync(filePath)) {
      fail(`README.md: ${context} points to missing file "${target}"`)
      return
    }
    if (parsed.fragment) {
      if (filePath.endsWith('.md')) {
        const slugs = getSlugs(filePath)
        if (!slugs.has(parsed.fragment)) fail(`README.md: anchor "#${parsed.fragment}" not found in ${parsed.path || 'README.md'}`)
      }
    }
  }
  // Markdown links and images (not inside inline code; simple pass is fine for this README).
  const mdLink = /(!?)\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g
  for (const match of readme.matchAll(mdLink)) {
    const isImage = match[1] === '!'
    const alt = match[2] ?? ''
    const target = match[3] ?? ''
    if (isImage && !alt.trim()) fail(`README.md: image "${target}" is missing alt text`)
    verify(target, isImage ? 'image' : 'link')
  }
  for (const match of readme.matchAll(/<img\b[^>]*>/gi)) {
    const tag = match[0]
    const src = /\bsrc="([^"]+)"/i.exec(tag)?.[1]
    const alt = /\balt="([^"]*)"/i.exec(tag)?.[1]
    if (!src) fail(`README.md: <img> without src: ${tag.slice(0, 80)}`)
    if (!alt || !alt.trim()) fail(`README.md: <img> without alt text: ${src ?? tag.slice(0, 60)}`)
    if (src) verify(src, 'html image')
  }
  for (const match of readme.matchAll(/<source\b[^>]*\bsrcset="([^"]+)"/gi)) {
    const srcset = match[1] ?? ''
    for (const part of srcset.split(',')) {
      const url = part.trim().split(/\s+/)[0]
      if (url) verify(url, 'picture source')
    }
  }
  for (const match of readme.matchAll(/<a\b[^>]*\bhref="([^"]+)"/gi)) {
    verify(match[1] ?? '', 'html link')
  }
}

function pngSize(path: string): { width: number; height: number } | null {
  const buffer = readFileSync(path)
  if (buffer.length < 24 || buffer.toString('ascii', 1, 4) !== 'PNG') return null
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

function checkFacts(readme: string): void {
  const generated = syncBlocks(readme)
  if (generated !== readme) {
    fail('README.md: AUTO blocks are stale. Run `npm run sync:readme`.')
  }

  // Em dashes and unsupported/unsafe HTML.
  if (readme.includes('\u2014') || /&mdash;/i.test(readme)) fail('README.md: contains an em dash (use a comma, colon or plain hyphen)')
  for (const tag of ['style', 'script', 'iframe']) {
    if (new RegExp(`<${tag}\\b`, 'i').test(readme)) fail(`README.md: <${tag}> is stripped or escaped by GitHub markdown`)
  }
  if (/\b(?:TODO|TBD)\b/.test(readme)) fail('README.md: contains TODO or TBD')

  // Theme names must all be visible in prose, not just in source.
  const themeSource = readFileSync(resolve(ROOT, 'src/app/theme.ts'), 'utf8')
  const themeLabels = [...themeSource.matchAll(/label:\s*'([^']+)'/g)].map((match) => match[1] ?? '')
  if (themeLabels.length === 0) fail('src/app/theme.ts: could not read theme labels')
  for (const label of themeLabels) {
    if (!readme.includes(label)) fail(`README.md: theme "${label}" is not mentioned`)
  }

  // Live URL and og.png metadata must agree with the actual image.
  const indexHtml = readFileSync(resolve(ROOT, 'index.html'), 'utf8')
  const ogUrl = /property="og:image"\s+content="([^"]+)"/.exec(indexHtml)?.[1] ?? ''
  const ogWidth = Number(/property="og:image:width"\s+content="(\d+)"/.exec(indexHtml)?.[1] ?? '0')
  const ogHeight = Number(/property="og:image:height"\s+content="(\d+)"/.exec(indexHtml)?.[1] ?? '0')
  const liveHttps = ogUrl.replace(/\/assets\/og\.png$/, '')
  if (!liveHttps || !readme.includes(liveHttps)) fail(`README.md: live URL ${liveHttps || '(missing in index.html)'} is missing`)
  const ogPath = resolve(ROOT, 'public/assets/og.png')
  const ogSize = existsSync(ogPath) ? pngSize(ogPath) : null
  if (!ogSize) fail('public/assets/og.png: missing or not a PNG')
  else if (ogSize.width !== ogWidth || ogSize.height !== ogHeight) {
    fail(`public/assets/og.png is ${ogSize.width}x${ogSize.height} but index.html declares ${ogWidth}x${ogHeight}`)
  }
  if (/\bthe owl\b/i.test(indexHtml)) fail('index.html: stale "the owl" alt text (NiNi is the pixel cat)')

  // Repo metadata hygiene.
  const hasLicense = readdirSync(ROOT).some((entry) => /^(LICENSE|LICENCE|COPYING)(\.|$)/i.test(entry))
  if (!hasLicense) {
    if (/shields\.io\/badge\/license/i.test(readme) || /\bMIT\b/.test(readme) || /licensed under/i.test(readme)) {
      fail('README.md: claims a license, but the repo has no LICENSE file')
    }
    if (!/open-source license/i.test(readme)) {
      fail('README.md: add the honest license status paragraph (no LICENSE file in the repo)')
    }
  }
  if (existsSync(resolve(ROOT, '.github/README.md'))) fail('.github/README.md exists and would override the root README')

  // Images in docs/assets/readme must exist (resolved in checkLinks too) and stay under 1 MB.
  const readmeAssetsDir = resolve(ROOT, 'docs/assets/readme')
  if (!existsSync(readmeAssetsDir)) fail('docs/assets/readme: missing assets directory')
  else {
    for (const entry of readdirSync(readmeAssetsDir)) {
      const file = resolve(readmeAssetsDir, entry)
      if (statSync(file).isFile() && statSync(file).size > 1_000_000) {
        fail(`docs/assets/readme/${entry}: ${Math.round(statSync(file).size / 1024)} KB is over the 1 MB budget`)
      }
    }
  }

  // Every variable in .env.example is documented in the operations doc.
  const envExample = readFileSync(resolve(ROOT, '.env.example'), 'utf8')
  const operations = readFileSync(resolve(ROOT, 'docs/operations.md'), 'utf8')
  for (const match of envExample.matchAll(/^([A-Z][A-Z0-9_]*)=/gm)) {
    const name = match[1] ?? ''
    if (!operations.includes(name)) fail(`docs/operations.md: env var ${name} from .env.example is not documented`)
  }

  // README size budget keeps it a front door, not a manual.
  const lines = readme.split('\n').length
  const bytes = Buffer.byteLength(readme)
  if (lines > 300) fail(`README.md: ${lines} lines (budget 300). Move deep details into docs/.`)
  if (bytes > 26_000) fail(`README.md: ${bytes} bytes (budget 26,000). Move deep details into docs/.`)
}

function main(): void {
  const mode = process.argv.includes('--write') ? 'write' : 'check'
  if (mode === 'write') {
    const updated = syncBlocks(README)
    if (FAILURES.length > 0) {
      for (const message of FAILURES) console.error(`- ${message}`)
      process.exitCode = 1
      return
    }
    if (updated === README) {
      console.log('README AUTO blocks already up to date.')
      return
    }
    writeFileSync(README_PATH, updated)
    console.log('Updated README AUTO blocks (cast + stack).')
    return
  }

  checkLinks(README)
  checkFacts(README)
  if (FAILURES.length > 0) {
    console.error(`README check failed (${FAILURES.length}):`)
    for (const message of FAILURES) console.error(`- ${message}`)
    process.exitCode = 1
    return
  }
  console.log('README check passed: links, anchors, images, AUTO blocks, themes, og metadata and env docs are in sync.')
}

main()
