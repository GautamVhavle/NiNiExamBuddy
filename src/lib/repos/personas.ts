// src/lib/repos/personas.ts — custom characters store (built-ins live in shared/personas).
import type { PersonaConfig } from '@shared/types'
import { db, persist, useLive, withStorage } from '@/lib/db'

export type { PersonaConfig }

const oldestFirst = (a: PersonaConfig, b: PersonaConfig): number =>
  (a.createdAt ?? 0) - (b.createdAt ?? 0)

export async function getPersona(id: string): Promise<PersonaConfig | null> {
  return withStorage<PersonaConfig | null>(async () => (await db.personas.get(id)) ?? null, null)
}

export async function listCustomPersonas(): Promise<PersonaConfig[]> {
  return withStorage(async () => {
    const personas = await db.personas.toArray()
    return personas.filter((persona) => !persona.builtIn).sort(oldestFirst)
  }, [])
}

/** Live custom personas for the character studio / pickers. */
export function useCustomPersonas(): PersonaConfig[] {
  return useLive(
    async () => {
      const personas = await db.personas.toArray()
      return personas.filter((persona) => !persona.builtIn).sort(oldestFirst)
    },
    [],
    [],
  )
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
