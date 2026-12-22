// src/lib/sawaal/mask.ts, Sawaal's 48×48 pixel canvas (a 40×40 paper-sheet
// ghost at (4, 6)): blank notebook-page body with a folded highlighter corner,
// ruled lines and a torn wavy hem, plus overlay eyes, blush and a bold `?`
// face whose dot can bounce. Pure and DOM-free so tooling and previews reuse it.
import type { SawaalEyes, SawaalFace, SawaalPalette, SawaalPose } from './types'

export type PixelSink = {
  set(x: number, y: number, color: string, alpha?: number): void
}

export const SAWAAL_CANVAS = 48
export const SAWAAL_ART_SIZE = 40
export const SAWAAL_ART_X = 4
export const SAWAAL_ART_Y = 6
export const SAWAAL_CENTER_X = 23
export const SAWAAL_ANCHOR_Y = 43
export const SAWAAL_SHADOW_Y = 44

/** Face grid anchors inside the 40×40 art (then offset by ART_X/ART_Y). */
const CENTER_ROW = 20
const SHEAR_SPAN = 14
const EYE_Y = 13
const EYE_LEFT_X = 9
const EYE_RIGHT_X = 26
const QUESTION_X = 15
const QUESTION_Y = 15
const QUESTION_DOT_Y = 26
const QUESTION_CENTER_Y = 21
const QUESTION_SHEAR_SPAN = 7

/**
 * Base mask legend: `o` outline, `W` paper, `w` shine, `r` ruled line,
 * `p` fold pink, `P` fold pink highlight, `y` fold yellow light,
 * `a` fold yellow. `.` is transparent. Faces are stamped on top.
 */
export const SAWAAL_MASK: readonly string[] = [
  '........................................',
  '........................................',
  '........................................',
  '...............ooooooooooooo............',
  '............oooWWWWWWWWoppppo...........',
  '..........ooWWWWWWWWWWWWoPPPPo..........',
  '.........oWWWWWWWWWWWWWWWoyyyyo.........',
  '........oWWWWWWWWWWWWWWWWWoyyyyo........',
  '.......oWWWwwwwWWWWWWWWWWWWoaaaao.......',
  '......oWWwwwWWWWWWWWWWWWWWWWoaaaao......',
  '......oWWWWWWWWWWWWWWWWWWWWWWoaaao......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWoaao......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWoao......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWWo.......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWWWo......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWWWo......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWWWo......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWWWo......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWWWo......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWWWo......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWWWo......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWWWo......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWWWo......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWWWo......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWWWo......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWWWo......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWWWo......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWWWo......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWWWo......',
  '.....oWWWWrrrrrrrrrrrrrrrrrrrrWWWo......',
  '.....oWWWWWWWWWWWWWWWWWWWWWWWWWWWo......',
  '.....oWWWWrrrrrrrrrrrrrrrrrrrrWWWo......',
  '......oWWWWWWWWWWWWWWWWWWWWWWWWWWo......',
  '.......oWWWWWWWoWWWWWWWWoWWWWWWWo.......',
  '........oWWWWWo.oWWWWWWo.oWWWWWo........',
  '.........ooooo...oooooo...ooooo.........',
  '........................................',
  '........................................',
  '........................................',
  '........................................',
]

const MASK_KEYS: Record<string, keyof SawaalPalette | undefined> = {
  o: 'outline',
  W: 'paper',
  w: 'paperShine',
  r: 'rule',
  p: 'foldPink',
  P: 'foldPinkLight',
  y: 'foldYellowLight',
  a: 'foldYellow',
}

/** The `?` hook (10×10) above the bouncing dot. */
const QUESTION_HOOK: readonly string[] = [
  '..######..',
  '.########.',
  '###....###',
  '##......##',
  '........##',
  '.......###',
  '......###.',
  '.....###..',
  '....###...',
  '....##....',
]

/** The `?` dot (10×3) with a highlighter glint on its top-left corner. */
const QUESTION_DOT: readonly string[] = [
  '....###...',
  '...#####..',
  '...#####..',
]

const DOT_GLINT = new Set(['5,0', '6,0', '5,1'])

/** Eyes drawn in 5×6 boxes (wide uses 6×6, heart/dizzy 5×5). */
const EYE_SHAPES: Record<SawaalEyes, readonly string[]> = {
  open: ['.eee.', 'ehhee', 'ehhee', 'eeeee', 'eiiie', '.eee.'],
  wide: ['.eeee.', 'ehhhee', 'ehhhee', 'eeiiie', 'eeiiie', '.eeee.'],
  blink: ['.....', '.....', '.....', 'eeeee', '.....', '.....'],
  happy: ['..e..', '.e.e.', 'e...e', '.....', '.....', '.....'],
  sad: ['.....', '.eee.', 'ehhee', 'eeeee', 'eiiie', '.eee.'],
  dizzy: ['e...e', '.e.e.', '..e..', '.e.e.', 'e...e'],
  heart: ['.r.r.', 'rRrrr', 'rrrrr', '.rrr.', '..r..'],
}

const EYE_COLORS: Record<string, keyof SawaalPalette | undefined> = {
  e: 'eye',
  h: 'white',
  i: 'iris',
  r: 'heart',
  R: 'heartLight',
}

const BLUSH_PIXELS: readonly (readonly [number, number])[] = [
  [10, 19],
  [11, 19],
  [28, 19],
  [29, 19],
]

const clamp = (value: number, min: number, max: number): number =>
  value < min ? min : value > max ? max : value

function bodyShift(pose: SawaalPose, y: number): number {
  return Math.round(pose.xShift + (pose.shear * (CENTER_ROW - y)) / SHEAR_SPAN)
}

function questionShift(pose: SawaalPose, y: number): number {
  return Math.round((pose.questionShear * (QUESTION_CENTER_Y - y)) / QUESTION_SHEAR_SPAN)
}

/** Rasterises Sawaal for one frame into `sink` in the 48×48 canvas grid. */
export function paintSawaal(
  sink: PixelSink,
  palette: SawaalPalette,
  face: SawaalFace,
  pose: SawaalPose,
): void {
  const put = (x: number, y: number, color: string, alpha = 1): void => {
    sink.set(SAWAAL_ART_X + x, SAWAAL_ART_Y + y, color, alpha)
  }

  for (let y = 0; y < SAWAAL_ART_SIZE; y += 1) {
    const row = SAWAAL_MASK[y] ?? ''
    const shift = bodyShift(pose, y)
    for (let x = 0; x < SAWAAL_ART_SIZE; x += 1) {
      const key = MASK_KEYS[row[x] ?? '.']
      if (key) put(x + shift, y, palette[key])
    }
  }

  for (const [bx, by] of BLUSH_PIXELS) {
    put(bx + bodyShift(pose, by), by, palette.blush)
  }

  const shape = EYE_SHAPES[face.eyes]
  const wide = face.eyes === 'wide'
  const special = face.eyes === 'dizzy' || face.eyes === 'heart'
  const eyeTop = special ? EYE_Y + 1 : EYE_Y
  const lookX = face.eyes === 'blink' ? 0 : clamp(Math.round(face.lookX), -2, 2)
  const lookY = face.eyes === 'blink' ? 0 : clamp(Math.round(face.lookY), -1, 1)
  for (const boxX of [EYE_LEFT_X, EYE_RIGHT_X]) {
    const startX = (wide ? boxX - 1 : boxX) + lookX
    const startY = eyeTop + lookY
    for (let dy = 0; dy < shape.length; dy += 1) {
      const row = shape[dy] ?? ''
      const y = startY + dy
      const shift = bodyShift(pose, y)
      for (let dx = 0; dx < row.length; dx += 1) {
        const key = EYE_COLORS[row[dx] ?? '.']
        if (key) put(startX + dx + shift, y, palette[key])
      }
    }
  }

  for (let dy = 0; dy < QUESTION_HOOK.length; dy += 1) {
    const row = QUESTION_HOOK[dy] ?? ''
    const y = QUESTION_Y + dy
    const shift = bodyShift(pose, y) + questionShift(pose, y)
    for (let dx = 0; dx < row.length; dx += 1) {
      if (row[dx] === '#') put(QUESTION_X + dx + shift, y, palette.question)
    }
  }

  const dotLift = clamp(Math.round(pose.dotLift), -1, 1)
  for (let dy = 0; dy < QUESTION_DOT.length; dy += 1) {
    const row = QUESTION_DOT[dy] ?? ''
    const y = QUESTION_DOT_Y + dy
    const shift = bodyShift(pose, y) + questionShift(pose, y)
    for (let dx = 0; dx < row.length; dx += 1) {
      if (row[dx] !== '#') continue
      const color = DOT_GLINT.has(`${dx},${dy}`) ? palette.questionDot : palette.question
      put(QUESTION_X + dx + shift, y - dotLift, color)
    }
  }
}
