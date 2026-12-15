// src/lib/nini-cat/items.ts, the original pixel props NiNi plays with: fish,
// yarn ball, butterfly, pencil, paw, thought bubbles and floating glyphs. All
// sprites are small ASCII masks so they stay crisp at any canvas size.
import type { CatPalette } from './types'
import type { PixelSink } from './mask'

/** Shared item palette: picked to read on both light and dark app themes. */
export const ITEM_COLORS: Record<string, string> = {
  // fish
  x: '#1F3D5C',
  b: '#7EC8F2',
  B: '#3D8FD0',
  W: '#E6F7FF',
  E: '#161A33',
  w: '#FFFFFF',
  // yarn
  u: '#17473F',
  t: '#4FC3AE',
  T: '#2A8F7E',
  l: '#A8EFE2',
  // butterfly
  p: '#FF8FB5',
  P: '#E05C8C',
  y: '#FFD447',
  k: '#2B1B33',
  // pencil
  r: '#F2859E',
  m: '#C9CFE0',
  z: '#FFD447',
  Z: '#E0A81E',
  q: '#F2C59B',
  Q: '#B98B5E',
  n: '#3A2233',
  // effects
  h: '#FF5C8A',
  H: '#FFB3C8',
  g: '#FFD84D',
  G: '#FFF3B0',
  a: '#FF5C6C',
  d: '#FF4757',
  c: '#FFFFFF',
  v: '#E8E3F5',
}

export const ITEM_SPRITES = {
  fish: [
    '....xxxx....',
    '..xxbbbbxx..',
    '.xbWbbbbbbx.',
    'xbWbbEbbbbbB',
    '.xbbbbbbbbB.',
    '..xxbbbbxx..',
  ],
  yarn: [
    '..uuuu..',
    '.uttttu.',
    'utTlltTu',
    'utTlltTu',
    'uttTTttu',
    '.uttttu.',
    '..uuuu..',
  ],
  butterflyOpen: [
    'k.....k',
    '.k...k.',
    'pPp.pPp',
    'pPpppPp',
    'pyP.Pyp',
    '.p...p.',
    '..k.k..',
  ],
  butterflyHalf: [
    'k.....k',
    '.k...k.',
    '..pPp..',
    '..pyp..',
    '..pyp..',
    '...k...',
    '..k.k..',
  ],
  pencil: [
    '..rrr..',
    '..rrr..',
    '..mmm..',
    '..zzz..',
    '..zzz..',
    '..zzz..',
    '..zzz..',
    '..zzz..',
    '..zzz..',
    '..ZZZ..',
    '..qqq..',
    '..qqq..',
    '...n...',
  ],
  heart: [
    '.hh.hh.',
    'hHhhhhh',
    'hhhhhhh',
    '.hhhhh.',
    '..hhh..',
    '...h...',
  ],
  heartSmall: ['.h.h.', 'hhHhh', '.hhh.', '..h..'],
  star: ['..g..', '.gGg.', 'gGGGg', '.gGg.', '..g..'],
  spark: ['.g.', 'gGg', '.g.'],
  exclaim: ['.aa.', '.aa.', '.aa.', '.aa.', '....', '.aa.', '.aa.'],
  question: ['.sss.', 's...s', '....s', '...s.', '..s..', '.....', '..s..'],
  z: ['ssss', '..s.', '.s..', 's...', 'ssss'],
  dot: ['.dd.', 'dwwd', 'dwwd', '.dd.'],
  crumb: ['bb', 'bW'],
  puff: ['..kkk..', '.kccck.', 'kccvcck', '.kccck.', '..kkk..'],
  tear: ['.b.', 'bWb', 'bbb', '.b.'],
  mew1: ['.s.', 's..', 's..', '.s.'],
  mew2: ['..s', '.s.', 's..', '.s.', '..s'],
} as const

export type ItemSpriteName = keyof typeof ITEM_SPRITES

/** The paw uses the cat palette directly so the toe beans stay on-brand. */
const PAW_SPRITE = [
  '..ooooo..',
  '.offfffo.',
  'ofpffpffo',
  'offppppfo',
  'ocppppcco',
  '.occccco.',
  '..ooooo..',
] as const

export const PAW_SIZE = { width: 9, height: 7 } as const

export type SpritePose = {
  flipX?: boolean
  alpha?: number
}

export function spriteSize(rows: readonly string[]): { width: number; height: number } {
  let width = 0
  for (const row of rows) width = Math.max(width, row.length)
  return { width, height: rows.length }
}

/** Paints one ASCII pixel sprite at logical grid `(x, y)`; unknown chars are skipped. */
export function paintSprite(
  sink: PixelSink,
  rows: readonly string[],
  x: number,
  y: number,
  colors: Record<string, string>,
  pose: SpritePose = {},
): void {
  const alpha = pose.alpha ?? 1
  if (alpha <= 0) return
  const { width } = spriteSize(rows)
  const left = Math.round(x)
  const top = Math.round(y)
  for (let row = 0; row < rows.length; row += 1) {
    const line = rows[row] ?? ''
    for (let col = 0; col < line.length; col += 1) {
      const ch = line[col] ?? '.'
      if (ch === '.' || ch === ' ') continue
      const color = colors[ch]
      if (!color) continue
      const gx = pose.flipX ? left + (width - 1 - col) : left + col
      sink.set(gx, top + row, color, alpha)
    }
  }
}

export function paintPaw(sink: PixelSink, palette: CatPalette, x: number, y: number): void {
  const colors: Record<string, string> = {
    o: palette.outline,
    f: palette.fur,
    c: palette.cream,
    p: palette.ear,
  }
  paintSprite(sink, PAW_SPRITE, x, y, colors)
}

export type BubbleVariant = 'dots' | 'idea'

const BUBBLE_SHAPE = [
  '..ssssssss..',
  '.s~~~~~~~~s.',
  's~~~~~~~~~~s',
  's~~~~~~~~~~s',
  's~~~~~~~~~~s',
  's~~~~~~~~~~s',
  '.s~~~~~~~~s.',
  '..ssssssss..',
] as const

export const BUBBLE_SIZE = { width: 12, height: 8 } as const

function paintRing(
  sink: PixelSink,
  x: number,
  y: number,
  size: number,
  fill: string,
  stroke: string,
): void {
  for (let dy = 0; dy < size; dy += 1) {
    for (let dx = 0; dx < size; dx += 1) {
      const edge = dx === 0 || dy === 0 || dx === size - 1 || dy === size - 1
      sink.set(x + dx, y + dy, edge ? stroke : fill)
    }
  }
}

/**
 * Thought bubble (top-right of the head) with trailing mini bubbles. `dots`
 * pulses three thinking dots; `idea` shows a gold star for creative work.
 */
export function paintBubble(
  sink: PixelSink,
  palette: CatPalette,
  colors: Record<string, string>,
  x: number,
  y: number,
  variant: BubbleVariant,
  time: number,
): void {
  const bubbleColors: Record<string, string> = {
    s: palette.bubbleStroke,
    '~': palette.bubbleFill,
  }
  paintSprite(sink, BUBBLE_SHAPE, x, y, bubbleColors)
  paintRing(sink, x - 3, y + 8, 3, palette.bubbleFill, palette.bubbleStroke)
  paintRing(sink, x - 6, y + 12, 3, palette.bubbleFill, palette.bubbleStroke)

  if (variant === 'dots') {
    for (let i = 0; i < 3; i += 1) {
      const pulse = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(time * 5.5 - i * 0.9))
      const dx = x + 2 + i * 3
      const dy = y + 3
      sink.set(dx, dy, palette.bubbleStroke, pulse)
      sink.set(dx + 1, dy, palette.bubbleStroke, pulse)
      sink.set(dx, dy + 1, palette.bubbleStroke, pulse)
      sink.set(dx + 1, dy + 1, palette.bubbleStroke, pulse)
    }
    return
  }

  const pulse = 0.75 + 0.25 * Math.sin(time * 4.2)
  paintSprite(sink, ITEM_SPRITES.star, x + 3, y + 2, colors, { alpha: pulse })
  const twinkle = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time * 6 + 1.2))
  sink.set(x + 9, y + 2, palette.goldLight, twinkle)
  sink.set(x + 2, y + 5, palette.goldLight, twinkle)
}
