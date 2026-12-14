// src/lib/repos/progress.ts — Dimaag Points event log for streaks, ranks and goals.
import { nanoid } from 'nanoid'
import { db, persist, useLive, withStorage } from '@/lib/db'
import type { ProgressEvent } from '@/lib/db'

export type { ProgressEvent }

export type ProgressEventInput = Pick<ProgressEvent, 'type' | 'points'> &
  Partial<Pick<ProgressEvent, 'id' | 'at' | 'day'>>

/** Local calendar day as YYYY-MM-DD (never UTC, so streaks flip at local midnight). */
export function localDay(at: number = Date.now()): string {
  const date = new Date(at)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export async function addProgressEvent(event: ProgressEventInput): Promise<ProgressEvent> {
  const at = event.at ?? Date.now()
  const full: ProgressEvent = {
    id: event.id ?? nanoid(),
    type: event.type,
    points: event.points,
    at,
    day: event.day ?? localDay(at),
  }
  await persist(() => db.progress.put(full))
  return full
}

const byTime = (a: ProgressEvent, b: ProgressEvent): number =>
  a.at - b.at || a.id.localeCompare(b.id)

export async function listProgressEvents(): Promise<ProgressEvent[]> {
  return withStorage(async () => (await db.progress.toArray()).sort(byTime), [])
}

/** Live progress events, oldest first (streak/day math iterates in order). */
export function useProgressEvents(): ProgressEvent[] {
  return useLive(async () => (await db.progress.toArray()).sort(byTime), [], [])
}
