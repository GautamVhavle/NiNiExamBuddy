/** Original interactive pixel cat face for NiNi (the app's hero character). */

export const CAT_MOODS = [
  'idle',
  'curious',
  'thinking',
  'creating',
  'celebrating',
  'smug',
  'shocked',
  'sleepy',
  'sad',
  'peek',
] as const

export type CatMood = (typeof CAT_MOODS)[number]

export const CAT_TRICKS = [
  'hearts',
  'fish',
  'yarn',
  'butterfly',
  'blep',
  'yawn',
  'sneeze',
  'laser',
  'paw',
  'star',
] as const

export type CatTrick = (typeof CAT_TRICKS)[number]

export type CatEyes =
  | 'open'
  | 'blink'
  | 'happy'
  | 'wide'
  | 'shock'
  | 'half'
  | 'heart'
  | 'star'
  | 'dizzy'
  | 'sad'

export type CatMouth =
  | 'smile'
  | 'open'
  | 'o'
  | 'flat'
  | 'frown'
  | 'smirk'
  | 'yawn'
  | 'blep'
  | 'chomp'

export type CatBrows = 'none' | 'raised' | 'focus' | 'sad' | 'smug'

/** Resolved expression for one frame. */
export type CatFace = {
  eyes: CatEyes
  mouth: CatMouth
  brows: CatBrows
  /** Integer grid-cell gaze offset (-2..2, -1..1). */
  lookX: number
  lookY: number
}

/** Pixel-grid head pose: shear tilts rows around the face centre, xShift moves the whole head. */
export type CatPose = {
  shear: number
  xShift: number
  earTwitch: number
}

/** Theme-resolved palette: one light and one dark set, applied for every app theme. */
export type CatPalette = {
  outline: string
  fur: string
  furLight: string
  furDark: string
  brow: string
  cream: string
  ear: string
  blush: string
  nose: string
  whisker: string
  eye: string
  iris: string
  white: string
  mouth: string
  tongue: string
  gold: string
  goldLight: string
  heart: string
  heartLight: string
  alert: string
  tear: string
  bubbleFill: string
  bubbleStroke: string
}

export type NiniCatOptions = {
  canvas: HTMLCanvasElement
  mood?: CatMood
  track?: boolean
  reduced?: boolean
}

export type NiniCatController = {
  setMood(mood: CatMood): void
  setTrack(track: boolean): void
  setReduced(reduced: boolean): void
  /** Plays a specific trick, or the next one from the shuffled deck when omitted. */
  trick(kind?: CatTrick): CatTrick | null
  /**
   * Pointer activation: pokes an active trick item when the click lands on it,
   * otherwise plays the next trick. Returns the trick that started, if any.
   */
  interact(clientX?: number, clientY?: number): CatTrick | null
  destroy(): void
}
