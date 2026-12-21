// src/features/chat/persona-role.ts, the short character role shown in Kalam on
// a turn header. Built-in personas reuse the cast-sheet roles from the landing
// copy; custom characters fall back to their own tagline.
import type { PersonaConfig } from '@shared/types'
import { copy } from '@/copy'

const ROLE_LABELS = copy.landing.teachers.roles as Record<string, string>

export function personaRoleLine(persona: PersonaConfig): string {
  const role = ROLE_LABELS[persona.id] ?? persona.tagline
  return role.trim()
}
