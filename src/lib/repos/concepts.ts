// src/lib/repos/concepts.ts — concept mastery tracking (docs/ai-engineering.md §8).
import { LIMITS } from '@shared/limits'
import { db, useLive, withStorage } from '@/lib/db'
import type { ConceptRecord } from '@/lib/db'

export type { ConceptRecord }

/** Normalised id: trimmed, lower-cased, single-spaced (case-insensitive match). */
export function normalizeConceptName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase()
}

/** score ≤ 0 shaky · 1–2 learning · ≥ 3 solid. */
export function conceptStatus(score: number): ConceptRecord['status'] {
  if (score <= 0) return 'shaky'
  if (score <= 2) return 'learning'
  return 'solid'
}

/**
 * Adds `delta` to a concept's score, creating it at score 0 first when new.
 * Matches existing concepts case-insensitively on the normalised name.
 */
export async function upsertConcept(
  name: string,
  subject?: string,
  delta = 0,
  lastThreadId?: string,
): Promise<ConceptRecord | null> {
  const displayName = name.trim().replace(/\s+/g, ' ').slice(0, LIMITS.memory.text)
  const id = normalizeConceptName(displayName)
  if (!id) return null

  return withStorage<ConceptRecord | null>(async () => {
    // The read + delta + put share one rw transaction so parallel stamp/quiz
    // events can't overwrite each other's score change (IDB serialises them).
    return db.transaction('rw', db.concepts, async (): Promise<ConceptRecord> => {
      const existing = await db.concepts.get(id)
      const score = (existing?.score ?? 0) + delta
      const record: ConceptRecord = {
        id,
        name: existing?.name ?? displayName,
        score,
        status: conceptStatus(score),
        updatedAt: Date.now(),
      }
      const nextSubject = subject?.trim() || existing?.subject
      if (nextSubject) record.subject = nextSubject
      const nextThreadId = lastThreadId ?? existing?.lastThreadId
      if (nextThreadId) record.lastThreadId = nextThreadId
      await db.concepts.put(record)
      return record
    })
  }, null)
}

export async function listConcepts(): Promise<ConceptRecord[]> {
  return withStorage(
    async () => (await db.concepts.toArray()).sort((a, b) => b.updatedAt - a.updatedAt),
    [],
  )
}

/** Live concepts, newest updated first. */
export function useConcepts(): ConceptRecord[] {
  return useLive(
    async () => (await db.concepts.toArray()).sort((a, b) => b.updatedAt - a.updatedAt),
    [],
    [],
  )
}
