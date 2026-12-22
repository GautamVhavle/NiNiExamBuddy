// src/lib/share-card.ts, 1080x1350 Rough Copy share-card PNGs drawn on a
// canvas from existing app data. Lazy-loaded only by ShareCardDialog so the
// rasterisers never ride in the entry or shell chunks. No network, ever.
import { RANKS } from '@shared/progress'
import { copy } from '@/copy'
import { CAT_GRID, paintCatFace } from '@/lib/nini-cat/mask'
import { CAT_PALETTES, isDarkDocument } from '@/lib/nini-cat/palette'
import type { CatFace, CatPose } from '@/lib/nini-cat/types'
import { GLYPHS, GLYPH_GRID } from '@/lib/pixel-glyphs/sprites'
import type { PixelGlyphId } from '@/lib/pixel-glyphs/types'
import { getPixelDef, isBuddyId, isPixelPersonaId } from '@/lib/pixel-buddies/buddies'
import {
  ART_SIZE,
  ART_X,
  ART_Y,
  GRID,
  paintBuddy,
  type PixelSink,
} from '@/lib/pixel-buddies/paint'
import type {
  BuddyEyes,
  BuddyMouth,
  PixelCharacterId,
} from '@/lib/pixel-buddies/types'

const CARD_WIDTH = 1080
const CARD_HEIGHT = 1350
const CARD_INSET = 30
const CONTENT_LEFT = 150
const CONTENT_RIGHT = 1012
const ROW_WIDTH = 580
const PHOTO_X = 800
const PHOTO_Y = 268
const PHOTO_SIZE = 200
const FONT_TIMEOUT_MS = 1500

// Shared paper chrome so all three cards keep the same ruled-sheet layout.
const RULED_START_Y = 268
const RULE_SPACING = 74
const MARGIN_X = 104
const KICKER_BASELINE_Y = 112
const TITLE_BASELINE_Y = 204
const FOOTER_RULE_Y = 1238
const FOOTER_BASELINE_Y = 1290
const ADMIT_ROWS_TOP = 292
const ADMIT_ROWS_BOTTOM = 1188
const ADMIT_VALUE_MAX_LINES = 3
const REPORT_TITLE_RULE_MAX_Y = 300

export type SharedRankBand = 'backbencher' | 'average' | 'topper' | 'sharma'

export type ShareCardPayload =
  | {
      kind: 'admit'
      name: string
      addressLabel: string
      stageLabel: string
      buddyName: string
      buddyId: string
      roastLevel: number
      interests: string[]
      examGoal?: string
      examDate?: string
    }
  | {
      kind: 'report'
      quizTitle: string
      candidateName: string
      score: number
      total: number
      percent: number
      bandId: SharedRankBand
      missedConcepts: string[]
      dateLabel: string
    }
  | {
      kind: 'progress'
      name: string
      rankLabel: string
      streak: number
      totalPoints: number
      dailyGoal: number
      solid: string[]
      learning: string[]
      dateLabel: string
    }

export type RenderedShareCard = { blob: Blob; filename: string }

type ThemeTokens = {
  paper: string
  background: string
  foreground: string
  muted: string
  rule: string
  margin: string
  hl1: string
  hl2: string
  hl3: string
  hlInk: string
  inkShadow: string
  fonts: { display: string; hand: string; sans: string; mono: string }
}

type AdmitPayload = Extract<ShareCardPayload, { kind: 'admit' }>
type ReportPayload = Extract<ShareCardPayload, { kind: 'report' }>
type ProgressPayload = Extract<ShareCardPayload, { kind: 'progress' }>

type RowSpec = { label: string; value: string; highlight?: boolean }

type Sprite = { kind: 'cat' | 'buddy'; canvas: HTMLCanvasElement }

function readThemeTokens(): ThemeTokens {
  if (typeof document === 'undefined') {
    throw new Error('Share card needs a browser document')
  }
  const styles = getComputedStyle(document.documentElement)
  const color = (name: string): string => {
    const value = styles.getPropertyValue(name).trim()
    if (!value) throw new Error(`Missing theme token ${name}`)
    return value
  }
  const font = (name: string, fallback: string): string => {
    const value = styles.getPropertyValue(name).trim()
    return value.length > 0 ? value : fallback
  }
  return {
    paper: color('--paper'),
    background: color('--background'),
    foreground: color('--foreground'),
    muted: color('--muted-foreground'),
    rule: color('--rule'),
    margin: color('--margin'),
    hl1: color('--hl-1'),
    hl2: color('--hl-2'),
    hl3: color('--hl-3'),
    hlInk: color('--hl-ink'),
    inkShadow: color('--ink-shadow'),
    fonts: {
      display: font('--font-family-display', 'sans-serif'),
      hand: font('--font-family-hand', 'cursive'),
      sans: font('--font-family-sans', 'sans-serif'),
      mono: font('--font-family-mono', 'monospace'),
    },
  }
}

async function waitForFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      document.fonts.ready.then(() => undefined),
      new Promise<void>((resolve) => {
        timeoutId = setTimeout(resolve, FONT_TIMEOUT_MS)
      }),
    ])
  } catch {
    // Font loading is best-effort; canvas falls back to system fonts.
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId)
  }
}

function setFont(
  ctx: CanvasRenderingContext2D,
  weight: number,
  size: number,
  family: string,
): void {
  ctx.font = `${weight} ${size}px ${family}`
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  family: string,
  weight: number,
  maxSize: number,
  minSize: number,
  maxWidth: number,
): number {
  let size = maxSize
  while (size > minSize) {
    setFont(ctx, weight, size, family)
    if (ctx.measureText(text).width <= maxWidth) return size
    size -= 2
  }
  setFont(ctx, weight, minSize, family)
  return minSize
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length === 0) return ['']
  const lines: string[] = []
  let line = ''
  const pushLine = () => {
    if (line.length > 0) {
      lines.push(line)
      line = ''
    }
  }
  for (const word of words) {
    const candidate = line.length > 0 ? `${line} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate
      continue
    }
    pushLine()
    if (ctx.measureText(word).width <= maxWidth) {
      line = word
      continue
    }
    let chunk = ''
    for (const char of word) {
      if (ctx.measureText(chunk + char).width <= maxWidth) {
        chunk += char
      } else {
        if (chunk.length > 0) lines.push(chunk)
        chunk = char
      }
    }
    line = chunk
  }
  pushLine()
  return lines.length > 0 ? lines : ['']
}

function fitLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const lines = wrapText(ctx, text, maxWidth)
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  const lastIndex = kept.length - 1
  let last = `${kept[lastIndex] ?? ''}…`
  while (last.length > 1 && ctx.measureText(last).width > maxWidth) {
    last = `${last.slice(0, -2)}…`
  }
  kept[lastIndex] = last
  return kept
}

/** Largest font size (stepping down by 4) that fits `text` in `maxLines`. */
function fitBlock(
  ctx: CanvasRenderingContext2D,
  text: string,
  family: string,
  weight: number,
  maxSize: number,
  minSize: number,
  maxWidth: number,
  maxLines: number,
): { size: number; lines: string[] } {
  let size = maxSize
  while (size > minSize) {
    setFont(ctx, weight, size, family)
    if (wrapText(ctx, text, maxWidth).length <= maxLines) break
    size -= 4
  }
  setFont(ctx, weight, size, family)
  return { size, lines: fitLines(ctx, text, maxWidth, maxLines) }
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + width, y, x + width, y + height, r)
  ctx.arcTo(x + width, y + height, x, y + height, r)
  ctx.arcTo(x, y + height, x, y, r)
  ctx.arcTo(x, y, x + width, y, r)
  ctx.closePath()
}

/** One paper shell (background, shadow, paper, rules, margin, footer, border). */
function drawPaperShell(
  ctx: CanvasRenderingContext2D,
  tokens: ThemeTokens,
  footer: string,
  drawContent: () => void,
): void {
  const cardWidth = CARD_WIDTH - CARD_INSET * 2
  const cardHeight = CARD_HEIGHT - CARD_INSET * 2

  ctx.clearRect(0, 0, CARD_WIDTH, CARD_HEIGHT)
  ctx.fillStyle = tokens.background
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)

  ctx.fillStyle = tokens.inkShadow
  roundRectPath(ctx, CARD_INSET + 12, CARD_INSET + 12, cardWidth, cardHeight, 18)
  ctx.fill()

  ctx.fillStyle = tokens.paper
  roundRectPath(ctx, CARD_INSET, CARD_INSET, cardWidth, cardHeight, 18)
  ctx.fill()

  ctx.save()
  roundRectPath(ctx, CARD_INSET, CARD_INSET, cardWidth, cardHeight, 18)
  ctx.clip()

  // Ruled paper lines.
  ctx.strokeStyle = tokens.rule
  ctx.lineWidth = 2.5
  for (let y = RULED_START_Y; y < CARD_HEIGHT - CARD_INSET; y += RULE_SPACING) {
    ctx.beginPath()
    ctx.moveTo(CARD_INSET, y)
    ctx.lineTo(CARD_WIDTH - CARD_INSET, y)
    ctx.stroke()
  }

  // Red notebook margin.
  ctx.strokeStyle = tokens.margin
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(MARGIN_X, CARD_INSET)
  ctx.lineTo(MARGIN_X, CARD_HEIGHT - CARD_INSET)
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'

  drawContent()

  ctx.strokeStyle = tokens.rule
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(CONTENT_LEFT, FOOTER_RULE_Y)
  ctx.lineTo(CONTENT_RIGHT, FOOTER_RULE_Y)
  ctx.stroke()

  ctx.fillStyle = tokens.muted
  setFont(ctx, 600, 22, tokens.fonts.mono)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(footer, CONTENT_LEFT, FOOTER_BASELINE_Y)

  ctx.restore()

  ctx.strokeStyle = tokens.foreground
  ctx.lineWidth = 6
  roundRectPath(ctx, CARD_INSET, CARD_INSET, cardWidth, cardHeight, 18)
  ctx.stroke()
}

function drawDashedRule(
  ctx: CanvasRenderingContext2D,
  tokens: ThemeTokens,
  y: number,
): void {
  ctx.save()
  ctx.strokeStyle = tokens.foreground
  ctx.globalAlpha = 0.35
  ctx.lineWidth = 3
  ctx.setLineDash([12, 10])
  ctx.beginPath()
  ctx.moveTo(CONTENT_LEFT, y)
  ctx.lineTo(CONTENT_RIGHT, y)
  ctx.stroke()
  ctx.restore()
}

function createPixelCanvas(size: number, paint: (sink: PixelSink) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')
  const sink: PixelSink = {
    set(x, y, color, alpha = 1) {
      if (x < 0 || y < 0 || x >= size || y >= size) return
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha))
      ctx.fillStyle = color
      ctx.fillRect(x, y, 1, 1)
    },
  }
  paint(sink)
  ctx.globalAlpha = 1
  return canvas
}

function paintCharacterSprite(buddyId: string): Sprite {
  const id = buddyId.trim()
  const pixelDef =
    id.length > 0 && id !== 'nini' && (isBuddyId(id) || isPixelPersonaId(id))
      ? getPixelDef(id)
      : null
  if (pixelDef) {
    const canvas = createPixelCanvas(GRID, (sink) => {
      paintBuddy(sink, pixelDef, { eyes: 'happy', mouth: 'smile' })
    })
    return { kind: 'buddy', canvas }
  }
  const palette = isDarkDocument() ? CAT_PALETTES.dark : CAT_PALETTES.light
  const face: CatFace = { eyes: 'happy', mouth: 'smile', brows: 'none', lookX: 0, lookY: 0 }
  const pose: CatPose = { shear: 0, xShift: 0, earTwitch: 0 }
  const canvas = createPixelCanvas(CAT_GRID, (sink) => {
    paintCatFace(sink, palette, face, pose)
  })
  return { kind: 'cat', canvas }
}

function clampRoast(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(5, Math.max(0, Math.round(value)))
}

function formatExamDate(raw: string): string {
  const value = raw.trim()
  const monthMatch = /^(\d{4})-(\d{2})$/.exec(value)
  if (monthMatch) {
    const year = Number(monthMatch[1])
    const month = Number(monthMatch[2])
    if (month >= 1 && month <= 12) {
      return new Date(year, month - 1, 1).toLocaleDateString('en-IN', {
        month: 'short',
        year: 'numeric',
      })
    }
    return value
  }
  const dayMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (dayMatch) {
    const year = Number(dayMatch[1])
    const month = Number(dayMatch[2])
    const day = Number(dayMatch[3])
    const date = new Date(year, month - 1, day)
    if (
      date.getFullYear() === year &&
      date.getMonth() === month - 1 &&
      date.getDate() === day
    ) {
      return date.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    }
  }
  return value
}

function drawPhotoSlot(
  ctx: CanvasRenderingContext2D,
  payload: AdmitPayload,
  tokens: ThemeTokens,
): void {
  const slotX = PHOTO_X
  const slotY = PHOTO_Y
  const size = PHOTO_SIZE

  ctx.fillStyle = tokens.inkShadow
  roundRectPath(ctx, slotX + 7, slotY + 7, size, size, 14)
  ctx.fill()

  ctx.fillStyle = tokens.background
  roundRectPath(ctx, slotX, slotY, size, size, 14)
  ctx.fill()

  const sprite = paintCharacterSprite(payload.buddyId)
  const drawSize = sprite.kind === 'cat' ? 160 : 162
  const dx = slotX + (size - drawSize) / 2
  const dy = slotY + (size - drawSize) / 2

  ctx.save()
  roundRectPath(ctx, slotX, slotY, size, size, 14)
  ctx.clip()
  ctx.imageSmoothingEnabled = false
  if (sprite.kind === 'cat') {
    ctx.drawImage(sprite.canvas, 0, 0, CAT_GRID, CAT_GRID, dx, dy, drawSize, drawSize)
  } else {
    const srcX = ART_X - 1
    const srcY = ART_Y - 1
    const srcSize = ART_SIZE + 2
    ctx.drawImage(sprite.canvas, srcX, srcY, srcSize, srcSize, dx, dy, drawSize, drawSize)
  }
  ctx.restore()

  ctx.strokeStyle = tokens.foreground
  ctx.lineWidth = 5
  roundRectPath(ctx, slotX, slotY, size, size, 14)
  ctx.stroke()

  ctx.fillStyle = tokens.muted
  setFont(ctx, 600, 18, tokens.fonts.mono)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(copy.shareCard.admit.photo.toUpperCase(), slotX + size / 2, slotY + size + 34)
  ctx.textAlign = 'left'
}

function drawAdmittedStamp(
  ctx: CanvasRenderingContext2D,
  tokens: ThemeTokens,
  centerX: number,
  centerY: number,
): void {
  const text = copy.shareCard.admit.admitted
  ctx.save()
  ctx.translate(centerX, centerY)
  ctx.rotate((-8 * Math.PI) / 180)
  const size = fitFontSize(ctx, text, tokens.fonts.display, 400, 46, 28, 196)
  setFont(ctx, 400, size, tokens.fonts.display)
  const textWidth = ctx.measureText(text).width
  const boxWidth = Math.min(textWidth + 64, 264)
  const boxHeight = 86

  ctx.fillStyle = tokens.paper
  roundRectPath(ctx, -boxWidth / 2, -boxHeight / 2, boxWidth, boxHeight, 10)
  ctx.fill()

  ctx.strokeStyle = tokens.margin
  ctx.lineWidth = 5
  roundRectPath(ctx, -boxWidth / 2, -boxHeight / 2, boxWidth, boxHeight, 10)
  ctx.stroke()

  ctx.fillStyle = tokens.margin
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 0, 3)
  ctx.restore()
}

function admitRows(payload: AdmitPayload): RowSpec[] {
  const admit = copy.shareCard.admit
  const empty = admit.empty
  const orEmpty = (value: string): string => (value.trim().length > 0 ? value.trim() : empty)
  const interests = payload.interests
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .join(', ')
  const goalParts = [
    payload.examGoal?.trim() ?? '',
    payload.examDate ? formatExamDate(payload.examDate) : '',
  ].filter((part) => part.length > 0)

  const rows: RowSpec[] = [
    { label: admit.labels.name, value: orEmpty(payload.name), highlight: true },
    { label: admit.labels.address, value: orEmpty(payload.addressLabel) },
    { label: admit.labels.stage, value: orEmpty(payload.stageLabel) },
    { label: admit.labels.interests, value: orEmpty(interests) },
    { label: admit.labels.buddy, value: orEmpty(payload.buddyName) },
    {
      label: admit.labels.vibe,
      value: admit.vibe.replace('{level}', String(clampRoast(payload.roastLevel))),
    },
  ]
  if (goalParts.length > 0) {
    rows.push({ label: admit.labels.goal, value: goalParts.join(' · ') })
  }
  return rows
}

type AdmitRowLayout = {
  fontSize: number
  lineHeight: number
  labelGap: number
  rowGap: number
  lines: string[][]
}

/** Pick the largest value size + line breaks whose last baseline stays above the footer. */
function layoutAdmitRows(
  ctx: CanvasRenderingContext2D,
  rows: readonly RowSpec[],
  tokens: ThemeTokens,
): AdmitRowLayout {
  const config = (fontSize: number, maxLines: number): AdmitRowLayout => {
    setFont(ctx, 600, fontSize, tokens.fonts.sans)
    const lineHeight = Math.round(fontSize * 1.26)
    const labelGap = Math.round(fontSize * 1.24)
    const rowGap = Math.round(fontSize * 0.9)
    const lines = rows.map((row) => fitLines(ctx, row.value, ROW_WIDTH, maxLines))
    return { fontSize, lineHeight, labelGap, rowGap, lines }
  }
  const bottom = (layout: AdmitRowLayout): number => {
    const totalLines = layout.lines.reduce((sum, item) => sum + item.length, 0)
    return (
      ADMIT_ROWS_TOP +
      rows.length * layout.labelGap +
      Math.max(0, totalLines - rows.length) * layout.lineHeight +
      Math.max(0, rows.length - 1) * layout.rowGap
    )
  }

  for (let fontSize = 38; fontSize >= 26; fontSize -= 2) {
    const layout = config(fontSize, ADMIT_VALUE_MAX_LINES)
    if (bottom(layout) <= ADMIT_ROWS_BOTTOM) return layout
  }
  // Last resort for extreme lists: two-line rows at the smallest readable size.
  return config(26, 2)
}

function drawAdmitCard(
  ctx: CanvasRenderingContext2D,
  payload: AdmitPayload,
  tokens: ThemeTokens,
): void {
  const admit = copy.shareCard.admit

  drawPaperShell(ctx, tokens, admit.footer, () => {
    ctx.fillStyle = tokens.muted
    setFont(ctx, 600, 22, tokens.fonts.mono)
    ctx.fillText(admit.kicker.toUpperCase(), CONTENT_LEFT, KICKER_BASELINE_Y)

    const titleSize = fitFontSize(
      ctx,
      admit.header,
      tokens.fonts.display,
      400,
      72,
      46,
      CONTENT_RIGHT - CONTENT_LEFT,
    )
    setFont(ctx, 400, titleSize, tokens.fonts.display)
    ctx.fillStyle = tokens.foreground
    ctx.fillText(admit.header, CONTENT_LEFT, TITLE_BASELINE_Y)

    drawDashedRule(ctx, tokens, 236)

    drawPhotoSlot(ctx, payload, tokens)

    const rows = admitRows(payload)
    const layout = layoutAdmitRows(ctx, rows, tokens)
    let y = ADMIT_ROWS_TOP

    rows.forEach((row, index) => {
      ctx.textAlign = 'left'
      ctx.textBaseline = 'alphabetic'
      ctx.fillStyle = tokens.muted
      setFont(ctx, 600, 20, tokens.fonts.mono)
      ctx.fillText(row.label.toUpperCase(), CONTENT_LEFT, y)

      setFont(ctx, 600, layout.fontSize, tokens.fonts.sans)
      const lines = layout.lines[index] ?? ['']
      const firstBaseline = y + layout.labelGap
      lines.forEach((line, lineIndex) => {
        const baseline = firstBaseline + lineIndex * layout.lineHeight
        if (row.highlight) {
          const width = Math.min(ctx.measureText(line).width, ROW_WIDTH)
          ctx.fillStyle = tokens.hl1
          roundRectPath(
            ctx,
            CONTENT_LEFT - 6,
            baseline - layout.fontSize * 0.82,
            width + 12,
            layout.fontSize * 1.06,
            8,
          )
          ctx.fill()
          ctx.fillStyle = tokens.hlInk
        } else {
          ctx.fillStyle = tokens.foreground
        }
        ctx.fillText(line, CONTENT_LEFT, baseline)
      })
      y = firstBaseline + (lines.length - 1) * layout.lineHeight + layout.rowGap
    })

    drawAdmittedStamp(ctx, tokens, 890, 1040)
  })
}

const REPORT_BAND_ART: Record<
  SharedRankBand,
  { character: PixelCharacterId; eyes: BuddyEyes; mouth: BuddyMouth }
> = {
  backbencher: { character: 'cloud', eyes: 'sleep', mouth: 'flat' },
  average: { character: 'chai', eyes: 'open', mouth: 'smile' },
  topper: { character: 'tara', eyes: 'happy', mouth: 'open' },
  sharma: { character: 'sharma-ji-ka-beta', eyes: 'happy', mouth: 'open' },
}

function formatReportScore(score: number): string {
  if (!Number.isFinite(score)) return '0'
  const rounded = Math.round(score * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

function paintRankSprite(bandId: SharedRankBand): Sprite {
  const art = REPORT_BAND_ART[bandId] ?? REPORT_BAND_ART.average
  const def = getPixelDef(art.character)
  const canvas = createPixelCanvas(GRID, (sink) => {
    paintBuddy(sink, def, { eyes: art.eyes, mouth: art.mouth })
  })
  return { kind: 'buddy', canvas }
}

function drawChip(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  tokens: ThemeTokens,
): void {
  ctx.fillStyle = tokens.hl2
  roundRectPath(ctx, x, y, width, height, 10)
  ctx.fill()
  ctx.strokeStyle = tokens.foreground
  ctx.lineWidth = 3
  roundRectPath(ctx, x, y, width, height, 10)
  ctx.stroke()
  ctx.fillStyle = tokens.hlInk
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + 18, y + height / 2 + 1)
  ctx.textBaseline = 'alphabetic'
}

type MissedChip = { text: string; size: number; width: number }
type PlacedChip = { chip: MissedChip; row: number; x: number }

function drawMissedChips(
  ctx: CanvasRenderingContext2D,
  concepts: readonly string[],
  tokens: ThemeTokens,
  startX: number,
  startY: number,
  maxWidth: number,
  maxRows: number,
): void {
  const chipHeight = 48
  const gap = 12
  const padX = 18
  const labels = concepts.map((item) => item.trim()).filter((item) => item.length > 0)
  if (labels.length === 0) return

  const measureChip = (label: string, maxSize: number, minSize: number): MissedChip => {
    const size = fitFontSize(
      ctx,
      label,
      tokens.fonts.hand,
      700,
      maxSize,
      minSize,
      maxWidth - padX * 2,
    )
    setFont(ctx, 700, size, tokens.fonts.hand)
    const text =
      ctx.measureText(label).width <= maxWidth - padX * 2
        ? label
        : (fitLines(ctx, label, maxWidth - padX * 2, 1)[0] ?? label)
    const width = Math.min(ctx.measureText(text).width + padX * 2, maxWidth)
    return { text, size, width }
  }

  const chips: PlacedChip[] = []
  let row = 0
  let x = startX
  let placedLabels = 0

  for (const label of labels) {
    const chip = measureChip(label, 26, 18)
    if (x > startX && x + chip.width > startX + maxWidth) {
      row += 1
      x = startX
    }
    if (row >= maxRows) break
    chips.push({ chip, row, x })
    x += chip.width + gap
    placedLabels += 1
  }

  let remaining = labels.length - placedLabels
  if (remaining > 0) {
    const moreChip = (count: number): MissedChip =>
      measureChip(copy.shareCard.report.more.replace('{count}', String(count)), 24, 16)
    let more = moreChip(remaining)
    const placeMore = (): boolean => {
      let rowIndex = row
      let xPos = x
      if (xPos > startX && xPos + more.width > startX + maxWidth) {
        rowIndex += 1
        xPos = startX
      }
      if (rowIndex >= maxRows) return false
      chips.push({ chip: more, row: rowIndex, x: xPos })
      return true
    }
    // Make room for the honest overflow pill by dropping trailing chips if needed.
    while (!placeMore()) {
      const last = chips.pop()
      if (!last) break
      remaining += 1
      more = moreChip(remaining)
      const previous = chips[chips.length - 1]
      if (previous) {
        row = previous.row
        x = previous.x + previous.chip.width + gap
      } else {
        row = 0
        x = startX
      }
    }
  }

  for (const placed of chips) {
    setFont(ctx, 700, placed.chip.size, tokens.fonts.hand)
    drawChip(
      ctx,
      placed.chip.text,
      placed.x,
      startY + placed.row * (chipHeight + gap),
      placed.chip.width,
      chipHeight,
      tokens,
    )
  }
}

function drawReportCard(
  ctx: CanvasRenderingContext2D,
  payload: ReportPayload,
  tokens: ThemeTokens,
): void {
  const report = copy.shareCard.report

  drawPaperShell(ctx, tokens, report.footer, () => {
    ctx.fillStyle = tokens.muted
    setFont(ctx, 600, 22, tokens.fonts.mono)
    ctx.fillText(report.kicker.toUpperCase(), CONTENT_LEFT, KICKER_BASELINE_Y)

    const titleText =
      payload.quizTitle.trim().length > 0 ? payload.quizTitle.trim() : copy.quiz.reportTitle
    const title = fitBlock(
      ctx,
      titleText,
      tokens.fonts.display,
      400,
      68,
      38,
      CONTENT_RIGHT - CONTENT_LEFT,
      2,
    )
    setFont(ctx, 400, title.size, tokens.fonts.display)
    ctx.fillStyle = tokens.foreground
    const titleLineHeight = Math.round(title.size * 1.08)
    title.lines.forEach((line, index) => {
      ctx.fillText(line, CONTENT_LEFT, TITLE_BASELINE_Y + index * titleLineHeight)
    })
    const ruleY = Math.min(
      TITLE_BASELINE_Y + (title.lines.length - 1) * titleLineHeight + 46,
      REPORT_TITLE_RULE_MAX_Y,
    )
    drawDashedRule(ctx, tokens, ruleY)

    const candidate =
      payload.candidateName.trim().length > 0
        ? payload.candidateName.trim()
        : copy.quiz.candidateFallback
    ctx.fillStyle = tokens.muted
    setFont(ctx, 600, 20, tokens.fonts.mono)
    ctx.fillText(copy.quiz.candidate.toUpperCase(), CONTENT_LEFT, ruleY + 58)

    const candidateSize = fitFontSize(ctx, candidate, tokens.fonts.sans, 700, 38, 24, 540)
    setFont(ctx, 700, candidateSize, tokens.fonts.sans)
    ctx.fillStyle = tokens.foreground
    const candidateLines = fitLines(ctx, candidate, 540, 2)
    const candidateLineHeight = Math.round(candidateSize * 1.18)
    const candidateFirst = ruleY + 106
    candidateLines.forEach((line, index) => {
      ctx.fillText(line, CONTENT_LEFT, candidateFirst + index * candidateLineHeight)
    })

    const dateLabelY =
      candidateFirst + (candidateLines.length - 1) * candidateLineHeight + 56
    ctx.fillStyle = tokens.muted
    setFont(ctx, 600, 20, tokens.fonts.mono)
    ctx.fillText(report.date.toUpperCase(), CONTENT_LEFT, dateLabelY)
    const dateValue = normalizeText(payload.dateLabel) || fallbackDateLabel()
    const dateSize = fitFontSize(ctx, dateValue, tokens.fonts.sans, 600, 30, 20, 520)
    setFont(ctx, 600, dateSize, tokens.fonts.sans)
    ctx.fillStyle = tokens.foreground
    ctx.fillText(fitLines(ctx, dateValue, 520, 1)[0] ?? dateValue, CONTENT_LEFT, dateLabelY + 42)

    // Red-pen circle around the score.
    const scoreCx = 330
    const scoreCy = 690
    ctx.save()
    ctx.strokeStyle = tokens.margin
    ctx.lineCap = 'round'
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.ellipse(scoreCx, scoreCy, 186, 122, -0.14, 0.18, Math.PI * 2 + 0.28)
    ctx.stroke()
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.ellipse(scoreCx + 4, scoreCy + 3, 180, 118, -0.1, 2.3, 4.5)
    ctx.stroke()
    ctx.restore()

    const percentText = `${Math.round(payload.percent)}%`
    const percentSize = fitFontSize(ctx, percentText, tokens.fonts.display, 400, 132, 72, 320)
    setFont(ctx, 400, percentSize, tokens.fonts.display)
    ctx.fillStyle = tokens.foreground
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(percentText, scoreCx, scoreCy + 6)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'

    const scoreLine = copy.quiz.scoreLine
      .replace('{score}', formatReportScore(payload.score))
      .replace('{total}', String(payload.total))
    const scoreLineSize = fitFontSize(ctx, scoreLine, tokens.fonts.sans, 600, 30, 20, 360)
    setFont(ctx, 600, scoreLineSize, tokens.fonts.sans)
    ctx.fillStyle = tokens.muted
    ctx.textAlign = 'center'
    ctx.fillText(scoreLine, scoreCx, scoreCy + 176)
    ctx.textAlign = 'left'

    // Rank stamp with the real pixel character.
    const stampCx = 846
    const stampCy = 536
    const stampRadius = 126
    ctx.fillStyle = tokens.inkShadow
    ctx.beginPath()
    ctx.arc(stampCx + 7, stampCy + 7, stampRadius, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = tokens.paper
    ctx.beginPath()
    ctx.arc(stampCx, stampCy, stampRadius, 0, Math.PI * 2)
    ctx.fill()

    const sprite = paintRankSprite(payload.bandId)
    const artSize = 168
    ctx.save()
    ctx.beginPath()
    ctx.arc(stampCx, stampCy, stampRadius - 8, 0, Math.PI * 2)
    ctx.clip()
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(
      sprite.canvas,
      ART_X - 1,
      ART_Y - 1,
      ART_SIZE + 2,
      ART_SIZE + 2,
      stampCx - artSize / 2,
      stampCy - artSize / 2,
      artSize,
      artSize,
    )
    ctx.restore()

    ctx.strokeStyle = tokens.foreground
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.arc(stampCx, stampCy, stampRadius, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = tokens.margin
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(stampCx, stampCy, stampRadius - 12, 0, Math.PI * 2)
    ctx.stroke()

    const bandLabel = copy.quiz.reportRanks[payload.bandId] ?? copy.quiz.reportRanks.average
    ctx.save()
    ctx.translate(stampCx, 724)
    ctx.rotate((-4 * Math.PI) / 180)
    const pillSize = fitFontSize(ctx, bandLabel, tokens.fonts.hand, 700, 34, 20, 300)
    setFont(ctx, 700, pillSize, tokens.fonts.hand)
    const pillWidth = Math.min(Math.max(ctx.measureText(bandLabel).width + 44, 180), 330)
    const pillHeight = 60
    ctx.fillStyle = tokens.inkShadow
    roundRectPath(ctx, -pillWidth / 2 + 5, -pillHeight / 2 + 5, pillWidth, pillHeight, 30)
    ctx.fill()
    ctx.fillStyle = tokens.hl3
    roundRectPath(ctx, -pillWidth / 2, -pillHeight / 2, pillWidth, pillHeight, 30)
    ctx.fill()
    ctx.strokeStyle = tokens.foreground
    ctx.lineWidth = 4
    roundRectPath(ctx, -pillWidth / 2, -pillHeight / 2, pillWidth, pillHeight, 30)
    ctx.stroke()
    ctx.fillStyle = tokens.hlInk
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(bandLabel, 0, 2)
    ctx.restore()
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'

    // Missed concepts as highlighter chips.
    const missedHeadingY = 906
    ctx.fillStyle = tokens.foreground
    setFont(ctx, 700, 30, tokens.fonts.hand)
    ctx.fillText(copy.quiz.missedHeading, CONTENT_LEFT, missedHeadingY)

    const concepts = payload.missedConcepts
    if (concepts.every((item) => item.trim().length === 0)) {
      setFont(ctx, 600, 28, tokens.fonts.hand)
      ctx.fillStyle = tokens.muted
      const emptyLines = fitLines(
        ctx,
        copy.quiz.noMissed,
        CONTENT_RIGHT - CONTENT_LEFT,
        2,
      )
      emptyLines.forEach((line, index) => {
        ctx.fillText(line, CONTENT_LEFT, missedHeadingY + 54 + index * 40)
      })
    } else {
      drawMissedChips(
        ctx,
        concepts,
        tokens,
        CONTENT_LEFT,
        missedHeadingY + 24,
        CONTENT_RIGHT - CONTENT_LEFT,
        4,
      )
    }
  })
}

type RankId = (typeof RANKS)[number]['id']

type RankArt = {
  character: PixelCharacterId
  eyes: BuddyEyes
  mouth: BuddyMouth
}

// Built-in pixel characters for each rank id, painted with the shared buddy
// rasteriser (same style as the report card band stamp).
const RANK_ART: Record<RankId, RankArt> = {
  backbencher: { character: 'cloud', eyes: 'sleep', mouth: 'flat' },
  monitor: { character: 'pencil', eyes: 'open', mouth: 'smile' },
  topper: { character: 'tara', eyes: 'happy', mouth: 'open' },
  sharma: { character: 'sharma-ji-ka-beta', eyes: 'happy', mouth: 'open' },
  aryabhatta: { character: 'rocket', eyes: 'happy', mouth: 'open' },
}

const PROGRESS_NAME_WIDTH = 560
const PROGRESS_MASTERY_LIMIT = 6
const PROGRESS_MASTERY_MAX_Y = 1160
const PROGRESS_CHIP_HEIGHT = 54
const PROGRESS_CHIP_GAP = 12

type MasteryStatus = 'solid' | 'learning'

type MasteryChip = { text: string; status: MasteryStatus }

function normalizeText(value: string | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim()
}

function safeCount(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.round(value))
}

function fallbackDateLabel(): string {
  return new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function progressRankId(label: string): RankId {
  const wanted = normalizeText(label).toLowerCase()
  const exact = RANKS.find((rank) => rank.label.toLowerCase() === wanted)
  if (exact) return exact.id
  // Long custom labels keep the matching rank character when they start with a rank label.
  const prefix = RANKS.find((rank) => wanted.startsWith(rank.label.toLowerCase()))
  if (prefix) return prefix.id
  return RANKS[0]?.id ?? 'backbencher'
}

function paintRankCharacter(rankId: RankId): Sprite {
  const art = RANK_ART[rankId]
  const def = getPixelDef(art.character)
  const canvas = createPixelCanvas(GRID, (sink) => {
    paintBuddy(sink, def, { eyes: art.eyes, mouth: art.mouth })
  })
  return { kind: 'buddy', canvas }
}

function paintGlyphCanvas(glyph: PixelGlyphId, active: boolean): HTMLCanvasElement {
  const sprite = GLYPHS[glyph]
  const palette = active ? sprite.active : sprite.idle
  return createPixelCanvas(GLYPH_GRID, (sink) => {
    for (let y = 0; y < GLYPH_GRID; y += 1) {
      const row = sprite.mask[y] ?? ''
      for (let x = 0; x < GLYPH_GRID; x += 1) {
        const color = palette[row[x] ?? '.']
        if (color) sink.set(x, y, color)
      }
    }
  })
}

function drawPixelGlyph(
  ctx: CanvasRenderingContext2D,
  glyph: PixelGlyphId,
  x: number,
  y: number,
  size: number,
  active: boolean,
): void {
  const canvas = paintGlyphCanvas(glyph, active)
  ctx.save()
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(canvas, 0, 0, GLYPH_GRID, GLYPH_GRID, x, y, size, size)
  ctx.restore()
}

function drawGoalTargetIcon(
  ctx: CanvasRenderingContext2D,
  tokens: ThemeTokens,
  x: number,
  y: number,
  size: number,
): void {
  const cx = x + size / 2
  const cy = y + size / 2
  ctx.save()
  ctx.strokeStyle = tokens.foreground
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(cx, cy, size * 0.44, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = tokens.margin
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(cx, cy, size * 0.23, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = tokens.margin
  ctx.beginPath()
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawProgressStatTile(
  ctx: CanvasRenderingContext2D,
  tokens: ThemeTokens,
  x: number,
  y: number,
  width: number,
  height: number,
  drawIcon: (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => void,
  value: string,
  label: string,
): void {
  ctx.fillStyle = tokens.inkShadow
  roundRectPath(ctx, x + 5, y + 5, width, height, 14)
  ctx.fill()
  ctx.fillStyle = tokens.background
  roundRectPath(ctx, x, y, width, height, 14)
  ctx.fill()
  ctx.strokeStyle = tokens.foreground
  ctx.lineWidth = 4
  roundRectPath(ctx, x, y, width, height, 14)
  ctx.stroke()

  const iconSize = 44
  drawIcon(ctx, x + 18, y + 18, iconSize)

  const textLeft = x + 18 + iconSize + 12
  const valueSize = fitFontSize(
    ctx,
    value,
    tokens.fonts.display,
    400,
    38,
    22,
    width - (textLeft - x) - 14,
  )
  setFont(ctx, 400, valueSize, tokens.fonts.display)
  ctx.fillStyle = tokens.foreground
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(value, textLeft, y + 60)

  const upperLabel = label.toUpperCase()
  const labelSize = fitFontSize(
    ctx,
    upperLabel,
    tokens.fonts.mono,
    600,
    17,
    12,
    width - 36,
  )
  setFont(ctx, 600, labelSize, tokens.fonts.mono)
  ctx.fillStyle = tokens.muted
  ctx.fillText(upperLabel, x + 18, y + height - 24)
}

function drawProgressRankStamp(
  ctx: CanvasRenderingContext2D,
  payload: ProgressPayload,
  tokens: ThemeTokens,
): void {
  const rankId = progressRankId(payload.rankLabel)
  const fallbackLabel =
    RANKS.find((rank) => rank.id === rankId)?.label ?? copy.progress.rankTitle
  const rankLabel = normalizeText(payload.rankLabel) || fallbackLabel
  const cx = 858
  const cy = 198
  const radius = 102

  ctx.fillStyle = tokens.inkShadow
  ctx.beginPath()
  ctx.arc(cx + 6, cy + 6, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = tokens.paper
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.fill()

  const sprite = paintRankCharacter(rankId)
  const artSize = 142
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, radius - 8, 0, Math.PI * 2)
  ctx.clip()
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(
    sprite.canvas,
    ART_X - 1,
    ART_Y - 1,
    ART_SIZE + 2,
    ART_SIZE + 2,
    cx - artSize / 2,
    cy - artSize / 2,
    artSize,
    artSize,
  )
  ctx.restore()

  ctx.strokeStyle = tokens.foreground
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = tokens.margin
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(cx, cy, radius - 12, 0, Math.PI * 2)
  ctx.stroke()

  ctx.save()
  ctx.translate(cx, cy + radius + 34)
  ctx.rotate((-4 * Math.PI) / 180)
  const pillMaxWidth = 310
  const pillTextMax = pillMaxWidth - 44
  const pillSize = fitFontSize(
    ctx,
    rankLabel,
    tokens.fonts.hand,
    700,
    28,
    18,
    pillTextMax,
  )
  setFont(ctx, 700, pillSize, tokens.fonts.hand)
  const pillText =
    ctx.measureText(rankLabel).width <= pillTextMax
      ? rankLabel
      : (fitLines(ctx, rankLabel, pillTextMax, 1)[0] ?? rankLabel)
  const pillWidth = Math.min(ctx.measureText(pillText).width + 44, pillMaxWidth)
  const pillHeight = 54
  ctx.fillStyle = tokens.inkShadow
  roundRectPath(
    ctx,
    -pillWidth / 2 + 4,
    -pillHeight / 2 + 4,
    pillWidth,
    pillHeight,
    27,
  )
  ctx.fill()
  ctx.fillStyle = tokens.hl1
  roundRectPath(ctx, -pillWidth / 2, -pillHeight / 2, pillWidth, pillHeight, 27)
  ctx.fill()
  ctx.strokeStyle = tokens.foreground
  ctx.lineWidth = 4
  roundRectPath(ctx, -pillWidth / 2, -pillHeight / 2, pillWidth, pillHeight, 27)
  ctx.stroke()
  ctx.fillStyle = tokens.hlInk
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(pillText, 0, 2)
  ctx.restore()
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
}

function progressMasteryItems(payload: ProgressPayload): {
  items: MasteryChip[]
  overflow: number
} {
  const seen = new Set<string>()
  const all: MasteryChip[] = []
  const push = (raw: string, status: MasteryStatus): void => {
    const text = normalizeText(raw)
    if (text.length === 0) return
    const key = text.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    all.push({ text, status })
  }
  for (const name of payload.solid) push(name, 'solid')
  for (const name of payload.learning) push(name, 'learning')
  if (all.length > PROGRESS_MASTERY_LIMIT) {
    // Leave room in the six-chip flow for the honest overflow pill.
    const items = all.slice(0, PROGRESS_MASTERY_LIMIT - 1)
    return { items, overflow: all.length - items.length }
  }
  return { items: all, overflow: 0 }
}

function drawMasteryChip(
  ctx: CanvasRenderingContext2D,
  tokens: ThemeTokens,
  chip: MasteryChip,
  x: number,
  y: number,
  width: number,
  height: number,
  fontSize: number,
): void {
  ctx.fillStyle = chip.status === 'solid' ? tokens.hl3 : tokens.hl1
  roundRectPath(ctx, x, y, width, height, 12)
  ctx.fill()
  ctx.strokeStyle = tokens.foreground
  ctx.lineWidth = 3
  roundRectPath(ctx, x, y, width, height, 12)
  ctx.stroke()

  const iconX = x + 18
  const iconY = y + height / 2
  ctx.save()
  ctx.strokeStyle = tokens.hlInk
  ctx.lineWidth = 3.5
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  if (chip.status === 'solid') {
    ctx.moveTo(iconX, iconY + 1)
    ctx.lineTo(iconX + 6, iconY + 7)
    ctx.lineTo(iconX + 15, iconY - 6)
  } else {
    ctx.moveTo(iconX, iconY + 2)
    ctx.lineTo(iconX + 7.5, iconY - 5)
    ctx.lineTo(iconX + 15, iconY + 2)
    ctx.moveTo(iconX, iconY + 9)
    ctx.lineTo(iconX + 7.5, iconY + 2)
    ctx.lineTo(iconX + 15, iconY + 9)
  }
  ctx.stroke()
  ctx.restore()

  ctx.fillStyle = tokens.hlInk
  setFont(ctx, 700, fontSize, tokens.fonts.hand)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(chip.text, x + 42, y + height / 2 + 2)
  ctx.textBaseline = 'alphabetic'
}

function drawProgressMastery(
  ctx: CanvasRenderingContext2D,
  payload: ProgressPayload,
  tokens: ThemeTokens,
  topY: number,
): void {
  const maxWidth = CONTENT_RIGHT - CONTENT_LEFT
  const heading = copy.progress.masteryTitle
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  setFont(ctx, 700, 36, tokens.fonts.hand)
  const headingWidth = Math.min(ctx.measureText(heading).width + 18, 360)
  ctx.fillStyle = tokens.hl1
  roundRectPath(ctx, CONTENT_LEFT - 4, topY + 8, headingWidth, 10, 5)
  ctx.fill()
  ctx.fillStyle = tokens.foreground
  ctx.fillText(heading, CONTENT_LEFT, topY)

  const { items, overflow } = progressMasteryItems(payload)
  if (items.length === 0 && overflow === 0) {
    setFont(ctx, 600, 28, tokens.fonts.hand)
    ctx.fillStyle = tokens.muted
    const lines = fitLines(ctx, copy.shareCard.progress.masteryEmpty, maxWidth - 40, 2)
    lines.forEach((line, index) => {
      ctx.fillText(line, CONTENT_LEFT, topY + 62 + index * 38)
    })
    return
  }

  let cursorY = topY + 26
  let remaining = overflow
  const rowHeight = PROGRESS_CHIP_HEIGHT + PROGRESS_CHIP_GAP
  const textMaxWidth = maxWidth - 60

  const drawGroup = (status: MasteryStatus, groupItems: MasteryChip[]): void => {
    if (groupItems.length === 0) return
    if (cursorY + 40 + PROGRESS_CHIP_HEIGHT > PROGRESS_MASTERY_MAX_Y) {
      remaining += groupItems.length
      return
    }
    const label = copy.progress.masteryStatus[status]
    ctx.fillStyle = status === 'solid' ? tokens.hl3 : tokens.hl1
    roundRectPath(ctx, CONTENT_LEFT, cursorY + 6, 30, 18, 5)
    ctx.fill()
    ctx.strokeStyle = tokens.foreground
    ctx.lineWidth = 2.5
    ctx.stroke()
    ctx.fillStyle = tokens.foreground
    setFont(ctx, 700, 26, tokens.fonts.hand)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(label, CONTENT_LEFT + 42, cursorY + 24)

    const rowStartY = cursorY + 40
    let x = CONTENT_LEFT
    let row = 0
    let drawn = 0
    for (const item of groupItems) {
      const size = fitFontSize(
        ctx,
        item.text,
        tokens.fonts.hand,
        700,
        26,
        17,
        textMaxWidth,
      )
      setFont(ctx, 700, size, tokens.fonts.hand)
      const text =
        ctx.measureText(item.text).width <= textMaxWidth
          ? item.text
          : (fitLines(ctx, item.text, textMaxWidth, 1)[0] ?? item.text)
      const chipWidth = Math.min(ctx.measureText(text).width + 60, maxWidth)
      if (x > CONTENT_LEFT && x + chipWidth > CONTENT_LEFT + maxWidth) {
        row += 1
        x = CONTENT_LEFT
      }
      const chipY = rowStartY + row * rowHeight
      if (chipY + PROGRESS_CHIP_HEIGHT > PROGRESS_MASTERY_MAX_Y) {
        remaining += 1
        continue
      }
      drawMasteryChip(
        ctx,
        tokens,
        { text, status },
        x,
        chipY,
        chipWidth,
        PROGRESS_CHIP_HEIGHT,
        size,
      )
      x += chipWidth + PROGRESS_CHIP_GAP
      drawn += 1
    }
    cursorY = rowStartY + (drawn > 0 ? row + 1 : 0) * rowHeight
  }

  drawGroup('solid', items.filter((item) => item.status === 'solid'))
  drawGroup('learning', items.filter((item) => item.status === 'learning'))

  if (remaining > 0 && cursorY + PROGRESS_CHIP_HEIGHT <= PROGRESS_MASTERY_MAX_Y) {
    const text = copy.shareCard.progress.more.replace('{count}', String(remaining))
    setFont(ctx, 700, 24, tokens.fonts.hand)
    const width = Math.min(ctx.measureText(text).width + 40, maxWidth)
    const y = cursorY
    ctx.fillStyle = tokens.background
    roundRectPath(ctx, CONTENT_LEFT, y, width, PROGRESS_CHIP_HEIGHT, 12)
    ctx.fill()
    ctx.save()
    ctx.strokeStyle = tokens.foreground
    ctx.lineWidth = 3
    ctx.setLineDash([9, 7])
    roundRectPath(ctx, CONTENT_LEFT, y, width, PROGRESS_CHIP_HEIGHT, 12)
    ctx.stroke()
    ctx.restore()
    ctx.fillStyle = tokens.muted
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, CONTENT_LEFT + 20, y + PROGRESS_CHIP_HEIGHT / 2 + 2)
    ctx.textBaseline = 'alphabetic'
  }
}

function drawProgressCard(
  ctx: CanvasRenderingContext2D,
  payload: ProgressPayload,
  tokens: ThemeTokens,
): void {
  const progressCopy = copy.shareCard.progress

  drawPaperShell(ctx, tokens, progressCopy.footer, () => {
    ctx.fillStyle = tokens.muted
    setFont(ctx, 600, 22, tokens.fonts.mono)
    ctx.fillText(progressCopy.kicker.toUpperCase(), CONTENT_LEFT, KICKER_BASELINE_Y)

    const rawName = normalizeText(payload.name)
    const nameText = rawName.length > 0 ? rawName : copy.rituals.greetingFallbackName
    const nameBlock = fitBlock(
      ctx,
      nameText,
      tokens.fonts.display,
      400,
      60,
      36,
      PROGRESS_NAME_WIDTH,
      2,
    )
    setFont(ctx, 400, nameBlock.size, tokens.fonts.display)
    const nameLineHeight = Math.round(nameBlock.size * 1.08)
    nameBlock.lines.forEach((line, index) => {
      const baseline = TITLE_BASELINE_Y + index * nameLineHeight
      const width = Math.min(ctx.measureText(line).width, PROGRESS_NAME_WIDTH)
      ctx.fillStyle = tokens.hl1
      roundRectPath(
        ctx,
        CONTENT_LEFT - 6,
        baseline - nameBlock.size * 0.82,
        width + 14,
        nameBlock.size * 1.04,
        8,
      )
      ctx.fill()
      ctx.fillStyle = tokens.hlInk
      ctx.fillText(line, CONTENT_LEFT, baseline)
    })
    const nameLastBaseline =
      TITLE_BASELINE_Y + (nameBlock.lines.length - 1) * nameLineHeight

    const dateLabelY = nameLastBaseline + 56
    ctx.fillStyle = tokens.muted
    setFont(ctx, 600, 20, tokens.fonts.mono)
    ctx.fillText(progressCopy.date.toUpperCase(), CONTENT_LEFT, dateLabelY)

    const rawDate = normalizeText(payload.dateLabel)
    const dateValue = rawDate.length > 0 ? rawDate : fallbackDateLabel()
    const dateMaxWidth = 520
    const dateSize = fitFontSize(
      ctx,
      dateValue,
      tokens.fonts.sans,
      600,
      30,
      20,
      dateMaxWidth,
    )
    setFont(ctx, 600, dateSize, tokens.fonts.sans)
    const dateText =
      ctx.measureText(dateValue).width <= dateMaxWidth
        ? dateValue
        : (fitLines(ctx, dateValue, dateMaxWidth, 1)[0] ?? dateValue)
    const dateValueY = dateLabelY + 42
    ctx.fillStyle = tokens.foreground
    ctx.fillText(dateText, CONTENT_LEFT, dateValueY)

    const ruleY = Math.max(dateValueY + 30, 382)
    drawDashedRule(ctx, tokens, ruleY)

    drawProgressRankStamp(ctx, payload, tokens)

    const statsTop = ruleY + 32
    const tileGap = 20
    const tileHeight = 144
    const tileWidth = Math.floor((CONTENT_RIGHT - CONTENT_LEFT - tileGap * 2) / 3)
    const firstTileX = CONTENT_LEFT
    const secondTileX = CONTENT_LEFT + tileWidth + tileGap
    const thirdTileX = CONTENT_LEFT + (tileWidth + tileGap) * 2
    const streak = safeCount(payload.streak)
    const totalPoints = safeCount(payload.totalPoints)
    const dailyGoal = safeCount(payload.dailyGoal)

    drawProgressStatTile(
      ctx,
      tokens,
      firstTileX,
      statsTop,
      tileWidth,
      tileHeight,
      (iconCtx, x, y, size) =>
        drawPixelGlyph(iconCtx, 'flame', x, y, size, streak > 0),
      copy.progress.streakValue.replace('{streak}', String(streak)),
      copy.progress.streakTitle,
    )
    drawProgressStatTile(
      ctx,
      tokens,
      secondTileX,
      statsTop,
      tileWidth,
      tileHeight,
      (iconCtx, x, y, size) =>
        drawPixelGlyph(iconCtx, 'brain', x, y, size, totalPoints > 0),
      String(totalPoints),
      copy.progress.dailyGoalUnit,
    )
    drawProgressStatTile(
      ctx,
      tokens,
      thirdTileX,
      statsTop,
      tileWidth,
      tileHeight,
      (iconCtx, x, y, size) => drawGoalTargetIcon(iconCtx, tokens, x, y, size),
      String(dailyGoal),
      copy.progress.dailyGoalTitle,
    )

    const masteryHeadingY = statsTop + tileHeight + 72
    drawProgressMastery(ctx, payload, tokens, masteryHeadingY)
  })
}

function slugify(value: string): string {
  const slug = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
    .replace(/-+$/g, '')
  return slug.length > 0 ? slug : 'card'
}

function slugSource(payload: ShareCardPayload): string {
  switch (payload.kind) {
    case 'admit':
      return payload.name
    case 'report':
      return payload.quizTitle
    case 'progress':
      return payload.name
  }
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob !== 'function') {
      reject(new Error('Canvas export unavailable'))
      return
    }
    try {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Share card export failed'))
      }, 'image/png')
    } catch (error) {
      reject(error instanceof Error ? error : new Error('Share card export failed'))
    }
  })
}

/** 1080x1350 PNG, active theme tokens, real pixel rasterisers, no network. */
export async function renderShareCard(payload: ShareCardPayload): Promise<RenderedShareCard> {
  if (typeof document === 'undefined') {
    throw new Error('Share card needs a browser canvas')
  }
  await waitForFonts()
  const tokens = readThemeTokens()
  const canvas = document.createElement('canvas')
  canvas.width = CARD_WIDTH
  canvas.height = CARD_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')
  ctx.imageSmoothingEnabled = false

  if (payload.kind === 'admit') {
    drawAdmitCard(ctx, payload, tokens)
  } else if (payload.kind === 'report') {
    drawReportCard(ctx, payload, tokens)
  } else {
    drawProgressCard(ctx, payload, tokens)
  }

  const blob = await canvasToBlob(canvas)
  return {
    blob,
    filename: `niniexambuddy-${payload.kind}-${slugify(slugSource(payload))}.png`,
  }
}
