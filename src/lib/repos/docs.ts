// src/lib/repos/docs.ts, study documents + their retrieval chunks (Mera Stash).
import { db, persist, useLive, withStorage } from '@/lib/db'
import type { DocChunk, StudyDoc } from '@/lib/db'
import { isFolderSharedDoc } from '@/lib/doc-scope'
import { getThread } from '@/lib/repos/threads'

export type { DocChunk, StudyDoc }

export type DocFilter = {
  notebookId?: string | null
  threadId?: string | null
}

const newestFirst = (a: StudyDoc, b: StudyDoc): number => b.createdAt - a.createdAt

const matchesFilter = (filter: DocFilter) => (doc: StudyDoc): boolean =>
  (filter.notebookId === undefined || doc.notebookId === filter.notebookId) &&
  (filter.threadId === undefined || doc.threadId === filter.threadId)

/**
 * Saves a doc. When `chunks` is provided the doc's existing chunks are replaced
 * in the same transaction; omit `chunks` to update metadata only.
 */
export async function saveDoc(doc: StudyDoc, chunks?: DocChunk[]): Promise<boolean> {
  return persist(async () => {
    if (chunks === undefined) {
      await db.docs.put(doc)
      return
    }
    await db.transaction('rw', [db.docs, db.chunks], async () => {
      await db.docs.put(doc)
      await db.chunks.where('docId').equals(doc.id).delete()
      if (chunks.length > 0) await db.chunks.bulkPut(chunks)
    })
  })
}

export async function getDoc(id: string): Promise<StudyDoc | null> {
  return withStorage<StudyDoc | null>(async () => (await db.docs.get(id)) ?? null, null)
}

export async function getDocChunks(docId: string): Promise<DocChunk[]> {
  return withStorage(async () => {
    const chunks = await db.chunks.where('docId').equals(docId).toArray()
    return chunks.sort((a, b) => a.ref - b.ref)
  }, [])
}

export async function deleteDoc(id: string): Promise<boolean> {
  return withStorage(async () => {
    const existing = await db.docs.get(id)
    if (!existing) return false
    await db.transaction('rw', [db.docs, db.chunks], async () => {
      await db.chunks.where('docId').equals(id).delete()
      await db.docs.delete(id)
    })
    return true
  }, false)
}

/** Deletes every study doc and its retrieval chunks (Settings › Data & privacy). */
export async function deleteAllDocs(): Promise<number | null> {
  return withStorage<number | null>(async () => {
    return db.transaction('rw', [db.docs, db.chunks], async (): Promise<number> => {
      const count = await db.docs.count()
      await db.chunks.clear()
      await db.docs.clear()
      return count
    })
  }, null)
}

async function writeDocThread(docId: string, threadId: string): Promise<boolean> {
  return withStorage(async () => {
    return db.transaction('rw', [db.docs, db.chunks], async () => {
      const doc = await db.docs.get(docId)
      if (!doc) return false
      // A loose folder doc stays shared folder material after it gets a home
      // chat; stamping `origin` also upgrades legacy rows so linking them never
      // turns them into a chat-only doc.
      const origin =
        doc.origin ?? (isFolderSharedDoc(doc) && doc.notebookId !== null ? 'folder' : undefined)
      await db.docs.put({ ...doc, threadId, ...(origin ? { origin } : {}) })
      const chunks = await db.chunks.where('docId').equals(docId).toArray()
      const moved = chunks
        .filter((chunk) => chunk.threadId !== threadId)
        .map((chunk) => ({ ...chunk, threadId }))
      if (moved.length > 0) await db.chunks.bulkPut(moved)
      return true
    })
  }, false)
}

/**
 * Links a doc (and all its chunks) to a thread so retrieval for that thread
 * includes it, used by Library's *Is pe chat kar* and StashPicker. Overwrites
 * an existing/stale link on purpose.
 */
export async function linkDocToThread(docId: string, threadId: string): Promise<boolean> {
  return writeDocThread(docId, threadId)
}

/**
 * Links a doc when it has no thread link yet (`threadId === null`) or when its
 * current link points at a missing/soft-deleted thread, so a doc already
 * attached to another live chat is never stolen from it.
 */
export async function linkLooseDocToThread(docId: string, threadId: string): Promise<boolean> {
  const doc = await getDoc(docId)
  if (!doc) return false
  if (doc.threadId === threadId) return false
  if (doc.threadId !== null) {
    const linked = await getThread(doc.threadId)
    if (linked !== null && linked.deletedAt === undefined) return false
  }
  return writeDocThread(docId, threadId)
}

export async function listDocs(filter: DocFilter = {}): Promise<StudyDoc[]> {
  return withStorage(async () => {
    const docs = await db.docs.toArray()
    return docs.filter(matchesFilter(filter)).sort(newestFirst)
  }, [])
}

/** Live docs (newest first), optionally scoped to a notebook and/or thread. */
export function useDocs(filter?: DocFilter): StudyDoc[] {
  const notebookId = filter?.notebookId
  const threadId = filter?.threadId
  return useLive(
    async () => {
      const docs = await db.docs.toArray()
      return docs.filter(matchesFilter({ notebookId, threadId })).sort(newestFirst)
    },
    [notebookId, threadId],
    [],
  )
}
