import { BUILT_IN_PERSONAS } from '@shared/personas'
import type { PersonaConfig } from '@shared/types'

export function demoPersona(id: string): PersonaConfig {
  return BUILT_IN_PERSONAS.find((persona) => persona.id === id) ?? BUILT_IN_PERSONAS[0]
}
