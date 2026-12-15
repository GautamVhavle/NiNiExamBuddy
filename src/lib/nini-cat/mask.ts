// src/lib/nini-cat/mask.ts, the 40×40 pixel NiNi cat face: static base mask
// (fur, outline, stripes, muzzle, ears, nose, blush, whiskers) painted through
// a theme palette, plus expression overlays (eyes, mouth, brows) and a tiny
// head pose (shear tilt, horizontal shift, ear twitch). Pure and DOM-free so
// the same rasterizer drives the canvas engine, icons and preview tooling.
import type { CatBrows, CatEyes, CatFace, CatMouth, CatPalette, CatPose } from './types'

export type PixelSink = {
  set(x: number, y: number, color: string, alpha?: number): void
}

export const CAT_GRID = 40

/** Face box origin inside the 40×40 grid (local face coordinates 0..25). */
export const CAT_ORIGIN_X = 7
export const CAT_ORIGIN_Y = 7
const CENTER_ROW = 20
const EAR_ROW = 16

/**
 * Static mask legend: `o` outline, `f` fur, `d` dark stripe, `c` cream muzzle,
 * `p` inner ear, `b` blush, `n` nose, `s` whisker. `.` is transparent.
 */
export const CAT_MASK: readonly string[] = [
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '..........offo............offo..........',
  '..........offfo..........offfo..........',
  '.........offffo..........offffo.........',
  '.........offpffo..oooo..offpffo.........',
  '.........offpffo.offffo.offpffo.........',
  '........offpppffoffffffoffpppffo........',
  '........offpppfffffddfffffpppffo........',
  '........offppppffffddffffppppffo........',
  '.......offfffffddffddffddfffffffo.......',
  '.......offfffffddffddffddfffffffo.......',
  '.......offffffffffffffffffffffffo.......',
  '.......offffffffffffffffffffffffo.......',
  '.......offffffffffffffffffffffffo.......',
  '.......offffffffffffffffffffffffo.......',
  '.......offffffffffffffffffffffffo.......',
  '...ssssoddffffffffffffffffffffddossss...',
  '.......oddffffffffccccffffffffddo.......',
  '.......oddffffffccccccccffffffddo.......',
  '.......offbbfffccccnnccccfffbbffo.......',
  '...sss.offffffccccnnnnccccffffffo.sss...',
  '.......offfffccccccccccccccfffffo.......',
  '.......offfffccccccccccccccfffffo.......',
  '........offffccccccccccccccffffo........',
  '.........offfffccccccccccfffffo.........',
  '..........ooffffffffffffffffoo..........',
  '............oooffffffffffooo............',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
]

const MASK_KEYS: Record<string, keyof CatPalette | undefined> = {
  o: 'outline',
  f: 'fur',
  d: 'furDark',
  c: 'cream',
  p: 'ear',
  b: 'blush',
  n: 'nose',
  s: 'whisker',
}

/** Normal eyes: `h` is the white shine block, `i` the amber lower iris. */
const EYE_COLORS: Record<string, keyof CatPalette | undefined> = {
  e: 'eye',
  w: 'white',
  h: 'white',
  i: 'iris',
}

/** Heart, star and dizzy eyes carry their own coloured pixels. */
const SPECIAL_EYE_COLORS: Record<string, keyof CatPalette | undefined> = {
  e: 'eye',
  w: 'white',
  h: 'heart',
  H: 'heartLight',
  g: 'gold',
  G: 'goldLight',
}

const MOUTH_COLORS: Record<string, keyof CatPalette | undefined> = {
  m: 'mouth',
  t: 'tongue',
  w: 'white',
}

/** 5×6 eye shapes drawn inside the eye boxes (left cols 4..8, right 17..21, rows 10..15). */
const EYE_SHAPES: Record<CatEyes, readonly string[]> = {
  open: ['.eee.', 'ehhee', 'ehhee', 'eeeee', 'eiiie', '.eee.'],
  blink: ['.....', '.....', '.....', 'eeeee', '.....', '.....'],
  happy: ['..e..', '.e.e.', 'e...e', '.....', '.....', '.....'],
  wide: ['.eee.', 'ehhhe', 'ehhhe', 'eeeee', 'eiiie', '.eee.'],
  half: ['.....', 'eeeee', 'ehhee', 'eeeee', 'eiiie', '.....'],
  shock: ['.eeee.', 'ehhhee', 'ehhhee', 'eeiiie', 'eeiiie', '.eeee.'],
  sad: ['.eee.', 'ehhee', 'ehhee', 'eeeee', 'eiiie', '.eee.'],
  heart: ['.h.h.', 'hHhhh', 'hhhhh', '.hhh.', '..h..'],
  star: ['..g..', '.gGg.', 'ggwgg', '.gGg.', '..g..'],
  dizzy: ['e...e', '.e.e.', '..e..', '.e.e.', 'e...e'],
}

type MouthPixel = readonly [x: number, y: number, ch: 'm' | 't' | 'w']

const MOUTH_SHAPES: Record<CatMouth, readonly MouthPixel[]> = {
  smile: [
    [12, 20, 'm'],
    [13, 20, 'm'],
    [9, 21, 'm'],
    [12, 21, 'm'],
    [13, 21, 'm'],
    [16, 21, 'm'],
    [10, 22, 'm'],
    [11, 22, 'm'],
    [14, 22, 'm'],
    [15, 22, 'm'],
  ],
  open: [
    [11, 20, 'm'],
    [12, 20, 'm'],
    [13, 20, 'm'],
    [14, 20, 'm'],
    [10, 21, 'm'],
    [15, 21, 'm'],
    [10, 22, 'm'],
    [11, 22, 't'],
    [12, 22, 't'],
    [13, 22, 't'],
    [14, 22, 't'],
    [15, 22, 'm'],
    [11, 23, 'm'],
    [12, 23, 'm'],
    [13, 23, 'm'],
    [14, 23, 'm'],
  ],
  o: [
    [12, 21, 'm'],
    [13, 21, 'm'],
    [12, 22, 'm'],
    [13, 22, 'm'],
  ],
  flat: [
    [11, 21, 'm'],
    [12, 21, 'm'],
    [13, 21, 'm'],
    [14, 21, 'm'],
  ],
  frown: [
    [12, 20, 'm'],
    [13, 20, 'm'],
    [9, 22, 'm'],
    [10, 21, 'm'],
    [11, 21, 'm'],
    [12, 21, 'm'],
    [13, 21, 'm'],
    [14, 21, 'm'],
    [15, 21, 'm'],
    [16, 22, 'm'],
  ],
  smirk: [
    [12, 20, 'm'],
    [13, 20, 'm'],
    [13, 21, 'm'],
    [14, 21, 'm'],
    [15, 21, 'm'],
    [16, 20, 'm'],
  ],
  yawn: [
    [11, 19, 'm'],
    [12, 19, 'm'],
    [13, 19, 'm'],
    [14, 19, 'm'],
    [10, 20, 'm'],
    [15, 20, 'm'],
    [9, 21, 'm'],
    [16, 21, 'm'],
    [9, 22, 'm'],
    [16, 22, 'm'],
    [10, 23, 'm'],
    [11, 23, 'm'],
    [12, 23, 'm'],
    [13, 23, 'm'],
    [14, 23, 'm'],
    [15, 23, 'm'],
    [10, 21, 't'],
    [11, 21, 't'],
    [12, 21, 't'],
    [13, 21, 't'],
    [14, 21, 't'],
    [15, 21, 't'],
    [11, 22, 't'],
    [12, 22, 't'],
    [13, 22, 't'],
    [14, 22, 't'],
  ],
  blep: [
    [12, 20, 'm'],
    [13, 20, 'm'],
    [10, 21, 'm'],
    [11, 21, 'm'],
    [12, 21, 'm'],
    [13, 21, 'm'],
    [14, 21, 'm'],
    [15, 21, 'm'],
    [12, 22, 't'],
    [13, 22, 't'],
    [12, 23, 't'],
    [13, 23, 't'],
    [11, 22, 'm'],
    [14, 22, 'm'],
  ],
  chomp: [
    [10, 20, 'm'],
    [11, 20, 'm'],
    [12, 20, 'm'],
    [13, 20, 'm'],
    [14, 20, 'm'],
    [15, 20, 'm'],
    [9, 21, 'm'],
    [16, 21, 'm'],
    [9, 22, 'm'],
    [10, 22, 'm'],
    [11, 22, 'm'],
    [12, 22, 'm'],
    [13, 22, 'm'],
    [14, 22, 'm'],
    [15, 22, 'm'],
    [16, 22, 'm'],
    [10, 23, 'm'],
    [11, 23, 'm'],
    [12, 23, 'm'],
    [13, 23, 'm'],
    [14, 23, 'm'],
    [15, 23, 'm'],
    [11, 21, 'w'],
    [14, 21, 'w'],
    [12, 22, 't'],
    [13, 22, 't'],
  ],
}

const BROW_SHAPES: Record<CatBrows, readonly (readonly [x: number, y: number])[]> = {
  none: [],
  raised: [
    [5, 8],
    [6, 8],
    [19, 8],
    [20, 8],
  ],
  focus: [
    [4, 8],
    [5, 8],
    [6, 9],
    [7, 9],
    [21, 8],
    [20, 8],
    [19, 9],
    [18, 9],
  ],
  sad: [
    [4, 9],
    [5, 9],
    [6, 8],
    [7, 8],
    [21, 9],
    [20, 9],
    [19, 8],
    [18, 8],
  ],
  smug: [
    [4, 9],
    [5, 9],
    [6, 9],
    [7, 9],
    [18, 8],
    [19, 8],
    [20, 8],
    [21, 8],
  ],
}

const clamp = (value: number, min: number, max: number): number =>
  value < min ? min : value > max ? max : value

function rowShift(pose: CatPose, y: number): number {
  const shear = Math.round((pose.shear * (CENTER_ROW - y)) / 14)
  const ear = y <= EAR_ROW ? pose.earTwitch : 0
  return pose.xShift + shear + ear
}

/** Rasterises the NiNi cat face for one frame into `sink` (40×40 logical grid). */
export function paintCatFace(
  sink: PixelSink,
  palette: CatPalette,
  face: CatFace,
  pose: CatPose,
): void {
  const shifts: number[] = []
  for (let y = 0; y < CAT_GRID; y += 1) shifts.push(rowShift(pose, y))

  for (let y = 0; y < CAT_GRID; y += 1) {
    const row = CAT_MASK[y] ?? ''
    const shift = shifts[y] ?? 0
    for (let x = 0; x < CAT_GRID; x += 1) {
      const key = MASK_KEYS[row[x] ?? '.']
      if (key) sink.set(x + shift, y, palette[key])
    }
  }

  const put = (lx: number, ly: number, color: string, alpha = 1): void => {
    const gy = CAT_ORIGIN_Y + ly
    if (gy < 0 || gy >= CAT_GRID) return
    const gx = CAT_ORIGIN_X + lx
    sink.set(gx + (shifts[gy] ?? 0), gy, color, alpha)
  }

  // brows sit behind the eyes
  for (const [bx, by] of BROW_SHAPES[face.brows]) {
    put(bx, by, palette.brow)
  }

  // eyes: 5×6 boxes (shock uses 6×6), shifted by integer gaze cells
  const lookX = clamp(Math.round(face.lookX), -2, 2)
  const lookY = clamp(Math.round(face.lookY), -1, 1)
  const eyeShiftX = face.eyes === 'blink' ? 0 : lookX
  const eyeShiftY = face.eyes === 'blink' ? 0 : lookY
  if (face.eyes === 'heart' || face.eyes === 'star' || face.eyes === 'dizzy') {
    const shape = EYE_SHAPES[face.eyes]
    for (const boxX of [4, 17]) {
      for (let dy = 0; dy < shape.length; dy += 1) {
        const row = shape[dy] ?? ''
        for (let dx = 0; dx < row.length; dx += 1) {
          const key = SPECIAL_EYE_COLORS[row[dx] ?? '.']
          if (key) put(boxX + dx + lookX, 11 + dy + lookY, palette[key])
        }
      }
    }
  } else if (face.eyes === 'shock') {
    const shape = EYE_SHAPES.shock
    for (const boxX of [3, 17]) {
      for (let dy = 0; dy < shape.length; dy += 1) {
        const row = shape[dy] ?? ''
        for (let dx = 0; dx < row.length; dx += 1) {
          const key = EYE_COLORS[row[dx] ?? '.']
          if (key) put(boxX + dx + eyeShiftX, 10 + dy + eyeShiftY, palette[key])
        }
      }
    }
  } else {
    const shape = EYE_SHAPES[face.eyes]
    const baseY = face.eyes === 'sad' ? 11 : 10
    for (const boxX of [4, 17]) {
      for (let dy = 0; dy < shape.length; dy += 1) {
        const row = shape[dy] ?? ''
        for (let dx = 0; dx < row.length; dx += 1) {
          const key = EYE_COLORS[row[dx] ?? '.']
          if (key) put(boxX + dx + eyeShiftX, baseY + dy + eyeShiftY, palette[key])
        }
      }
    }
  }

  // mouth
  for (const [mx, my, ch] of MOUTH_SHAPES[face.mouth]) {
    const key = MOUTH_COLORS[ch]
    if (key) put(mx, my, palette[key])
  }
}
