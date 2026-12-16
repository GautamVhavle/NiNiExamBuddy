import type { BuddyDef, BuddyExpression } from './types'

/** 32×32 logical canvas: 8px side margin, 11px headroom for particles, 5px below for the shadow. */
export const GRID = 32
export const ART_X = 8
export const ART_Y = 11
export const ART_SIZE = 16

export const INK = '#161A33'
export const PAPER = '#FFF8EC'
export const WHITE = '#FFFFFF'
export const TONGUE = '#F27C8A'

/** Fixed character-neutral colours for effects. */
export const HEART = '#F05C9A'
export const TEAR = '#4FA3F7'
export const SOFT = '#7C88A8'

export type PixelSink = {
  set(x: number, y: number, color: string, alpha?: number): void
}

function maskColor(def: BuddyDef, ch: string): string | null {
  const { palette } = def
  switch (ch) {
    case '#':
      return palette.main
    case 'o':
      return palette.light
    case 's':
      return palette.dark
    case 'a':
      return palette.accent
    case 'w':
      return palette.skin ?? PAPER
    case 'W':
      return palette.white ?? WHITE
    case 'g':
      return palette.glasses ?? palette.accent
    case 'i':
      return palette.ink ?? INK
    default:
      return null
  }
}

const clampLook = (value: number): number => (value > 0.5 ? 1 : value < -0.5 ? -1 : 0)

/**
 * Rasterises one pixel-character frame (body mask + expression) into `sink`,
 * in the 32×32 logical grid. Pure and DOM-free so the same paint code drives
 * the canvas engine and preview tooling.
 */
export function paintBuddy(sink: PixelSink, def: BuddyDef, expr: BuddyExpression): void {
  for (let y = 0; y < ART_SIZE; y += 1) {
    const row = def.mask[y] ?? ''
    for (let x = 0; x < ART_SIZE; x += 1) {
      const color = maskColor(def, row[x] ?? '.')
      if (color) sink.set(ART_X + x, ART_Y + y, color)
    }
  }
  paintFace(sink, def, expr)
}

function paintFace(sink: PixelSink, def: BuddyDef, expr: BuddyExpression): void {
  const ink = def.palette.ink ?? INK
  const white = def.palette.white ?? WHITE
  const put = (x: number, y: number, color = ink, alpha = 1): void => {
    sink.set(ART_X + x, ART_Y + y, color, alpha)
  }
  const rawLook = expr.look ?? { x: 0, y: 0 }
  const shiftX = clampLook(rawLook.x)
  const shiftY = clampLook(rawLook.y)
  const eyes = [def.eyeLX, def.eyeRX]
  const ey = def.eyeY
  const mx = def.mouthX
  const my = def.mouthY

  if (def.compactEyes) {
    paintCompactEyes(put, expr.eyes, def.eyeLX - 1, def.eyeRX, ey, shiftX, shiftY, ink, white)
  } else {
    paintEyes(put, expr.eyes, eyes, ey, shiftX, shiftY, ink, white)
  }

  switch (expr.mouth) {
    case 'smile': {
      put(mx - 1, my)
      put(mx + 1, my)
      put(mx, my + 1)
      break
    }
    case 'open': {
      put(mx - 1, my)
      put(mx, my)
      put(mx + 1, my)
      put(mx - 1, my + 1)
      put(mx, my + 1, TONGUE)
      put(mx + 1, my + 1)
      break
    }
    case 'o': {
      put(mx, my)
      put(mx, my + 1)
      break
    }
    case 'flat': {
      put(mx - 1, my)
      put(mx, my)
      break
    }
    case 'frown': {
      put(mx - 1, my + 1)
      put(mx, my)
      put(mx + 1, my + 1)
      break
    }
  }
}

type PutFn = (x: number, y: number, color?: string, alpha?: number) => void

function paintEyes(
  put: PutFn,
  eyes: BuddyExpression['eyes'],
  xs: number[],
  ey: number,
  shiftX: number,
  shiftY: number,
  ink: string,
  white: string,
): void {
  switch (eyes) {
    case 'open': {
      for (const ex of xs) {
        const x = ex + shiftX
        const y = ey + shiftY
        for (let dy = 0; dy < 3; dy += 1) {
          for (let dx = 0; dx < 2; dx += 1) put(x + dx, y + dy, ink)
        }
        put(x, y, white)
      }
      break
    }
    case 'blink':
    case 'sleep': {
      for (const ex of xs) {
        put(ex, ey + 2, ink)
        put(ex + 1, ey + 2, ink)
      }
      break
    }
    case 'happy': {
      for (const ex of xs) {
        put(ex - 1, ey + 2, ink)
        put(ex, ey + 1, ink)
        put(ex + 1, ey + 1, ink)
        put(ex + 2, ey + 2, ink)
      }
      break
    }
    case 'wide': {
      for (const ex of xs) {
        const x = ex - 1 + shiftX
        const y = ey + shiftY
        for (let dy = 0; dy < 3; dy += 1) {
          for (let dx = 0; dx < 3; dx += 1) put(x + dx, y + dy, ink)
        }
        put(x, y, white)
      }
      break
    }
    case 'focus':
    case 'sad': {
      for (const ex of xs) {
        const x = ex + shiftX
        const y = ey + 1 + shiftY
        for (let dy = 0; dy < 2; dy += 1) {
          for (let dx = 0; dx < 2; dx += 1) put(x + dx, y + dy, ink)
        }
      }
      break
    }
    case 'dizzy': {
      for (const ex of xs) {
        put(ex - 1, ey, ink)
        put(ex + 1, ey, ink)
        put(ex, ey + 1, ink)
        put(ex - 1, ey + 2, ink)
        put(ex + 1, ey + 2, ink)
      }
      break
    }
    case 'heart': {
      for (const ex of xs) {
        put(ex - 1, ey, HEART)
        put(ex + 1, ey, HEART)
        put(ex - 1, ey + 1, HEART)
        put(ex, ey + 1, HEART)
        put(ex + 1, ey + 1, HEART)
        put(ex, ey + 2, HEART)
      }
      break
    }
  }
}

const clampInBox = (value: number): number => (value < 0 ? 0 : value > 1 ? 1 : value)

/**
 * Eyes drawn inside 3×3 glasses lens interiors. `leftBox` and `rightBox` are
 * the left columns of each lens interior. At rest the pupils hug the nose
 * (left lens right-aligned, right lens left-aligned); gaze slides each 2×2
 * pupil inside its lens so Sharma Ji Ka Beta and Dadi Maa track the pointer
 * like every other character.
 */
function paintCompactEyes(
  put: PutFn,
  eyes: BuddyExpression['eyes'],
  leftBox: number,
  rightBox: number,
  ey: number,
  lookX: number,
  lookY: number,
  ink: string,
  white: string,
): void {
  const left = leftBox + clampInBox(1 + lookX)
  const right = rightBox + clampInBox(lookX)
  const eyeColumns: [number, number][] = [
    [left, left + 1],
    [right, right + 1],
  ]
  const boxes = [leftBox, rightBox]
  const openTop = lookY > 0 ? ey + 1 : ey
  const focusTop = lookY < 0 ? ey : ey + 1

  switch (eyes) {
    case 'open': {
      for (const cols of eyeColumns) {
        for (let dy = 0; dy < 2; dy += 1) {
          for (const x of cols) put(x, openTop + dy, ink)
        }
        put(cols[0], openTop, white)
      }
      break
    }
    case 'blink':
    case 'sleep': {
      for (const cols of eyeColumns) {
        put(cols[0], ey + 2, ink)
        put(cols[1], ey + 2, ink)
      }
      break
    }
    case 'happy': {
      for (const box of boxes) {
        put(box, ey + 2, ink)
        put(box + 1, ey + 1, ink)
        put(box + 2, ey + 2, ink)
      }
      break
    }
    case 'wide': {
      for (const box of boxes) {
        for (let dy = 0; dy < 3; dy += 1) {
          for (let dx = 0; dx < 3; dx += 1) put(box + dx, ey + dy, ink)
        }
        put(box, ey, white)
      }
      break
    }
    case 'focus':
    case 'sad': {
      for (const cols of eyeColumns) {
        for (let dy = 0; dy < 2; dy += 1) {
          for (const x of cols) put(x, focusTop + dy, ink)
        }
      }
      break
    }
    case 'dizzy': {
      for (const box of boxes) {
        put(box, ey, ink)
        put(box + 2, ey, ink)
        put(box + 1, ey + 1, ink)
        put(box, ey + 2, ink)
        put(box + 2, ey + 2, ink)
      }
      break
    }
    case 'heart': {
      for (const box of boxes) {
        put(box, ey, HEART)
        put(box + 2, ey, HEART)
        put(box, ey + 1, HEART)
        put(box + 1, ey + 1, HEART)
        put(box + 2, ey + 1, HEART)
        put(box + 1, ey + 2, HEART)
      }
      break
    }
  }
}

/** Small pixel glyphs for particles and mood effects (`#` filled, `.` empty). */
export const HEART_PATTERN = ['##.##', '#####', '.###.', '..#..'] as const
export const SPARK_PATTERN = ['.#.', '###', '.#.'] as const
export const Z_PATTERN = ['####', '..#.', '.#..', '#...', '####'] as const
export const CONFETTI_PATTERN = ['##', '##'] as const
export const TEAR_PATTERN = ['.#', '##', '##'] as const

/** Draws a pixel glyph centred on `(cx, cy)` in logical grid coordinates. */
export function drawPattern(
  sink: PixelSink,
  pattern: readonly string[],
  cx: number,
  cy: number,
  color: string,
  alpha = 1,
): void {
  const height = pattern.length
  const width = pattern[0]?.length ?? 0
  const left = Math.round(cx - width / 2)
  const top = Math.round(cy - height / 2)
  for (let row = 0; row < height; row += 1) {
    const line = pattern[row] ?? ''
    for (let col = 0; col < width; col += 1) {
      if (line[col] === '#') sink.set(left + col, top + row, color, alpha)
    }
  }
}
