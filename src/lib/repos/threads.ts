// src/lib/repos/threads.ts, chat thread CRUD, soft delete/undo, purge cascade and live lists.
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import { DEFAULT_TIER } from '@shared/tiers'
import { nanoid } from 'nanoid'
import { copy } from '@/copy'
import { db, persist, useLive, withStorage } from '@/lib/db'
import type { Thread } from '@/lib/db'

export type { Thread }

export type CreateThreadInit = Partial<Thread> & { id?: string }

/** Pinned first, then most recently updated. */
export const sortThreads = (a: Thread, b: Thread): number =>
  Number(b.pinned) - Number(a.pinned) ||
  b.updatedAt - a.updatedAt ||
  b.createdAt - a.createdAt

/** Reads one thread (including soft-deleted rows, callers decide) or null. */
export async function getThread(id: string): Promise<Thread | null> {
  return withStorage<Thread | null>(async () => (await db.threads.get(id)) ?? null, null)
}

export async function createThread(init: CreateThreadInit = {}): Promise<Thread> {
  const now = Date.now()
  const thread: Thread = {
    id: init.id ?? nanoid(),
    notebookId: init.notebookId ?? null,
    title: init.title ?? copy.empty.loading.titlePending,
    titleStatus: init.titleStatus ?? 'pending',
    personaId: init.personaId ?? DEFAULT_PERSONA_ID,
    tier: init.tier ?? DEFAULT_TIER,
    pinned: init.pinned ?? false,
    userTurns: init.userTurns ?? 0,
    createdAt: init.createdAt ?? now,
    updatedAt: init.updatedAt ?? now,
  }
  if (init.memory !== undefined) thread.memory = init.memory
  if (init.learnProbeTurn !== undefined) thread.learnProbeTurn = init.learnProbeTurn
  if (init.learnProbeCount !== undefined) thread.learnProbeCount = init.learnProbeCount
  if (init.deletedAt !== undefined) thread.deletedAt = init.deletedAt
  await persist(() => db.threads.put(thread))
  return thread
}

export async function updateThread(
  id: string,
  patch: Partial<Omit<Thread, 'id'>>,
): Promise<Thread | null> {
  return withStorage<Thread | null>(async () => {
    // Read-modify-write inside one rw transaction: IDB serialises concurrent
    // patches on the store so back-to-back title/memory/turn updates all land.
    return db.transaction('rw', db.threads, async (): Promise<Thread | null> => {
      const existing = await db.threads.get(id)
      if (!existing) return null
      const next: Thread = {
        ...existing,
        ...patch,
        id,
        updatedAt: patch.updatedAt ?? Date.now(),
      }
      await db.threads.put(next)
      return next
    })
  }, null)
}

export async function softDeleteThread(id: string): Promise<boolean> {
  return withStorage(async () => {
    return db.transaction('rw', db.threads, async (): Promise<boolean> => {
      const existing = await db.threads.get(id)
      if (!existing) return false
      const now = Date.now()
      await db.threads.put({ ...existing, deletedAt: existing.deletedAt ?? now, updatedAt: now })
      return true
    })
  }, false)
}

export async function restoreThread(id: string, updatedAt?: number): Promise<boolean> {
  return withStorage(async () => {
    return db.transaction('rw', db.threads, async (): Promise<boolean> => {
      const existing = await db.threads.get(id)
      if (!existing) return false
      const next: Thread = { ...existing, updatedAt: updatedAt ?? Date.now() }
      delete next.deletedAt
      await db.threads.put(next)
      return true
    })
  }, false)
}

const PURGE_TABLES = [db.threads, db.messages, db.docs, db.chunks, db.quizzes, db.learnNotes]

/**
 * Deletes the thread rows and their cascade. Must run inside a rw transaction
 * over `PURGE_TABLES`: thread-only study docs (notebookId === null) and their
 * chunks are deleted; folder-uploaded docs (`origin: 'folder'`) survive and are
 * unlinked from the thread (doc + chunks threadId → null); docs uploaded in the
 * chat (`origin: 'chat'` or legacy chat-owned rows) are released to Stash root
 * (notebookId + threadId → null) so they never become shared folder material;
 * messages + quizzes are deleted.
 */
async function cascadeDeleteThreads(ids: string[]): Promise<void> {
  const docs = await db.docs.where('threadId').anyOf(ids).toArray()
  const threadOnly = docs.filter((doc) => doc.notebookId === null)
  const folderDocs = docs.filter((doc) => doc.notebookId !== null && doc.origin === 'folder')
  const chatDocs = docs.filter((doc) => doc.notebookId !== null && doc.origin !== 'folder')

  const threadOnlyIds = threadOnly.map((doc) => doc.id)
  if (threadOnlyIds.length > 0) {
    await db.chunks.where('docId').anyOf(threadOnlyIds).delete()
    await db.docs.bulkDelete(threadOnlyIds)
  }

  if (folderDocs.length > 0) {
    await db.docs.bulkPut(folderDocs.map((doc) => ({ ...doc, threadId: null })))
    const folderIds = folderDocs.map((doc) => doc.id)
    const folderChunks = await db.chunks.where('docId').anyOf(folderIds).toArray()
    const unlinked = folderChunks
      .filter((chunk) => chunk.threadId !== null)
      .map((chunk) => ({ ...chunk, threadId: null }))
    if (unlinked.length > 0) await db.chunks.bulkPut(unlinked)
  }

  if (chatDocs.length > 0) {
    await db.docs.bulkPut(chatDocs.map((doc) => ({ ...doc, threadId: null, notebookId: null })))
    const chatIds = chatDocs.map((doc) => doc.id)
    const chatChunks = await db.chunks.where('docId').anyOf(chatIds).toArray()
    const released = chatChunks
      .filter((chunk) => chunk.threadId !== null || chunk.notebookId !== null)
      .map((chunk) => ({ ...chunk, threadId: null, notebookId: null }))
    if (released.length > 0) await db.chunks.bulkPut(released)
  }

  // Orphan chunks still pointing at the thread (doc missing or not matched above).
  const leftoverChunks = await db.chunks.where('threadId').anyOf(ids).toArray()
  if (leftoverChunks.length > 0) {
    await db.chunks.bulkDelete(leftoverChunks.map((chunk) => chunk.id))
  }

  await db.quizzes.where('threadId').anyOf(ids).delete()
  await db.messages.where('threadId').anyOf(ids).delete()
  // Self-learning notes scoped to these chats die with them; global and folder notes stay.
  await db.learnNotes
    .where('scopeId')
    .anyOf(ids)
    .and((note) => note.scope === 'thread')
    .delete()
  await db.threads.bulkDelete(ids)
}

/**
 * Purges soft-deleted threads whose `deletedAt` is older than the cutoff
 * (`olderThanMs` is an epoch-ms timestamp; defaults to now). Cascade as in
 * `cascadeDeleteThreads`; the soft-delete lookup runs inside the transaction so
 * a thread restored mid-purge is never deleted.
 */
export async function purgeDeleted(olderThanMs: number = Date.now()): Promise<number> {
  return withStorage(async () => {
    return db.transaction('rw', PURGE_TABLES, async (): Promise<number> => {
      const deleted = await db.threads.where('deletedAt').below(olderThanMs).toArray()
      if (deleted.length === 0) return 0
      const ids = deleted.map((thread) => thread.id)
      await cascadeDeleteThreads(ids)
      return ids.length
    })
  }, 0)
}

/**
 * Purges one soft-deleted thread after its own undo window (same cascade as
 * `purgeDeleted`). Returns false when the thread is missing or was restored 
 * the soft-deleted check and the cascade share one rw transaction.
 */
export async function purgeThread(id: string): Promise<boolean> {
  return withStorage(async () => {
    return db.transaction('rw', PURGE_TABLES, async (): Promise<boolean> => {
      const existing = await db.threads.get(id)
      if (!existing || existing.deletedAt === undefined) return false
      await cascadeDeleteThreads([id])
      return true
    })
  }, false)
}

/**
 * Deletes every thread (including soft-deleted rows) using the same cascade
 * as `purgeDeleted`. Used by Settings › Data & privacy › "Saari chats uda de".
 * Returns the number of threads removed.
 */
export async function deleteAllThreads(): Promise<number | null> {
  return withStorage<number | null>(async () => {
    return db.transaction('rw', PURGE_TABLES, async (): Promise<number> => {
      const ids = (await db.threads.toArray()).map((thread) => thread.id)
      if (ids.length === 0) return 0
      await cascadeDeleteThreads(ids)
      return ids.length
    })
  }, null)
}

/** Threads currently soft-deleted (mid undo window, e.g. left over from a reload). */
export async function listDeletedThreads(): Promise<Thread[]> {
  return withStorage(
    async () => db.threads.where('deletedAt').aboveOrEqual(0).toArray(),
    [],
  )
}

/** Live, non-deleted threads: pinned first then updatedAt desc. */
export function useThreads(): Thread[] {
  return useLive(
    async () =>
      (await db.threads.toArray())
        .filter((thread) => thread.deletedAt === undefined)
        .sort(sortThreads),
    [],
    [],
  )
}

export function useThread(id: string | null | undefined): Thread | undefined {
  return useLive<Thread | undefined>(
    async () => (id ? db.threads.get(id) : undefined),
    [id],
    undefined,
  )
}
