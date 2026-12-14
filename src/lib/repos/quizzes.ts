// src/lib/repos/quizzes.ts — saved quiz attempts for the report card and history.
import { nanoid } from 'nanoid'
import { db, persist, useLive, withStorage } from '@/lib/db'
import type { QuizRecord } from '@/lib/db'

export type { QuizRecord }

export type QuizRecordInput = Omit<QuizRecord, 'id' | 'createdAt'> &
  Partial<Pick<QuizRecord, 'id' | 'createdAt'>>

export async function saveQuizRecord(record: QuizRecordInput): Promise<QuizRecord> {
  const full: QuizRecord = {
    ...record,
    id: record.id ?? nanoid(),
    createdAt: record.createdAt ?? Date.now(),
  }
  await persist(() => db.quizzes.put(full))
  return full
}

const newestFirst = (a: QuizRecord, b: QuizRecord): number =>
  b.createdAt - a.createdAt || a.id.localeCompare(b.id)

export async function listQuizRecords(): Promise<QuizRecord[]> {
  return withStorage(async () => (await db.quizzes.toArray()).sort(newestFirst), [])
}

/** Live quiz history, newest first. */
export function useQuizRecords(): QuizRecord[] {
  return useLive(async () => (await db.quizzes.toArray()).sort(newestFirst), [], [])
}
