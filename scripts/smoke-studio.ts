// Manual prompt smoke check for the studio HTML artifact pipeline. Print-only,
// not a test suite. Run while `vercel dev` is serving the API:
//   npx tsx scripts/smoke-studio.ts                      # the default prompt set
//   npx tsx scripts/smoke-studio.ts --kind game          # defaults for one kind
//   npx tsx scripts/smoke-studio.ts --kind visual --prompt "Gravity ka poster banao"
//   npx tsx scripts/smoke-studio.ts --out /tmp/studio-out  # also save each HTML
// Server reads OPENCODE_API_KEY from env; this script never touches secrets.
// Every request needs a signed-in access token (the API rejects guests with 401):
//   SMOKE_AUTH_TOKEN="<token>" npx tsx scripts/smoke-studio.ts
// Get a token with `auth0 test token --audience https://niniexambuddy.vercel.app/api`
// (docs/operations.md, Authentication).
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '../shared/personas.ts'
import type {
  PersonaConfig,
  StudioArtifact,
  StudioArtifactKind,
  StudioDeviceInfo,
  StudioStreamEvent,
  VisualMode,
} from '../shared/types.ts'

const BASE_URL = (process.env.SMOKE_API_URL ?? 'http://localhost:3000').replace(/\/+$/, '')
const ENDPOINT = `${BASE_URL}/api/studio/generate`
const AUTH_TOKEN = process.env.SMOKE_AUTH_TOKEN?.trim() ?? ''

const nini: PersonaConfig =
  BUILT_IN_PERSONAS.find((persona) => persona.id === DEFAULT_PERSONA_ID) ??
  BUILT_IN_PERSONAS[0]

const DESKTOP: StudioDeviceInfo = {
  formFactor: 'desktop',
  width: 1440,
  height: 900,
  touch: false,
  orientation: 'landscape',
}

const PHONE: StudioDeviceInfo = {
  formFactor: 'mobile',
  width: 390,
  height: 844,
  touch: true,
  orientation: 'portrait',
}

const TABLET: StudioDeviceInfo = {
  formFactor: 'tablet',
  width: 820,
  height: 1180,
  touch: true,
  orientation: 'portrait',
}

type SmokePrompt = {
  label: string
  kind: StudioArtifactKind
  prompt: string
  device: StudioDeviceInfo
  mode?: VisualMode
}

// Default set covers the plan's Review Focus cases plus the one allowed quiz prompt.
const DEFAULT_PROMPTS: SmokePrompt[] = [
  {
    label: 'Projectile motion (game, desktop)',
    kind: 'game',
    prompt: 'Projectile motion ka game banao jisme ball ko aim karke target hit karna hai',
    device: DESKTOP,
  },
  {
    label: 'Chemical equation balancing (game, phone)',
    kind: 'game',
    prompt: 'Chemical equations balance karne ka game banao',
    device: PHONE,
  },
  {
    label: 'Mughal emperors timeline (game, desktop)',
    kind: 'game',
    prompt: 'Mughal emperors ka timeline game banao',
    device: DESKTOP,
  },
  {
    label: 'Fundamental rights (game, phone)',
    kind: 'game',
    prompt: 'Fundamental rights ka game banao',
    device: PHONE,
  },
  {
    label: 'Golden rules of accounting (game, phone)',
    kind: 'game',
    prompt: 'Golden rules of accounting ka game banao',
    device: PHONE,
  },
  {
    label: 'English tenses (game, desktop)',
    kind: 'game',
    prompt: 'English tenses ka game banao',
    device: DESKTOP,
  },
  {
    label: 'Heart circulation (game, tablet)',
    kind: 'game',
    prompt: 'Heart circulation ka game banao',
    device: TABLET,
  },
  {
    label: 'Photosynthesis visual (nini)',
    kind: 'visual',
    prompt: 'Photosynthesis ka ek page visual poster banao',
    device: DESKTOP,
    mode: 'nini',
  },
  {
    label: 'Photosynthesis visual (professional)',
    kind: 'visual',
    prompt: 'Photosynthesis ka ek page visual poster banao',
    device: DESKTOP,
    mode: 'professional',
  },
  {
    label: 'Trigonometry cheat sheet',
    kind: 'cheatsheet',
    prompt: 'Trigonometry ka cheat sheet banao',
    device: DESKTOP,
  },
  {
    label: 'Explicit quiz request (game, desktop)',
    kind: 'game',
    prompt: 'cell organelles pe quiz bana de',
    device: DESKTOP,
  },
]

type RunResult = {
  label: string
  ok: boolean
  ms: number
  chars: number
  title: string
  mechanic: string
  style: string
  repaired: boolean
  svgCount: number
  canvasCount: number
  error: string
}

type SseOutcome = {
  artifact: StudioArtifact | null
  errorCode: string | null
  progressEvents: number
  stages: string[]
}

function parseFrames(buffer: string): { frames: string[]; rest: string } {
  const frames: string[] = []
  let rest = buffer
  let boundary = rest.indexOf('\n\n')
  while (boundary !== -1) {
    frames.push(rest.slice(0, boundary))
    rest = rest.slice(boundary + 2)
    boundary = rest.indexOf('\n\n')
  }
  return { frames, rest }
}

async function generate(
  item: SmokePrompt,
  index: number,
): Promise<{ outcome: SseOutcome; ms: number }> {
  const body = {
    threadId: `smoke-studio-${Date.now()}-${index}`,
    tier: 'medium',
    persona: nini,
    soul: { profile: null, memories: [], struggles: [] },
    prompt: item.prompt,
    kind: item.kind,
    model: 'auto',
    device: item.device,
    transcript: '',
    context: [],
    ...(item.mode ? { mode: item.mode } : {}),
  }
  const startedAt = Date.now()
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      authorization: `Bearer ${AUTH_TOKEN}`,
    },
    body: JSON.stringify(body),
  })
  if (!response.ok || !response.body) {
    let detail = ''
    try {
      detail = (await response.text()).slice(0, 200)
    } catch {
      detail = ''
    }
    return {
      ms: Date.now() - startedAt,
      outcome: {
        artifact: null,
        errorCode: `HTTP ${response.status}${detail ? ` ${detail}` : ''}`,
        progressEvents: 0,
        stages: [],
      },
    }
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  const outcome: SseOutcome = {
    artifact: null,
    errorCode: null,
    progressEvents: 0,
    stages: [],
  }
  let lastPrinted = 0

  const consume = (frame: string): void => {
    if (frame.startsWith(':')) return
    if (!frame.startsWith('data: ')) return
    let event: StudioStreamEvent
    try {
      event = JSON.parse(frame.slice(6)) as StudioStreamEvent
    } catch {
      return
    }
    if (event.type === 'stage') {
      outcome.stages.push(event.stage)
      console.log(`  … stage: ${event.stage}`)
      return
    }
    if (event.type === 'progress') {
      outcome.progressEvents += 1
      const now = Date.now()
      if (now - lastPrinted >= 10_000) {
        lastPrinted = now
        console.log(
          `  … ${((now - startedAt) / 1000).toFixed(0)}s, ${event.chars.toLocaleString('en-IN')} chars`,
        )
      }
      return
    }
    if (event.type === 'done') outcome.artifact = event.artifact
    if (event.type === 'error') outcome.errorCode = event.code
  }

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const { frames, rest } = parseFrames(buffer)
    buffer = rest
    for (const frame of frames) consume(frame)
  }
  buffer += decoder.decode()
  if (buffer.trim().length > 0) consume(buffer)
  return { outcome, ms: Date.now() - startedAt }
}

function countMatches(html: string, pattern: RegExp): number {
  return (html.match(pattern) ?? []).length
}

function slug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50) || 'artifact'
  )
}

function parseArgs(argv: string[]): {
  kind: StudioArtifactKind | null
  prompts: string[]
  outDir: string | null
} {
  let kind: StudioArtifactKind | null = null
  let outDir: string | null = null
  const prompts: string[] = []
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--kind') {
      const value = argv[index + 1]
      if (value === 'game' || value === 'cheatsheet' || value === 'visual') kind = value
      index += 1
    } else if (arg === '--prompt') {
      const value = argv[index + 1]
      if (value) prompts.push(value)
      index += 1
    } else if (arg === '--out') {
      outDir = argv[index + 1] ?? null
      index += 1
    }
  }
  return { kind, prompts, outDir }
}

async function run(): Promise<void> {
  if (!AUTH_TOKEN) {
    console.error(
      'SMOKE_AUTH_TOKEN is not set. The API needs a signed-in bearer token.\n' +
        'Get one with: auth0 test token --audience https://niniexambuddy.vercel.app/api\n' +
        'Then run: SMOKE_AUTH_TOKEN="<access token>" npx tsx scripts/smoke-studio.ts',
    )
    process.exitCode = 1
    return
  }
  const args = parseArgs(process.argv.slice(2))
  const customKind: StudioArtifactKind = args.kind ?? 'game'
  const items: SmokePrompt[] =
    args.prompts.length > 0
      ? args.prompts.map((prompt) => ({
          label: `${customKind} custom: ${prompt.slice(0, 48)}`,
          kind: customKind,
          prompt,
          device: DESKTOP,
          ...(customKind === 'visual' ? { mode: 'nini' as const } : {}),
        }))
      : args.kind
        ? DEFAULT_PROMPTS.filter((item) => item.kind === args.kind)
        : DEFAULT_PROMPTS

  if (args.outDir) mkdirSync(args.outDir, { recursive: true })

  const results: RunResult[] = []
  for (const [index, item] of items.entries()) {
    console.log(`\n=== [${index + 1}/${items.length}] ${item.label} ===`)
    console.log(
      `  device=${item.device.formFactor} ${item.device.width}x${item.device.height}${item.mode ? ` mode=${item.mode}` : ''}`,
    )
    try {
      const { outcome, ms } = await generate(item, index)
      const artifact = outcome.artifact
      if (!artifact) {
        console.log(
          `  static check: FAILED (${outcome.errorCode ?? 'stream ended without result'}) after ${(ms / 1000).toFixed(1)}s`,
        )
        results.push({
          label: item.label,
          ok: false,
          ms,
          chars: 0,
          title: '-',
          mechanic: '-',
          style: '-',
          repaired: false,
          svgCount: 0,
          canvasCount: 0,
          error: outcome.errorCode ?? 'no result',
        })
        continue
      }
      const svgCount = countMatches(artifact.html, /<svg\b/gi)
      const canvasCount = countMatches(artifact.html, /<canvas\b/gi)
      console.log(
        `  static check: ok · ${(ms / 1000).toFixed(1)}s · ${artifact.html.length.toLocaleString('en-IN')} chars · progress=${outcome.progressEvents} · stages=${outcome.stages.join('>') || '-'} · repaired=${Boolean(artifact.repaired)}`,
      )
      console.log(
        `  title="${artifact.title}" mechanic="${artifact.mechanic ?? '-'}" style="${artifact.artStyle ?? '-'}" svg=${svgCount} canvas=${canvasCount}`,
      )
      if (args.outDir) {
        const file = join(args.outDir, `${index + 1}-${item.kind}-${slug(item.label)}.html`)
        writeFileSync(file, artifact.html)
        console.log(`  saved ${file}`)
      }
      results.push({
        label: item.label,
        ok: true,
        ms,
        chars: artifact.html.length,
        title: artifact.title,
        mechanic: artifact.mechanic ?? '-',
        style: artifact.artStyle ?? '-',
        repaired: Boolean(artifact.repaired),
        svgCount,
        canvasCount,
        error: '',
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.log(`  request failed: ${message}`)
      results.push({
        label: item.label,
        ok: false,
        ms: 0,
        chars: 0,
        title: '-',
        mechanic: '-',
        style: '-',
        repaired: false,
        svgCount: 0,
        canvasCount: 0,
        error: message,
      })
    }
  }

  const passed = results.filter((result) => result.ok).length
  console.log('\n--- summary ---')
  for (const result of results) {
    console.log(
      `${result.ok ? 'PASS' : 'FAIL'} ${(result.ms / 1000).toFixed(0).padStart(4)}s ${String(result.chars).padStart(6)}ch ${result.repaired ? 'fixed' : '     '} svg=${result.svgCount} canvas=${result.canvasCount} | ${result.mechanic} / ${result.style} | ${result.label}${result.error ? ` (${result.error})` : ''}`,
    )
  }
  console.log(`\n${passed}/${results.length} prompts produced an artifact`)
  const nonQuiz = results.filter((result) => result.ok && !result.label.startsWith('Explicit quiz'))
  const mechanics = new Set(nonQuiz.map((result) => result.mechanic.toLowerCase()).filter((m) => m !== '-'))
  console.log(
    `${nonQuiz.length} non-quiz prompts, ${mechanics.size} distinct mechanics: ${[...mechanics].join(' | ')}`,
  )
  if (passed < results.length) {
    console.log(
      `\nSome prompts failed. Is \`vercel dev\` running on ${BASE_URL} and is /api/studio/generate ready?`,
    )
    process.exitCode = 1
  }
}

void run()
