// src/lib/repos/soul.ts — the learner's "soul" (single row keyed 'me').
import type { Soul } from '@shared/types'
import { db, persist, useLive, withStorage } from '@/lib/db'
import type { StoredSoul } from '@/lib/db'
import { SOUL_KEY } from '@/lib/db'

export type { Soul, StoredSoul }

const toSoul = (row: StoredSoul): Soul => {
  const soul: Soul = {
    name: row.name,
    addressAs: row.addressAs,
    stage: row.stage,
    strongSubjects: row.strongSubjects,
    scarySubjects: row.scarySubjects,
    interests: row.interests,
    learnStyle: row.learnStyle,
    hinglish: row.hinglish,
    roastLevel: row.roastLevel,
    updatedAt: row.updatedAt,
  }
  if (row.examGoal !== undefined) soul.examGoal = row.examGoal
  if (row.examDate !== undefined) soul.examDate = row.examDate
  return soul
}

export async function getSoul(): Promise<Soul | null> {
  return withStorage<Soul | null>(async () => {
    const row = await db.soul.get(SOUL_KEY)
    return row ? toSoul(row) : null
  }, null)
}

export async function saveSoul(soul: Soul): Promise<boolean> {
  return persist(() => db.soul.put({ ...soul, key: SOUL_KEY }))
}

/** Live soul; undefined while loading or before the intro. */
export function useSoul(): Soul | undefined {
  return useLive<Soul | undefined>(
    async () => {
      const row = await db.soul.get(SOUL_KEY)
      return row ? toSoul(row) : undefined
    },
    [],
    undefined,
  )
}
