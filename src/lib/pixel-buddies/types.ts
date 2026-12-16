/** Original pixel characters for NiNiExamBuddy: study buddies + built-in personas. */

export const BUDDY_IDS = [
  'chai',
  'pencil',
  'book',
  'bulb',
  'tara',
  'cloud',
  'cactus',
  'rocket',
] as const

export type BuddyId = (typeof BUDDY_IDS)[number]

/** Built-in persona ids that have a bespoke pixel sprite (NiNi gets one later). */
export const PIXEL_PERSONA_IDS = [
  'sharma-ji-ka-beta',
  'kota-bhaiya',
  'dadi',
  'jugaadu-senior',
  'filmy-bhai',
] as const

export type PixelPersonaId = (typeof PIXEL_PERSONA_IDS)[number]

export type PixelCharacterId = BuddyId | PixelPersonaId

export const BUDDY_MOODS = [
  'idle',
  'curious',
  'thinking',
  'working',
  'celebrating',
  'sleeping',
  'sad',
] as const

export type BuddyMood = (typeof BUDDY_MOODS)[number]

export const BUDDY_REACTIONS = [
  'poke',
  'hop',
  'wobble',
  'nod',
  'shake',
  'dizzy',
  'celebrate',
  'blink',
] as const

export type BuddyReaction = (typeof BUDDY_REACTIONS)[number]

export type BuddyPalette = {
  main: string
  light: string
  dark: string
  accent: string
  /** Mask char `w` (defaults to PAPER); personas use it for skin. */
  skin?: string
  /** Mask char `W` (defaults to WHITE). */
  white?: string
  /** Mask char `i` and face ink (defaults to INK). */
  ink?: string
  /** Mask char `g` (defaults to accent); personas use it for glasses frames. */
  glasses?: string
}

/** A 16×16 sprite mask plus the anchor coordinates for its face. */
export type BuddyDef = {
  id: PixelCharacterId
  palette: BuddyPalette
  eyeLX: number
  eyeRX: number
  eyeY: number
  mouthX: number
  mouthY: number
  /**
   * Eyes drawn inside 3×3 glasses lens interiors (Sharma Ji Ka Beta, Dadi);
   * `eyeLX` is the centre column of the left lens and `eyeRX` the left column
   * of the right lens interior. Pupils slide within each lens to follow gaze.
   */
  compactEyes?: boolean
  mask: readonly string[]
}

export type BuddyEyes =
  | 'open'
  | 'blink'
  | 'happy'
  | 'wide'
  | 'focus'
  | 'dizzy'
  | 'sleep'
  | 'sad'
  | 'heart'

export type BuddyMouth = 'smile' | 'open' | 'o' | 'flat' | 'frown'

/** Gaze direction in grid pixels, each axis clamped to -1..1. */
export type BuddyLook = { x: number; y: number }

export type BuddyExpression = {
  eyes: BuddyEyes
  mouth: BuddyMouth
  look?: BuddyLook
}
