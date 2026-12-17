import { isBuddyId, isPixelPersonaId } from './buddies'
import type { PixelCharacterId } from './types'

/**
 * Custom personas can pick any original pixel character as their avatar by
 * storing `pixel:<characterId>` in `PersonaConfig.avatar`. The 8 study buddies
 * are offered as presets; remixed built-ins keep their persona sprite.
 */
export const PIXEL_AVATAR_PREFIX = 'pixel:'

const LEGACY_AVATAR_PREFIX = '/assets/personas/'

/** Old hand-drawn presets resolve to the closest current pixel character. */
const LEGACY_AVATAR_CHARACTERS: Record<string, PixelCharacterId> = {
  'sharma-ji-ka-beta.svg': 'sharma-ji-ka-beta',
  'kota-bhaiya.svg': 'kota-bhaiya',
  'dadi.svg': 'dadi',
  'jugaadu-senior.svg': 'jugaadu-senior',
  'filmy-bhai.svg': 'filmy-bhai',
  'custom-1.svg': 'pencil',
  'custom-2.svg': 'tara',
  'custom-3.svg': 'bulb',
  'custom-4.svg': 'book',
  'custom-5.svg': 'chai',
  'custom-6.svg': 'cloud',
}

export function pixelAvatarValue(id: PixelCharacterId): string {
  return `${PIXEL_AVATAR_PREFIX}${id}`
}

export function pixelCharacterIdFromAvatar(
  avatar: string | undefined,
): PixelCharacterId | null {
  if (!avatar?.startsWith(PIXEL_AVATAR_PREFIX)) return null
  const id = avatar.slice(PIXEL_AVATAR_PREFIX.length)
  if (isBuddyId(id) || isPixelPersonaId(id)) return id
  return null
}

export function legacyPersonaAvatarCharacter(
  avatar: string | undefined,
): PixelCharacterId | null {
  if (!avatar?.startsWith(LEGACY_AVATAR_PREFIX)) return null
  return LEGACY_AVATAR_CHARACTERS[avatar.slice(LEGACY_AVATAR_PREFIX.length)] ?? null
}

export function isLegacyPersonaAvatar(avatar: string | undefined): boolean {
  return Boolean(avatar?.startsWith(LEGACY_AVATAR_PREFIX))
}

/** Pixel sprite for a persona: built-in sprites win, then `pixel:` and legacy presets. */
export function personaPixelCharacter(persona: {
  id: string
  avatar?: string
}): PixelCharacterId | null {
  if (isPixelPersonaId(persona.id)) return persona.id
  return (
    pixelCharacterIdFromAvatar(persona.avatar) ??
    legacyPersonaAvatarCharacter(persona.avatar)
  )
}
