// src/lib/repos/personas.ts, custom characters store (built-ins live in shared/personas).
import type { PersonaConfig } from '@shared/types'
import { db, isStorageSupported, persist, useLive, withStorage } from '@/lib/db'

export type { PersonaConfig }

const oldestFirst = (a: PersonaConfig, b: PersonaConfig): number =>
  (a.createdAt ?? 0) - (b.createdAt ?? 0)

const EMPTY_CUSTOM_PERSONAS: PersonaConfig[] = []

async function queryCustomPersonas(): Promise<PersonaConfig[]> {
  const personas = await db.personas.toArray()
  return personas.filter((persona) => !persona.builtIn).sort(oldestFirst)
}

export async function getPersona(id: string): Promise<PersonaConfig | null> {
  return withStorage<PersonaConfig | null>(async () => (await db.personas.get(id)) ?? null, null)
}

export async function listCustomPersonas(): Promise<PersonaConfig[]> {
  return withStorage(() => queryCustomPersonas(), [])
}

/**
 * Live custom personas with a loading signal: `undefined` while the first
 * IndexedDB read is in flight, `[]` when storage is unavailable (the shell's
 * StorageBanner owns that message, the gallery shows its empty hint).
 */
export function useCustomPersonasState(): PersonaConfig[] | undefined {
  const supported = isStorageSupported()
  const personas = useLive<PersonaConfig[] | undefined>(queryCustomPersonas, [], undefined)
  if (!supported) return EMPTY_CUSTOM_PERSONAS
  return personas
}

/** Live custom personas for the character studio / pickers. */
export function useCustomPersonas(): PersonaConfig[] {
  return useCustomPersonasState() ?? EMPTY_CUSTOM_PERSONAS
}

export async function savePersona(persona: PersonaConfig): Promise<PersonaConfig> {
  const now = Date.now()
  const next: PersonaConfig = {
    ...persona,
    createdAt: persona.createdAt ?? now,
    updatedAt: now,
  }
  await persist(() => db.personas.put(next))
  return next
}

export async function deletePersona(id: string): Promise<boolean> {
  return withStorage(async () => {
    const existing = await db.personas.get(id)
    if (!existing) return false
    await db.personas.delete(id)
    return true
  }, false)
}
