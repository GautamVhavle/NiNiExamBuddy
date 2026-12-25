// src/features/personas/character-card.ts, "Nini character card" export /
// import + the persona draft rules shared by the character studio editor.
//
// Card shape (v1, JSON):
//   {
//     "kind": "nini-character",
//     "v": 1,
//     "persona": { ...every PersonaConfig field }
//   }
// On import, `id`, `builtIn` and timestamps from the card are ignored: the new
// persona always gets a fresh nanoid, `builtIn: false` and fresh timestamps so
// a card can never overwrite a built-in or an existing custom character.
import { nanoid } from 'nanoid'
import { LIMITS } from '@shared/limits'
import { PersonaConfigSchema } from '@shared/schemas'
import type { PersonaConfig, TeachingStyle } from '@shared/types'
import { DEFAULT_VOICE_ID, voiceIdForPersona } from '@shared/voices'
import type { VoiceId } from '@shared/voices'
import { copy } from '@/copy'
import { pixelAvatarValue, pixelCharacterIdFromAvatar } from '@/lib/pixel-buddies/avatar'
import { BUDDY_IDS } from '@/lib/pixel-buddies/types'

export const CHARACTER_CARD_KIND = 'nini-character'
export const CHARACTER_CARD_VERSION = 1

const CAST_ROLES = copy.landing.teachers.roles as Record<string, string>

const ACCENT_BANDS: Record<PersonaConfig['accent'], string> = {
  0: 'bg-hl-1',
  1: 'bg-hl-2',
  2: 'bg-hl-3',
}

/** Highlighter accent band class for a cast card; unknown accents fall back to hl-1. */
export function personaAccentBand(accent: PersonaConfig['accent']): string {
  return ACCENT_BANDS[accent] ?? ACCENT_BANDS[0]
}

/**
 * Cast-sheet role/vibe line: built-in cast roles from the landing copy, then
 * the teaching-style label for custom characters, then the tagline fallback.
 * Presentation only; chat turn headers keep their own `personaRoleLine`.
 */
export function personaCastRole(persona: PersonaConfig): string {
  const builtInRole = CAST_ROLES[persona.id]
  if (builtInRole && builtInRole.trim().length > 0) return builtInRole.trim()
  const styleLabel = copy.onboarding.styleOptions[persona.style]?.label
  if (styleLabel && styleLabel.trim().length > 0) return styleLabel.trim()
  return persona.tagline.trim()
}

export type CharacterCard = {
  kind: typeof CHARACTER_CARD_KIND
  v: typeof CHARACTER_CARD_VERSION
  persona: PersonaConfig
}

/** Typed, user-safe (Hinglish) error thrown by `importCharacter`. */
export class CharacterCardError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CharacterCardError'
  }
}

/** Editable part of a persona (everything the studio form owns). */
export type PersonaDraft = {
  name: string
  emoji: string
  avatar?: string
  tagline: string
  soul: string
  sarcasm: PersonaConfig['sarcasm']
  style: TeachingStyle
  analogyWorlds: string[]
  catchphrases: string[]
  greeting: string
  accent: PersonaConfig['accent']
  voiceId: VoiceId
}

export type PersonaDraftErrors = Partial<
  Record<
    | 'name'
    | 'emoji'
    | 'avatar'
    | 'tagline'
    | 'soul'
    | 'analogyWorlds'
    | 'catchphrases'
    | 'greeting'
    | 'general',
    string
  >
>

/** The 8 original pixel study buddies, selectable as custom persona avatars. */
export const PERSONA_AVATAR_PRESETS = BUDDY_IDS.map((id) => pixelAvatarValue(id))

export const PERSONA_EMOJI_CHOICES = [
  '🦉',
  '🤓',
  '🧑‍🏫',
  '👵',
  '😎',
  '🎬',
  '🧠',
  '🔥',
  '🌸',
  '👽',
  '🐣',
  '🧙',
] as const

const AVATAR_PRESET_PREFIX = '/assets/personas/'
const AVATAR_DATA_URL = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,/i
/** Base64 ceiling for the avatar byte cap + room for the data-URL prefix and the rest of the card. */
export const MAX_CARD_CHARS = Math.ceil(LIMITS.persona.avatarBytes / 3) * 4 + 16_384
const EMOJI_MAX = 32
const AVATAR_KB = Math.round(LIMITS.persona.avatarBytes / 1000)

const FIELD_LABELS: Record<string, string> = {
  name: copy.characters.card.fieldName,
  emoji: copy.characters.card.fieldEmoji,
  avatar: copy.characters.card.fieldAvatar,
  tagline: copy.characters.card.fieldTagline,
  soul: copy.characters.card.fieldSoul,
  sarcasm: copy.characters.card.fieldSarcasm,
  style: copy.characters.card.fieldStyle,
  analogyWorlds: copy.characters.card.fieldAnalogyWorlds,
  catchphrases: copy.characters.card.fieldCatchphrases,
  greeting: copy.characters.card.fieldGreeting,
  accent: copy.characters.card.fieldAccent,
  voiceId: copy.characters.card.fieldVoice,
  id: copy.characters.card.fieldId,
}

/** Decoded byte length of a base64 image data URL (or raw UTF-8 length of a path). */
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
 * Avatar rules: one of the original pixel buddies (`pixel:<buddyId>`), a legacy
 * `/assets/personas/*` preset (resolved to a pixel sprite), or an uploaded
 * base64 image data URL within `LIMITS.persona.avatarBytes`.
 */
export function validateAvatar(avatar: string | undefined): string | null {
  if (avatar === undefined || avatar.length === 0) return null
  if (avatar.startsWith('pixel:')) {
    return pixelCharacterIdFromAvatar(avatar) ? null : copy.characters.editor.avatarUnknownPixel
  }
  if (avatar.startsWith('data:')) {
    if (!AVATAR_DATA_URL.test(avatar)) return copy.characters.editor.avatarNotImage
    if (avatarByteLength(avatar) > LIMITS.persona.avatarBytes) {
      return copy.characters.editor.avatarTooBig.replace('{kb}', String(AVATAR_KB))
    }
    return null
  }
  if (!avatar.startsWith(AVATAR_PRESET_PREFIX)) {
    return copy.characters.editor.avatarNotImage
  }
  return null
}

export function createBlankPersonaDraft(): PersonaDraft {
  return {
    name: '',
    emoji: '🙂',
    tagline: '',
    soul: '',
    sarcasm: 3,
    style: 'analogies',
    analogyWorlds: [],
    catchphrases: [],
    greeting: '',
    accent: 0,
    voiceId: DEFAULT_VOICE_ID,
  }
}

/**
 * Editable draft for an existing persona (used by edit and Remix). Built-in
 * catchphrases can be a few characters longer than the custom cap (NiNi's is
 * 65 because built-ins are verbatim from the docs), so Remix trims those to
 * `LIMITS.persona.catchphrase` with an ellipsis to keep the draft saveable.
 */
export function personaToDraft(persona: PersonaConfig): PersonaDraft {
  const cap = LIMITS.persona.catchphrase
  const draft: PersonaDraft = {
    name: persona.name,
    emoji: persona.emoji,
    tagline: persona.tagline,
    soul: persona.soul,
    sarcasm: persona.sarcasm,
    style: persona.style,
    analogyWorlds: [...persona.analogyWorlds],
    catchphrases: persona.catchphrases.map((phrase) =>
      phrase.length > cap ? `${phrase.slice(0, cap - 1)}…` : phrase,
    ),
    greeting: persona.greeting,
    accent: persona.accent,
    voiceId: voiceIdForPersona(persona),
  }
  if (persona.avatar !== undefined) draft.avatar = persona.avatar
  return draft
}

/**
 * Builds (but does not save) a custom persona from a draft. `createdAt` keeps
 * the original value when editing; `id` is a fresh nanoid for new / Remix
 * characters.
 */
export function buildPersonaFromDraft(
  draft: PersonaDraft,
  init: { id: string; createdAt?: number },
): PersonaConfig {
  const now = Date.now()
  const persona: PersonaConfig = {
    id: init.id,
    name: draft.name.trim(),
    emoji: draft.emoji.trim(),
    tagline: draft.tagline.trim(),
    soul: draft.soul.trim(),
    sarcasm: draft.sarcasm,
    style: draft.style,
    analogyWorlds: draft.analogyWorlds.map((world) => world.trim()).filter((world) => world.length > 0),
    catchphrases: draft.catchphrases
      .map((phrase) => phrase.trim())
      .filter((phrase) => phrase.length > 0),
    greeting: draft.greeting.trim(),
    accent: draft.accent,
    voiceId: draft.voiceId,
    builtIn: false,
    createdAt: init.createdAt ?? now,
    updatedAt: now,
  }
  if (draft.avatar !== undefined && draft.avatar.length > 0) {
    persona.avatar = draft.avatar
  }
  return persona
}


/**
 * Builds a schema-valid PersonaConfig from a possibly half-filled draft so the
 * preview request is always accepted by ChatRequestSchema. The soul text is
 * passed through as typed (clamped to the cap) so server-side guardrails are
 * exercised for real.
 */
export function previewPersonaFromDraft(draft: PersonaDraft, id: string): PersonaConfig {
  const caps = LIMITS.persona
  const base = buildPersonaFromDraft(draft, { id })
  const persona: PersonaConfig = {
    id,
    name: clampPreviewText(base.name, caps.name) || copy.characters.preview.fallbackName,
    emoji: clampPreviewText(base.emoji, 32) || '🙂',
    tagline: clampPreviewText(base.tagline, caps.tagline),
    soul: clampPreviewText(base.soul, caps.soul),
    sarcasm: base.sarcasm,
    style: base.style,
    analogyWorlds: base.analogyWorlds
      .slice(0, caps.analogyWorlds)
      .map((world) => clampPreviewText(world, caps.analogyWorld))
      .filter((world) => world.length > 0),
    catchphrases: base.catchphrases
      .slice(0, caps.catchphrases)
      .map((phrase) => clampPreviewText(phrase, caps.catchphrase))
      .filter((phrase) => phrase.length > 0),
    greeting: clampPreviewText(base.greeting, caps.greeting),
    accent: base.accent,
    voiceId: base.voiceId ?? DEFAULT_VOICE_ID,
    builtIn: false,
  }
  if (base.avatar !== undefined && validateAvatar(base.avatar) === null) {
    persona.avatar = base.avatar
  }
  return persona
}

function clampPreviewText(value: string, max: number): string {
  return value.trim().slice(0, max)
}

/** Live inline validation for the studio editor (Hinglish messages per field). */
export function validatePersonaDraft(draft: PersonaDraft): PersonaDraftErrors {
  const errors: PersonaDraftErrors = {}
  const caps = LIMITS.persona

  const name = draft.name.trim()
  if (name.length === 0) {
    errors.name = copy.characters.editor.errors.nameRequired
  } else if (name.length > caps.name) {
    errors.name = copy.characters.editor.errors.nameTooLong.replace('{max}', String(caps.name))
  }

  const emoji = draft.emoji.trim()
  if (emoji.length === 0) {
    errors.emoji = copy.characters.editor.errors.emojiRequired
  } else if (emoji.length > EMOJI_MAX) {
    errors.emoji = copy.characters.editor.errors.emojiTooLong
  }

  const avatarError = validateAvatar(draft.avatar)
  if (avatarError) errors.avatar = avatarError

  if (draft.tagline.length > caps.tagline) {
    errors.tagline = copy.characters.editor.errors.taglineTooLong.replace(
      '{max}',
      String(caps.tagline),
    )
  }

  if (draft.soul.length > caps.soul) {
    errors.soul = copy.characters.editor.errors.soulTooLong.replace(
      '{max}',
      String(caps.soul),
    )
  }

  if (draft.analogyWorlds.length > caps.analogyWorlds) {
    errors.analogyWorlds = copy.characters.editor.errors.analogyTooMany.replace(
      '{max}',
      String(caps.analogyWorlds),
    )
  } else if (draft.analogyWorlds.some((world) => world.length > caps.analogyWorld)) {
    errors.analogyWorlds = copy.characters.editor.errors.analogyTooLong.replace(
      '{max}',
      String(caps.analogyWorld),
    )
  }

  if (draft.catchphrases.length > caps.catchphrases) {
    errors.catchphrases = copy.characters.editor.errors.catchphrasesTooMany.replace(
      '{max}',
      String(caps.catchphrases),
    )
  } else if (draft.catchphrases.some((phrase) => phrase.length > caps.catchphrase)) {
    errors.catchphrases = copy.characters.editor.errors.catchphraseTooLong.replace(
      '{max}',
      String(caps.catchphrase),
    )
  }

  if (draft.greeting.length > caps.greeting) {
    errors.greeting = copy.characters.editor.errors.greetingTooLong.replace(
      '{max}',
      String(caps.greeting),
    )
  }

  // Catch-all: the shared zod schema is the source of truth for anything above.
  if (Object.keys(errors).length === 0) {
    const candidate = buildPersonaFromDraft(draft, { id: 'draft' })
    const parsed = PersonaConfigSchema.safeParse(candidate)
    if (!parsed.success) {
      const field = String(parsed.error.issues[0]?.path[0] ?? '')
      errors.general =
        field.length > 0
          ? copy.characters.card.invalidField.replace(
              '{field}',
              FIELD_LABELS[field] ?? copy.characters.card.fieldGeneric,
            )
          : copy.characters.editor.errors.general
    }
  }

  return errors
}

function cardFieldLabel(field: string): string {
  return FIELD_LABELS[field] ?? copy.characters.card.fieldGeneric
}

/**
 * Serialises a persona as a versioned "character card" JSON string. The card
 * carries every `PersonaConfig` field; `id`, `builtIn` and timestamps are
 * informational only and are discarded by `importCharacter`.
 */
export function exportCharacter(p: PersonaConfig): string {
  const card: CharacterCard = {
    kind: CHARACTER_CARD_KIND,
    v: CHARACTER_CARD_VERSION,
    persona: {
      id: p.id,
      name: p.name,
      emoji: p.emoji,
      ...(p.avatar !== undefined ? { avatar: p.avatar } : {}),
      tagline: p.tagline,
      soul: p.soul,
      sarcasm: p.sarcasm,
      style: p.style,
      analogyWorlds: [...p.analogyWorlds],
      catchphrases: [...p.catchphrases],
      greeting: p.greeting,
      accent: p.accent,
      voiceId: p.voiceId ?? voiceIdForPersona(p),
      builtIn: p.builtIn,
      ...(p.createdAt !== undefined ? { createdAt: p.createdAt } : {}),
      ...(p.updatedAt !== undefined ? { updatedAt: p.updatedAt } : {}),
    },
  }
  return JSON.stringify(card, null, 2)
}

/**
 * Parses, validates (with `PersonaConfigSchema` + avatar limits) and clones a
 * character card as a brand-new custom persona: fresh nanoid, `builtIn: false`,
 * fresh timestamps. Throws `CharacterCardError` with a Hinglish message.
 */
export function importCharacter(json: string): PersonaConfig {
  const trimmed = json.trim()
  if (trimmed.length === 0) throw new CharacterCardError(copy.characters.card.empty)
  if (trimmed.length > MAX_CARD_CHARS) {
    throw new CharacterCardError(copy.characters.card.tooBig)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    throw new CharacterCardError(copy.characters.card.invalidJson)
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new CharacterCardError(copy.characters.card.invalidShape)
  }
  const record = parsed as Record<string, unknown>

  if (record.kind !== CHARACTER_CARD_KIND) {
    throw new CharacterCardError(copy.characters.card.wrongKind)
  }

  const version = record.v
  if (typeof version !== 'number' || !Number.isInteger(version)) {
    throw new CharacterCardError(copy.characters.card.badVersion)
  }
  if (version > CHARACTER_CARD_VERSION) {
    throw new CharacterCardError(copy.characters.card.newerVersion)
  }
  if (version !== CHARACTER_CARD_VERSION) {
    throw new CharacterCardError(copy.characters.card.badVersion)
  }

  const persona = record.persona
  if (!persona || typeof persona !== 'object' || Array.isArray(persona)) {
    throw new CharacterCardError(copy.characters.card.invalidShape)
  }
  const personaRecord = persona as Record<string, unknown>

  // Avatar rules before the schema so an oversized/invalid image gets a clear Hinglish error.
  if (typeof personaRecord.avatar === 'string') {
    const avatarError = validateAvatar(personaRecord.avatar)
    if (avatarError) throw new CharacterCardError(avatarError)
  }

  const now = Date.now()
  const candidate = {
    ...personaRecord,
    id: nanoid(),
    builtIn: false,
    createdAt: now,
    updatedAt: now,
  }
  const result = PersonaConfigSchema.safeParse(candidate)
  if (!result.success) {
    const issue = result.error.issues[0]
    const field = issue ? String(issue.path[0] ?? '') : ''
    const message =
      issue && issue.code === 'too_big'
        ? copy.characters.card.tooBigField.replace('{field}', cardFieldLabel(field))
        : copy.characters.card.invalidField.replace('{field}', cardFieldLabel(field))
    throw new CharacterCardError(message)
  }

  return result.data
}
