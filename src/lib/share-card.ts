// src/lib/share-card.ts, 1080x1350 Rough Copy share-card PNGs drawn on a
// canvas from existing app data. Lazy-loaded only by ShareCardDialog so the
// rasterisers never ride in the entry or shell chunks. No network, ever.
import { copy } from '@/copy'
import { CAT_GRID, paintCatFace } from '@/lib/nini-cat/mask'
import { CAT_PALETTES, isDarkDocument } from '@/lib/nini-cat/palette'
import type { CatFace, CatPose } from '@/lib/nini-cat/types'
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

function drawAdmitCard(
  ctx: CanvasRenderingContext2D,
  payload: AdmitPayload,
  tokens: ThemeTokens,
): void {
  const admit = copy.shareCard.admit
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

  ctx.strokeStyle = tokens.rule
  ctx.lineWidth = 2.5
  for (let y = 268; y < CARD_HEIGHT - CARD_INSET; y += 74) {
    ctx.beginPath()
    ctx.moveTo(CARD_INSET, y)
    ctx.lineTo(CARD_WIDTH - CARD_INSET, y)
    ctx.stroke()
  }

  ctx.strokeStyle = tokens.margin
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(104, CARD_INSET)
  ctx.lineTo(104, CARD_HEIGHT - CARD_INSET)
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = tokens.muted
  setFont(ctx, 600, 22, tokens.fonts.mono)
  ctx.fillText(admit.kicker.toUpperCase(), CONTENT_LEFT, 112)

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
  ctx.fillText(admit.header, CONTENT_LEFT, 204)

  ctx.save()
  ctx.strokeStyle = tokens.foreground
  ctx.globalAlpha = 0.35
  ctx.lineWidth = 3
  ctx.setLineDash([12, 10])
  ctx.beginPath()
  ctx.moveTo(CONTENT_LEFT, 236)
  ctx.lineTo(CONTENT_RIGHT, 236)
  ctx.stroke()
  ctx.restore()

  drawPhotoSlot(ctx, payload, tokens)

  const rows = admitRows(payload)
  const valueFontSize = 38
  const valueLineHeight = 48
  const labelFontSize = 20
  const labelGap = 48
  const rowGap = 26
  let y = 292

  for (const row of rows) {
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = tokens.muted
    setFont(ctx, 600, labelFontSize, tokens.fonts.mono)
    ctx.fillText(row.label.toUpperCase(), CONTENT_LEFT, y)

    setFont(ctx, 600, valueFontSize, tokens.fonts.sans)
    const lines = fitLines(ctx, row.value, ROW_WIDTH, 3)
    const firstBaseline = y + labelGap
    lines.forEach((line, index) => {
      const baseline = firstBaseline + index * valueLineHeight
      if (row.highlight) {
        const width = Math.min(ctx.measureText(line).width, ROW_WIDTH)
        ctx.fillStyle = tokens.hl1
        roundRectPath(
          ctx,
          CONTENT_LEFT - 6,
          baseline - valueFontSize * 0.82,
          width + 12,
          valueFontSize * 1.06,
          8,
        )
        ctx.fill()
        ctx.fillStyle = tokens.hlInk
      } else {
        ctx.fillStyle = tokens.foreground
      }
      ctx.fillText(line, CONTENT_LEFT, baseline)
    })
    y = firstBaseline + (lines.length - 1) * valueLineHeight + rowGap
  }

  drawAdmittedStamp(ctx, tokens, 890, 1040)

  ctx.strokeStyle = tokens.rule
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(CONTENT_LEFT, 1238)
  ctx.lineTo(CONTENT_RIGHT, 1238)
  ctx.stroke()

  ctx.fillStyle = tokens.muted
  setFont(ctx, 600, 22, tokens.fonts.mono)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(admit.footer, CONTENT_LEFT, 1290)

  ctx.restore()

  ctx.strokeStyle = tokens.foreground
  ctx.lineWidth = 6
  roundRectPath(ctx, CARD_INSET, CARD_INSET, cardWidth, cardHeight, 18)
  ctx.stroke()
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
  let x = startX
  let row = 0
  let drawn = 0

  const place = (text: string, size: number): boolean => {
    setFont(ctx, 700, size, tokens.fonts.hand)
    const width = Math.min(ctx.measureText(text).width + padX * 2, maxWidth)
    if (x > startX && x + width > startX + maxWidth) {
      row += 1
      x = startX
    }
    if (row >= maxRows) return false
    drawChip(ctx, text, x, startY + row * (chipHeight + gap), width, chipHeight, tokens)
    x += width + gap
    drawn += 1
    return true
  }

  for (const raw of concepts) {
    const label = raw.trim()
    if (label.length === 0) continue
    const size = fitFontSize(ctx, label, tokens.fonts.hand, 700, 26, 18, maxWidth - padX * 2)
    setFont(ctx, 700, size, tokens.fonts.hand)
    const text =
      ctx.measureText(label).width <= maxWidth - padX * 2
        ? label
        : (fitLines(ctx, label, maxWidth - padX * 2, 1)[0] ?? label)
    if (!place(text, size)) break
  }

  const remaining = concepts.filter((item) => item.trim().length > 0).length - drawn
  if (remaining > 0) {
    const moreLabel = copy.shareCard.report.more.replace('{count}', String(remaining))
    const size = fitFontSize(ctx, moreLabel, tokens.fonts.hand, 700, 24, 16, maxWidth - padX * 2)
    place(moreLabel, size)
  }
}

function drawReportCard(
  ctx: CanvasRenderingContext2D,
  payload: ReportPayload,
  tokens: ThemeTokens,
): void {
  const report = copy.shareCard.report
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
  for (let y = 268; y < CARD_HEIGHT - CARD_INSET; y += 74) {
    ctx.beginPath()
    ctx.moveTo(CARD_INSET, y)
    ctx.lineTo(CARD_WIDTH - CARD_INSET, y)
    ctx.stroke()
  }

  // Red notebook margin.
  ctx.strokeStyle = tokens.margin
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(104, CARD_INSET)
  ctx.lineTo(104, CARD_HEIGHT - CARD_INSET)
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = tokens.muted
  setFont(ctx, 600, 22, tokens.fonts.mono)
  ctx.fillText(report.kicker.toUpperCase(), CONTENT_LEFT, 112)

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
    ctx.fillText(line, CONTENT_LEFT, 204 + index * titleLineHeight)
  })
  const ruleY = Math.min(204 + (title.lines.length - 1) * titleLineHeight + 34, 288)

  ctx.save()
  ctx.strokeStyle = tokens.foreground
  ctx.globalAlpha = 0.35
  ctx.lineWidth = 3
  ctx.setLineDash([12, 10])
  ctx.beginPath()
  ctx.moveTo(CONTENT_LEFT, ruleY)
  ctx.lineTo(CONTENT_RIGHT, ruleY)
  ctx.stroke()
  ctx.restore()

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
  const dateSize = fitFontSize(
    ctx,
    payload.dateLabel,
    tokens.fonts.sans,
    600,
    30,
    20,
    520,
  )
  setFont(ctx, 600, dateSize, tokens.fonts.sans)
  ctx.fillStyle = tokens.foreground
  ctx.fillText(payload.dateLabel, CONTENT_LEFT, dateLabelY + 42)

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
    ctx.fillText(copy.quiz.noMissed, CONTENT_LEFT, missedHeadingY + 54)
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

  ctx.strokeStyle = tokens.rule
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(CONTENT_LEFT, 1238)
  ctx.lineTo(CONTENT_RIGHT, 1238)
  ctx.stroke()

  ctx.fillStyle = tokens.muted
  setFont(ctx, 600, 22, tokens.fonts.mono)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(report.footer, CONTENT_LEFT, 1290)

  ctx.restore()

  ctx.strokeStyle = tokens.foreground
  ctx.lineWidth = 6
  roundRectPath(ctx, CARD_INSET, CARD_INSET, cardWidth, cardHeight, 18)
  ctx.stroke()
}

function slugify(value: string): string {
  const slug = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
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
    throw new Error(`Share card kind "${payload.kind}" is not supported yet`)
  }

  const blob = await canvasToBlob(canvas)
  return {
    blob,
    filename: `niniexambuddy-${payload.kind}-${slugify(slugSource(payload))}.png`,
  }
}
