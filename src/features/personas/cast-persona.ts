import { DEFAULT_PERSONA_ID } from '@shared/personas'
import type { PersonaConfig } from '@shared/types'

/**
 * The non-NiNi character that should replace the default mascot art in empty
 * states, or null when nothing or NiNi is passed (NiNi keeps her mood-driven
 * `Mascot`).
 */
export function activeCastPersona(
  persona?: PersonaConfig | null,
): PersonaConfig | null {
  return persona && persona.id !== DEFAULT_PERSONA_ID ? persona : null
}
