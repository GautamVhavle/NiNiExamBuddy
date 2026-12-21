// usePersonas, built-in characters + custom characters from Dexie (Task 8.1).
// Built-ins always win on id collisions; unknown ids fall back to NiNi.
import { useCallback, useMemo } from 'react'
import type { PersonaConfig } from '@shared/types'
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '@shared/personas'
import { useCustomPersonasState } from '@/lib/repos/personas'
import { useSettings } from '@/stores/settings'

export type UsePersonasResult = {
  /** Built-ins in deck order, then custom characters oldest first. */
  all: PersonaConfig[]
  /** Matching built-in / custom character, or NiNi for unknown ids. */
  get: (id: string) => PersonaConfig
  /** False while the first custom-character read from IndexedDB is in flight. */
  loaded: boolean
}

const BUILT_IN_IDS = new Set(BUILT_IN_PERSONAS.map((persona) => persona.id))

const NINI =
  BUILT_IN_PERSONAS.find((persona) => persona.id === DEFAULT_PERSONA_ID) ??
  BUILT_IN_PERSONAS[0]

export function usePersonas(): UsePersonasResult {
  const custom = useCustomPersonasState()
  const loaded = custom !== undefined

  const all = useMemo(() => {
    // A custom row can never shadow a built-in character id.
    const extras = (custom ?? []).filter((persona) => !BUILT_IN_IDS.has(persona.id))
    return [...BUILT_IN_PERSONAS, ...extras]
  }, [custom])

  const get = useCallback(
    (id: string): PersonaConfig =>
      all.find((persona) => persona.id === id) ?? NINI,
    [all],
  )

  return useMemo(() => ({ all, get, loaded }), [all, get, loaded])
}

/**
 * Same rule as the cast sheet: an unknown default id stays pending while
 * custom characters load instead of flashing the mark onto NiNi.
 */
function effectiveDefaultId(
  all: readonly PersonaConfig[],
  loaded: boolean,
  defaultPersonaId: string,
): string {
  if (all.some((persona) => persona.id === defaultPersonaId)) return defaultPersonaId
  return loaded ? DEFAULT_PERSONA_ID : defaultPersonaId
}

/** The learner's default character id from settings, resolved against the live cast. */
export function useEffectiveDefaultPersonaId(): string {
  const defaultPersonaId = useSettings((state) => state.defaultPersonaId)
  const { all, loaded } = usePersonas()
  return effectiveDefaultId(all, loaded, defaultPersonaId)
}

/**
 * The active character from settings (the default persona) resolved against
 * built-ins + live custom characters, with NiNi as the fallback.
 */
export function useActivePersona(): PersonaConfig {
  const defaultPersonaId = useSettings((state) => state.defaultPersonaId)
  const { all, get, loaded } = usePersonas()
  return get(effectiveDefaultId(all, loaded, defaultPersonaId))
}
