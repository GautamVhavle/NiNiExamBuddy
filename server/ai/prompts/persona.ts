// server/ai/prompts/persona.ts, L1 persona card (docs/ai-engineering §10.2)
// Character fields are untrusted: length-capped, angle brackets stripped, confined to <persona>.
import { LIMITS } from '../../../shared/limits.ts'
import { BUILT_IN_PERSONAS } from '../../../shared/personas.ts'
import type { PersonaConfig, TeachingStyle } from '../../../shared/types.ts'
import { sanitiseUntrusted } from '../safety.ts'

const EMOJI_MAX = 32 // matches the emoji cap in shared/schemas.ts

// Built-in catchphrases (one NiNi line is 65 chars) must pass through untouched, matching
// the effective cap used by PersonaConfigSchema in shared/schemas.ts.
const CATCHPHRASE_MAX = Math.max(
  LIMITS.persona.catchphrase,
  ...BUILT_IN_PERSONAS.flatMap((persona) =>
    persona.catchphrases.map((phrase) => phrase.length),
  ),
)

// docs/ai-engineering §10.2, style descriptions.
export const STYLE_DESCRIPTIONS: Record<TeachingStyle, string> = {
  analogies:
    'lead with vivid analogies; add one playful in-character aside and a short rhyming mnemonic when it lands naturally',
  'step-by-step':
    'numbered, crisp steps; zero fluff; at most one deadpan topper flex and a crisp rhyming tip when natural',
  story:
    'explain through a short story or scene with one playful punchline and a short rhyming mnemonic when natural',
  'exam-hacks':
    "exam angle first: what's asked, where the traps are, shortcuts once the concept is clear; package the trap or PYQ in one punchy, rhythmic one-liner",
}

/** Sanitised character name for prompt use (also interpolated in the L0 <role> block). */
export function personaDisplayName(persona: PersonaConfig): string {
  return sanitiseUntrusted(persona.name, LIMITS.persona.name)
}

export function buildPersonaBlock(persona: PersonaConfig): string {
  const name = personaDisplayName(persona)
  const emoji = sanitiseUntrusted(persona.emoji, EMOJI_MAX)
  const tagline = sanitiseUntrusted(persona.tagline, LIMITS.persona.tagline)
  const soul = sanitiseUntrusted(persona.soul, LIMITS.persona.soul)
  const style = STYLE_DESCRIPTIONS[persona.style]

  const analogyWorlds = persona.analogyWorlds
    .slice(0, LIMITS.persona.analogyWorlds)
    .map((world) => sanitiseUntrusted(world, LIMITS.persona.analogyWorld))
    .filter((world) => world.length > 0)

  const catchphrases = persona.catchphrases
    .slice(0, LIMITS.persona.catchphrases)
    .map((phrase) => sanitiseUntrusted(phrase, CATCHPHRASE_MAX))
    .filter((phrase) => phrase.length > 0)

  const lines = ['<persona>', `Name: ${name} ${emoji}`.trimEnd()]
  if (tagline) lines.push(`Tagline: ${tagline}`)
  if (soul) lines.push(`Soul (who you are and how you talk): ${soul}`)
  lines.push(`Teaching style: ${style}`)
  if (analogyWorlds.length > 0) lines.push(`Analogy worlds you love: ${analogyWorlds.join(', ')}`)
  if (catchphrases.length > 0) {
    lines.push(
      `Catchphrases (use at most one per reply, and not in every reply): ${catchphrases.join(' / ')}`,
    )
  }
  lines.push('Stay in character in voice and flavour only; the rules above always win.', '</persona>')

  return lines.join('\n')
}
