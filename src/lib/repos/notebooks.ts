// src/lib/repos/notebooks.ts, notebook (Stash folder) CRUD + live list.
import { nanoid } from 'nanoid'
import { LIMITS } from '@shared/limits'
import { copy } from '@/copy'
import { db, persist, useLive, withStorage } from '@/lib/db'
import { scopedKey } from '@/lib/user-scope'
import type { Notebook } from '@/lib/db'

export type { Notebook }

export type CreateNotebookInit = Partial<Notebook> & { id?: string }

const NAME_MAX = 30
const STARTER_FLAG_KEY = 'nini:starter-folders-v1'
let starterPromise: Promise<void> | null = null

const sortNotebooks = (a: Notebook, b: Notebook): number =>
  Number(b.pinned) - Number(a.pinned) ||
  a.createdAt - b.createdAt ||
  a.name.localeCompare(b.name)

function isDescendant(
  notebooks: readonly Notebook[],
  ancestorId: string,
  candidateId: string,
): boolean {
  const byId = new Map(notebooks.map((notebook) => [notebook.id, notebook]))
  let cursor: Notebook | undefined = byId.get(candidateId)
  const seen = new Set<string>()
  while (cursor && !seen.has(cursor.id)) {
    if (cursor.id === ancestorId) return true
    seen.add(cursor.id)
    const parentId = cursor.parentId ?? null
    cursor = parentId ? byId.get(parentId) : undefined
  }
  return false
}

export async function createNotebook(init: CreateNotebookInit = {}): Promise<Notebook> {
  const now = Date.now()
  const name = init.name?.trim().slice(0, NAME_MAX) || copy.sidebar.defaultNotebookName
  const id = init.id ?? nanoid()
  let parentId: string | null = null
  if (init.parentId && init.parentId !== id) {
    const parent = await getNotebook(init.parentId)
    if (parent) parentId = parent.id
  }
  const notebook: Notebook = {
    id,
    parentId,
    name,
    emoji: init.emoji ?? '📗',
    colorIndex: init.colorIndex ?? 0,
    pinned: init.pinned ?? false,
    createdAt: init.createdAt ?? now,
    updatedAt: init.updatedAt ?? now,
  }
  if (init.icon !== undefined) notebook.icon = init.icon
  await persist(() => db.notebooks.put(notebook))
  return notebook
}

export async function updateNotebook(
  id: string,
  patch: Partial<Omit<Notebook, 'id'>>,
): Promise<Notebook | null> {
  return withStorage<Notebook | null>(async () => {
    return db.transaction('rw', db.notebooks, async (): Promise<Notebook | null> => {
      const existing = await db.notebooks.get(id)
      if (!existing) return null
      const next: Notebook = {
        ...existing,
        ...patch,
        id,
        updatedAt: patch.updatedAt ?? Date.now(),
      }
      if (patch.name !== undefined) {
        next.name = patch.name.trim().slice(0, NAME_MAX) || existing.name
      }
      if ('icon' in patch && patch.icon === undefined) delete next.icon
      if ('parentId' in patch) {
        const parentId = patch.parentId ?? null
        if (!parentId) {
          next.parentId = null
        } else if (parentId !== id) {
          const all = await db.notebooks.toArray()
          // Reject self-parenting and moving a folder inside its own subtree.
          if (!isDescendant(all, id, parentId)) next.parentId = parentId
        }
      }
      await db.notebooks.put(next)
      return next
    })
  }, null)
}

/** Saves (or clears, with null/empty) a folder's optional brief. */
export async function setNotebookBrief(
  id: string,
  brief: string | null,
): Promise<Notebook | null> {
  return withStorage<Notebook | null>(async () => {
    return db.transaction('rw', db.notebooks, async (): Promise<Notebook | null> => {
      const existing = await db.notebooks.get(id)
      if (!existing) return null
      const next: Notebook = { ...existing, updatedAt: Date.now() }
      const trimmed = brief?.trim().slice(0, LIMITS.folderBriefChars) ?? ''
      if (trimmed) next.brief = trimmed
      else delete next.brief
      await db.notebooks.put(next)
      return next
    })
  }, null)
}

/**
 * Deletes the folder; its chats and docs become loose and its direct child
 * folders move one level up so nothing gets orphaned or lost.
 */
export async function deleteNotebook(id: string): Promise<boolean> {
  return withStorage(async () => {
    return db.transaction(
      'rw',
      [db.notebooks, db.threads, db.docs, db.chunks, db.learnNotes],
      async (): Promise<boolean> => {
        const existing = await db.notebooks.get(id)
        if (!existing) return false
        const children = await db.notebooks.where('parentId').equals(id).toArray()
        if (children.length > 0) {
          await db.notebooks.bulkPut(
            children.map((child) => ({
              ...child,
              parentId: existing.parentId ?? null,
              updatedAt: Date.now(),
            })),
          )
        }
        const docs = await db.docs.where('notebookId').equals(id).toArray()
        const docIds = docs.map((doc) => doc.id)
        await db.threads.where('notebookId').equals(id).modify({ notebookId: null })
        // Library docs survive their folder; drop stale thread links so a later
        // chat purge treats them as shared library files, not thread-only docs.
        await db.docs.where('notebookId').equals(id).modify({ notebookId: null, threadId: null })
        if (docIds.length > 0) {
          await db.chunks
            .where('docId')
            .anyOf(docIds)
            .modify({ notebookId: null, threadId: null })
        }
        await db.chunks.where('notebookId').equals(id).modify({ notebookId: null, threadId: null })
        // Self-learning notes scoped to this folder go with the folder; global and thread notes stay.
        await db.learnNotes
          .where('scope')
          .equals('folder')
          .and((note) => note.scopeId === id)
          .delete()
        await db.notebooks.delete(id)
        return true
      },
    )
  }, false)
}

export async function getNotebook(id: string): Promise<Notebook | null> {
  return withStorage(async () => (await db.notebooks.get(id)) ?? null, null)
}

export async function listNotebooks(): Promise<Notebook[]> {
  return withStorage(async () => (await db.notebooks.toArray()).sort(sortNotebooks), [])
}

/** Live notebooks or `undefined` while the first IndexedDB read is in flight. */
export function useNotebooksState(): Notebook[] | undefined {
  return useLive<Notebook[] | undefined>(
    async () => (await db.notebooks.toArray()).sort(sortNotebooks),
    [],
    undefined,
  )
}

/** Live notebooks: pinned first, then oldest-created first. */
export function useNotebooks(): Notebook[] {
  return useNotebooksState() ?? EMPTY_NOTEBOOKS
}

const EMPTY_NOTEBOOKS: Notebook[] = []

function markStartersSeeded(): void {
  try {
    window.localStorage.setItem(scopedKey(STARTER_FLAG_KEY), '1')
  } catch {
    // Storage blocked: starter folders still seed in-memory if possible.
  }
}

/**
 * First-run helper: seeds two starter Stash folders (one nested inside the
 * other) only when the learner has no folders yet, so the folder hierarchy is
 * visible from day one. Runs at most once per browser.
 */
export async function ensureStarterFolders(): Promise<void> {
  if (starterPromise) return starterPromise
  starterPromise = (async () => {
    try {
      if (window.localStorage.getItem(scopedKey(STARTER_FLAG_KEY))) return
    } catch {
      // Ignore blocked localStorage and check the DB below.
    }
    try {
      const existing = await listNotebooks()
      if (existing.length > 0) {
        markStartersSeeded()
        return
      }
      const parent = await createNotebook({
        name: copy.notebooks.starterParentName,
        emoji: '📚',
        icon: 'graduation',
        colorIndex: 0,
      })
      await createNotebook({
        name: copy.notebooks.starterChildName,
        emoji: '📝',
        icon: 'book-open',
        colorIndex: 1,
        parentId: parent.id,
      })
      markStartersSeeded()
    } catch {
      // Seeding is best-effort and must never break the app shell.
    }
  })().finally(() => {
    starterPromise = null
  })
  return starterPromise
}
