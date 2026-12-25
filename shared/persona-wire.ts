// shared/persona-wire.ts, trims local-only persona fields before sending a
// persona to the API. The server only needs style/voice/soul data; the base64
// avatar can be up to ~200 KB and is rendered only in the browser.
import type { PersonaConfig } from './types.ts'

export function toWirePersona(persona: PersonaConfig): PersonaConfig {
  if (persona.avatar === undefined) return persona
  const { avatar: _avatar, ...rest } = persona
  return rest
}
