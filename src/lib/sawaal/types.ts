/** Sawaal: the faceless, not-yet-designed pixel character on the create card. */

export const SAWAAL_MOODS = [
  'idle',
  'curious',
  'thinking',
  'celebrating',
  'shocked',
  'sleepy',
  'sad',
] as const

export type SawaalMood = (typeof SAWAAL_MOODS)[number]

export const SAWAAL_REACTIONS = [
  'poke',
  'hop',
  'wobble',
  'nod',
  'shake',
  'dizzy',
  'celebrate',
  'blink',
] as const

export type SawaalReaction = (typeof SAWAAL_REACTIONS)[number]

export type SawaalEyes =
  | 'open'
  | 'wide'
  | 'blink'
  | 'happy'
  | 'sad'
  | 'dizzy'
  | 'heart'

/** Resolved expression for one frame. */
export type SawaalFace = {
  eyes: SawaalEyes
  /** Integer grid-cell gaze offset (-2..2, -1..1). */
  lookX: number
  lookY: number
}

/** Pixel-grid sheet pose: row shear tilts the paper, dotLift bounces the `?` dot. */
export type SawaalPose = {
  shear: number
  xShift: number
  questionShear: number
  dotLift: number
}

/** Theme-resolved palette: one light and one dark set for all six app themes. */
export type SawaalPalette = {
  outline: string
  paper: string
  paperShine: string
  rule: string
  foldPink: string
  foldPinkLight: string
  foldYellowLight: string
  foldYellow: string
  eye: string
  iris: string
  white: string
  question: string
  questionDot: string
  blush: string
  heart: string
  heartLight: string
  tear: string
  zzz: string
}

export type SawaalOptions = {
  canvas: HTMLCanvasElement
  mood?: SawaalMood
  track?: boolean
  reduced?: boolean
}

export type SawaalController = {
  setMood(mood: SawaalMood): void
  setTrack(track: boolean): void
  setReduced(reduced: boolean): void
  react(kind: SawaalReaction): void
  /** Returns the reaction that actually played (`dizzy` after five quick taps). */
  poke(): SawaalReaction
  destroy(): void
}
