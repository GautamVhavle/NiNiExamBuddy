import { isBuddyId, isPixelPersonaId } from './buddies'
import type { PixelCharacterId } from './types'

/**
 * Custom personas can pick any original pixel character as their avatar by
 * storing `pixel:<characterId>` in `PersonaConfig.avatar`. The 8 study buddies
 * are offered as presets; remixed built-ins keep their persona sprite.
 */
export const PIXEL_AVATAR_PREFIX = 'pixel:'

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

/** Pixel sprite for a persona: built-in pixel personas win, then `pixel:` avatars. */
export function personaPixelCharacter(persona: {
  id: string
  avatar?: string
}): PixelCharacterId | null {
  if (isPixelPersonaId(persona.id)) return persona.id
  return pixelCharacterIdFromAvatar(persona.avatar)
}
