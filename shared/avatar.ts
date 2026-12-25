// shared/avatar.ts, allowed character avatar forms shared by API schemas and
// local backup import. Mirrors the client editor's avatar picker rules without
// importing any browser-only pixel-engine code.
import { LIMITS } from './limits.ts'

const PIXEL_AVATAR = /^pixel:[A-Za-z0-9_-]{1,48}$/
const LEGACY_PRESET_AVATAR = /^\/assets\/personas\/[A-Za-z0-9._-]+$/
const RASTER_DATA_URL = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/i

/** Base64 ceiling matching `LIMITS.persona.avatarBytes` (with prefix room). */
export const MAX_AVATAR_DATA_URL_CHARS = Math.ceil(LIMITS.persona.avatarBytes / 3) * 4 + 64

/** Decoded byte length of a base64 data URL, or raw UTF-8 length of a path. */
export function avatarByteLength(avatar: string): number {
  const match = /^data:[^;,]+;base64,([\s\S]*)$/.exec(avatar)
  if (match) {
    const base64 = (match[1] ?? '').replace(/\s/g, '')
    const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0
    return Math.max(0, Math.floor((base64.length * 3) / 4) - padding)
  }
  return new TextEncoder().encode(avatar).byteLength
}

/**
 * True for an omitted/empty avatar, a `pixel:<id>` sprite, a legacy
 * `/assets/personas/<file>` preset, or a bounded raster base64 data URL.
 * Rejects SVG data URLs, javascript: URLs, path traversal and oversized images.
 */
export function isAllowedAvatarValue(avatar: string | undefined): boolean {
  if (avatar === undefined || avatar.length === 0) return true
  if (avatar.length > MAX_AVATAR_DATA_URL_CHARS) return false
  if (avatar.startsWith('pixel:')) return PIXEL_AVATAR.test(avatar)
  if (avatar.startsWith('/assets/personas/')) return LEGACY_PRESET_AVATAR.test(avatar)
  if (avatar.startsWith('data:')) {
    return RASTER_DATA_URL.test(avatar) && avatarByteLength(avatar) <= LIMITS.persona.avatarBytes
  }
  return false
}
