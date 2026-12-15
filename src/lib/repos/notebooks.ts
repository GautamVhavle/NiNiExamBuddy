// src/lib/repos/notebooks.ts, notebook CRUD + live list.
import { nanoid } from 'nanoid'
import { copy } from '@/copy'
import { db, persist, useLive, withStorage } from '@/lib/db'
import type { Notebook } from '@/lib/db'

export type { Notebook }

export type CreateNotebookInit = Partial<Notebook> & { id?: string }

const NAME_MAX = 30

const sortNotebooks = (a: Notebook, b: Notebook): number =>
  Number(b.pinned) - Number(a.pinned) ||
  a.createdAt - b.createdAt ||
  a.name.localeCompare(b.name)

export async function createNotebook(init: CreateNotebookInit = {}): Promise<Notebook> {
  const now = Date.now()
  const name = init.name?.trim().slice(0, NAME_MAX) || copy.sidebar.defaultNotebookName
  const notebook: Notebook = {
    id: init.id ?? nanoid(),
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
      await db.notebooks.put(next)
      return next
    })
  }, null)
}

/** Deletes the notebook; its threads (and docs/chunks) become loose (notebookId: null). */
export async function deleteNotebook(id: string): Promise<boolean> {
  return withStorage(async () => {
    return db.transaction(
      'rw',
      [db.notebooks, db.threads, db.docs, db.chunks],
      async (): Promise<boolean> => {
        const existing = await db.notebooks.get(id)
        if (!existing) return false
        await db.threads.where('notebookId').equals(id).modify({ notebookId: null })
        await db.docs.where('notebookId').equals(id).modify({ notebookId: null })
        await db.chunks.where('notebookId').equals(id).modify({ notebookId: null })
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

/** Live notebooks: pinned first, then oldest-created first. */
export function useNotebooks(): Notebook[] {
  return useLive(async () => (await db.notebooks.toArray()).sort(sortNotebooks), [], [])
}
