import { PIXEL_PERSONAS } from './personas'
import type { BuddyDef, BuddyId, PixelCharacterId, PixelPersonaId } from './types'

/**
 * Eight original study-buddy pixel characters drawn on a 16×16 grid.
 *
 * Mask legend: `#` main, `o` light, `s` dark, `a` accent, `w` paper, `i` ink,
 * `.` transparent. Faces are painted on top at the coordinates below, so the
 * artwork stays face-free and every mood can swap expressions.
 */
export const BUDDIES: Record<BuddyId, BuddyDef> = {
  chai: {
    id: 'chai',
    palette: { main: '#F5964B', light: '#FFB978', dark: '#C96A25', accent: '#FFD447' },
    eyeLX: 4,
    eyeRX: 9,
    eyeY: 7,
    mouthX: 7,
    mouthY: 10,
    mask: [
      '................',
      '.....oo...oo....',
      '......oo...oo...',
      '.....oo...oo....',
      '..###########...',
      '..###########...',
      '...o#######s....',
      '...o#######s##..',
      '...o#######s#s#.',
      '...o#######s#s#.',
      '...o#######s##..',
      '...o#######s....',
      '...#########....',
      '...aaaaaaaaa....',
      '....aaaaaaa.....',
      '................',
    ],
  },
  pencil: {
    id: 'pencil',
    palette: { main: '#FFC93C', light: '#FFE38A', dark: '#D99A1F', accent: '#F27C8A' },
    eyeLX: 4,
    eyeRX: 9,
    eyeY: 6,
    mouthX: 7,
    mouthY: 9,
    mask: [
      '................',
      '.....aaaaa......',
      '....aaaaaaa.....',
      '....ooooooo.....',
      '...o#######s....',
      '...o#######s....',
      '...#########....',
      '...#########....',
      '...#########....',
      '...#########....',
      '...#########....',
      '...########s....',
      '....ooooooo.....',
      '.....ooooo......',
      '......iii.......',
      '................',
    ],
  },
  book: {
    id: 'book',
    palette: { main: '#3B5BDB', light: '#6C8CFF', dark: '#2743A6', accent: '#FFD447' },
    eyeLX: 5,
    eyeRX: 9,
    eyeY: 6,
    mouthX: 8,
    mouthY: 9,
    mask: [
      '................',
      '................',
      '.........aa.....',
      '.........aa.....',
      '....##########..',
      '...ss########w..',
      '...ss########w..',
      '...ss########w..',
      '...ss########w..',
      '...ss########w..',
      '...ss########w..',
      '...ss########w..',
      '...ss########w..',
      '....sssssssss...',
      '................',
      '................',
    ],
  },
  bulb: {
    id: 'bulb',
    palette: { main: '#FFD23F', light: '#FFF2A8', dark: '#C9960C', accent: '#FF8A3D' },
    eyeLX: 4,
    eyeRX: 9,
    eyeY: 4,
    mouthX: 7,
    mouthY: 7,
    mask: [
      '.......a........',
      '..a..#####...a..',
      '....#######.....',
      '.a.###########a.',
      '...oo#########..',
      '..oo##########..',
      '..o###########..',
      '..############..',
      '..############..',
      '...#########....',
      '.....#####......',
      '.....sssss......',
      '.....sssss......',
      '......sss.......',
      '................',
      '................',
    ],
  },
  tara: {
    id: 'tara',
    palette: { main: '#F05C9A', light: '#FF8FC0', dark: '#C23A75', accent: '#FFD447' },
    eyeLX: 4,
    eyeRX: 10,
    eyeY: 5,
    mouthX: 7,
    mouthY: 8,
    mask: [
      '.......##.......',
      '.......##.......',
      '......####......',
      '......####......',
      '.....######.....',
      '################',
      '.o##############',
      '..o#############',
      '..#############.',
      '..############s.',
      '..####....####..',
      '.####......####.',
      '.###........###.',
      '###..........###',
      '##............##',
      '................',
    ],
  },
  cloud: {
    id: 'cloud',
    palette: { main: '#6FAEFF', light: '#B9D9FF', dark: '#3F7FE0', accent: '#FFD447' },
    eyeLX: 5,
    eyeRX: 9,
    eyeY: 6,
    mouthX: 7,
    mouthY: 9,
    mask: [
      '................',
      '................',
      '......##...##...',
      '....#####.####..',
      '...oo########...',
      '..oo##########..',
      '.o#############.',
      '.##############.',
      '################',
      '################',
      '.##############.',
      '..############..',
      '...#######sss...',
      '................',
      '................',
      '................',
    ],
  },
  cactus: {
    id: 'cactus',
    palette: { main: '#3BAA7A', light: '#7AD6A8', dark: '#1F7A55', accent: '#D97742' },
    eyeLX: 5,
    eyeRX: 9,
    eyeY: 6,
    mouthX: 7,
    mouthY: 9,
    mask: [
      '.......ww.......',
      '......waaw......',
      '.......ww.......',
      '....o######s....',
      '....o######s....',
      '.##.o######s....',
      '.##.o######s.##.',
      '.##.o######s.##.',
      '.###########....',
      '....o######s###.',
      '....o######s....',
      '....########....',
      '...aaaaaaaaaa...',
      '....aaaaaaaa....',
      '.....aaaaaa.....',
      '................',
    ],
  },
  rocket: {
    id: 'rocket',
    palette: { main: '#F25F4C', light: '#FF8D7A', dark: '#C43D2E', accent: '#FFD447' },
    eyeLX: 5,
    eyeRX: 9,
    eyeY: 5,
    mouthX: 7,
    mouthY: 8,
    mask: [
      '.......aa.......',
      '......aaaa......',
      '.....aaaaaa.....',
      '....########....',
      '....o#######....',
      '....o#######....',
      '....########....',
      '....########....',
      '....########....',
      '..ss########ss..',
      '..ss########ss..',
      '.sss########sss.',
      '......aaaa......',
      '.......aa.......',
      '................',
      '................',
    ],
  },
}

const FALLBACK: BuddyDef = BUDDIES.chai

export function isBuddyId(id: string | null | undefined): id is BuddyId {
  return Boolean(id && Object.hasOwn(BUDDIES, id))
}

export function isPixelPersonaId(id: string | null | undefined): id is PixelPersonaId {
  return Boolean(id && Object.hasOwn(PIXEL_PERSONAS, id))
}

/** Lookup across the 8 study buddies + the 5 built-in pixel personas. */
export function getPixelDef(id: string | null | undefined): BuddyDef {
  if (isBuddyId(id)) return BUDDIES[id]
  if (isPixelPersonaId(id)) return PIXEL_PERSONAS[id]
  return FALLBACK
}

/** Safe lookup for props that can be persisted or come from user data. */
export function getBuddyDef(id: string | null | undefined): BuddyDef {
  return getPixelDef(id)
}

export type { PixelCharacterId }
