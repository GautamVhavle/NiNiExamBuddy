// src/lib/repos/memories.ts, transparent long-term memories (view, edit, delete, touch).
import { LIMITS } from '@shared/limits'
import type { MemoryItem, MemoryKind } from '@shared/types'
import { nanoid } from 'nanoid'
import { db, persist, useLive, withStorage } from '@/lib/db'

export type { MemoryItem, MemoryKind }

export type MemoryInput = {
  id?: string
  text: string
  kind?: MemoryKind
  source?: MemoryItem['source']
  pinned?: boolean
}

const sortMemories = (a: MemoryItem, b: MemoryItem): number =>
  Number(b.pinned) - Number(a.pinned) ||
  (b.lastUsedAt ?? b.updatedAt) - (a.lastUsedAt ?? a.updatedAt)

const clampText = (text: string): string => text.trim().slice(0, LIMITS.memory.text)

export async function listMemories(): Promise<MemoryItem[]> {
  return withStorage(async () => (await db.memories.toArray()).sort(sortMemories), [])
}

/** Live memories: pinned first, then most recently used/updated. */
export function useMemories(): MemoryItem[] {
  return useLive(async () => (await db.memories.toArray()).sort(sortMemories), [], [])
}

export async function addMemory(input: MemoryInput): Promise<MemoryItem> {
  const now = Date.now()
  const item: MemoryItem = {
    id: input.id ?? nanoid(),
    text: clampText(input.text),
    kind: input.kind ?? 'fact',
    source: input.source ?? 'user',
    pinned: input.pinned ?? false,
    createdAt: now,
    updatedAt: now,
  }
  await persist(() => db.memories.put(item))
  return item
}

/** Upsert of a full item (used to undo a removal with the original timestamps). */
export async function saveMemory(item: MemoryItem): Promise<boolean> {
  return persist(() => db.memories.put({ ...item, text: clampText(item.text) }))
}

export async function updateMemory(
  id: string,
  patch: Partial<Pick<MemoryItem, 'text' | 'kind' | 'pinned' | 'source'>>,
): Promise<MemoryItem | null> {
  return withStorage<MemoryItem | null>(async () => {
    return db.transaction('rw', db.memories, async (): Promise<MemoryItem | null> => {
      const existing = await db.memories.get(id)
      if (!existing) return null
      const next: MemoryItem = {
        ...existing,
        text: patch.text !== undefined ? clampText(patch.text) : existing.text,
        kind: patch.kind ?? existing.kind,
        source: patch.source ?? existing.source,
        pinned: patch.pinned ?? existing.pinned,
        updatedAt: Date.now(),
      }
      await db.memories.put(next)
      return next
    })
  }, null)
}

export async function removeMemory(id: string): Promise<boolean> {
  return withStorage(async () => {
    return db.transaction('rw', db.memories, async (): Promise<boolean> => {
      const existing = await db.memories.get(id)
      if (!existing) return false
      await db.memories.delete(id)
      return true
    })
  }, false)
}

/** Deletes every long-term memory (Settings › Yaadein › "Sab bhula de"). */
export async function deleteAllMemories(): Promise<number | null> {
  return withStorage<number | null>(async () => {
    return db.transaction('rw', db.memories, async (): Promise<number> => {
      const count = await db.memories.count()
      await db.memories.clear()
      return count
    })
  }, null)
}

/** Marks memories as used now (ranking signal for selectSoulPayload). */
export async function touchMemories(ids: string[]): Promise<void> {
  if (ids.length === 0) return
  const now = Date.now()
  await persist(() =>
    db.transaction('rw', db.memories, async () => {
      await db.memories.where('id').anyOf(ids).modify({ lastUsedAt: now })
    }),
  )
}
