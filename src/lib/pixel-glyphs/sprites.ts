import type { PixelGlyphId } from './types'

/**
 * Two 12×12 pixel glyphs for the gamification loop. They stay small on
 * purpose so they read clearly at 16–24 px (sidebar chip) and scale up to
 * 40 px (streak card) with crisp nearest-neighbour pixels.
 */
export type GlyphPalette = Record<string, string>

export type GlyphSprite = {
  mask: readonly string[]
  active: GlyphPalette
  idle: GlyphPalette
}

const OUTLINE = '#3A2233'
const IDLE_OUTLINE = '#77708A'

/** `o` outline, `r` red-orange rim, `f` orange body, `y` yellow core, `w` hot core. */
const FLAME_MASK = [
  '....oo......',
  '...orro.....',
  '...orro.....',
  '..orffro....',
  '..orffyro...',
  '.orrfyyrro..',
  '.orrfyyyro..',
  '.orrfywyyo..',
  '.offfyyyyo..',
  '..offffyyo..',
  '...ooffoo...',
  '....oooo....',
] as const

/**
 * `o` outline, `p` pink brain, `P` fold shadow, `l` fold highlight. Two lobes
 * split by the top centre fissure, tapering into a little stem.
 */
const BRAIN_MASK = [
  '....oooo....',
  '..oooooooo..',
  '.opppoopppo.',
  'oppppooppppo',
  'oplPpoopPlpo',
  'oppPpooppPpo',
  'oplppoopplpo',
  '.opppoopppo.',
  '..oppppppo..',
  '....oppo....',
  '.....oo.....',
  '............',
] as const

export const GLYPHS: Record<PixelGlyphId, GlyphSprite> = {
  flame: {
    mask: FLAME_MASK,
    active: {
      o: OUTLINE,
      r: '#F25A32',
      f: '#FF9C48',
      y: '#FFD447',
      w: '#FFF3B0',
    },
    idle: {
      o: IDLE_OUTLINE,
      r: '#A59EB8',
      f: '#BBB4CD',
      y: '#D8D2E4',
      w: '#F0ECF6',
    },
  },
  brain: {
    mask: BRAIN_MASK,
    active: {
      o: OUTLINE,
      p: '#F27CA8',
      P: '#C24F7F',
      l: '#FFD0E2',
    },
    idle: {
      o: IDLE_OUTLINE,
      p: '#BDB7CD',
      P: '#9A93AE',
      l: '#E6E1EF',
    },
  },
}

export const GLYPH_GRID = 12
