// src/features/memory/apply-ops.ts — applies server `MemoryOps` to IndexedDB
// (docs/ai-engineering §6.2–§6.3): add/update/remove with text caps, duplicate
// filtering, the 60-item cap + oldest-unpinned eviction, and full undo
// snapshots so *Bhool ja* can restore the exact prior state.
import { LIMITS } from '@shared/limits'
import type { AppliedMemoryOps, MemoryItem, MemoryKind, MemoryOps } from '@shared/types'
import {
  addMemory,
  listMemories,
  removeMemory,
  saveMemory,
  updateMemory,
} from '@/lib/repos/memories'
import type { MemoryInput } from '@/lib/repos/memories'

/** docs/ai-engineering §6.3: the side-call returns at most 3 add ops per turn. */
const MAX_ADDS_PER_TURN = 3

const MEMORY_KINDS: readonly MemoryKind[] = [
  'preference',
  'struggle',
  'strength',
  'goal',
  'interest',
  'fact',
]

/** Trim, collapse whitespace and cap at `LIMITS.memory.text` (120 chars). */
export function normalizeMemoryText(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, LIMITS.memory.text)
}

function textKey(text: string): string {
  return normalizeMemoryText(text).toLowerCase()
}

/** True when a batch changed at least one memory (used to skip empty chips). */
export function hasMemoryChanges(
  result: Pick<AppliedMemoryOps, 'added' | 'updated' | 'removed'>,
): boolean {
  return (
    result.added.length > 0 || result.updated.length > 0 || result.removed.length > 0
  )
}

function recencyOf(item: MemoryItem): number {
  return item.lastUsedAt ?? item.updatedAt
}

/** §6.2: the unpinned item with the oldest `lastUsedAt` (fallback `updatedAt`). */
function evictionCandidate(items: Map<string, MemoryItem>): MemoryItem | null {
  let candidate: MemoryItem | null = null
  for (const item of items.values()) {
    if (item.pinned) continue
    if (candidate === null || recencyOf(item) < recencyOf(candidate)) candidate = item
  }
  return candidate
}

export type SaveMemoryWithCapResult = {
  /** Inserted memory, or null when deduped or skipped (every memory pinned at the cap). */
  saved: MemoryItem | null
  /** Unpinned memories evicted to make room, oldest `lastUsedAt` first. */
  evicted: MemoryItem[]
}

/**
 * §6.2: saves one memory under the 60-item cap — dedupes against existing
 * texts (case-insensitive, normalized), evicts the oldest unpinned memory when
 * full, and skips the add if every memory is pinned. Shares the eviction
 * policy with `applyMemoryOps` so non-batch writers (quiz missed concepts)
 * never overflow the cap.
 */
export async function saveMemoryWithCap(
  input: MemoryInput,
): Promise<SaveMemoryWithCapResult> {
  const text = normalizeMemoryText(input.text)
  if (text.length === 0) return { saved: null, evicted: [] }

  const items = new Map((await listMemories()).map((item) => [item.id, item]))
  const key = textKey(text)
  for (const item of items.values()) {
    if (textKey(item.text) === key) return { saved: null, evicted: [] }
  }

  const evicted: MemoryItem[] = []
  while (items.size >= LIMITS.memory.maxItems) {
    const victim = evictionCandidate(items)
    if (!victim) return { saved: null, evicted }
    if (!(await removeMemory(victim.id))) return { saved: null, evicted }
    items.delete(victim.id)
    evicted.push(victim)
  }

  const saved = await addMemory({ ...input, text })
  return { saved, evicted }
}

/**
 * Applies one `data-memoryOps` payload for a thread.
 *
 * - `update`: only ids that exist; no-ops (same text) are skipped.
 * - `remove`: only ids that still exist; a removed item restores its *original*
 *   snapshot (before any update in the same batch) on undo.
 * - `add`: capped at 3 per turn, deduped (case-insensitive normalized text)
 *   against live notes, inserted with `source: 'chat'`. When the 60-item cap
 *   is reached, the unpinned item with the oldest `lastUsedAt` is evicted
 *   (never pinned; if every item is pinned the add is skipped).
 *
 * Returns `{ added, updated, removed }` (PLAN contract) plus `previous`
 * snapshots (`updated` before values, `evicted` items) and the `threadId` so
 * `undoMemoryOps` can restore the exact prior state.
 */
export async function applyMemoryOps(
  ops: MemoryOps,
  threadId: string,
): Promise<AppliedMemoryOps> {
  const existing = await listMemories()
  const items = new Map(existing.map((item) => [item.id, item]))
  const updatedBefore = new Map<string, MemoryItem>()
  const evicted: MemoryItem[] = []
  const added: MemoryItem[] = []
  const updated: MemoryItem[] = []
  const removed: MemoryItem[] = []

  // 1. Updates — keep the first previous snapshot per id.
  const seenUpdates = new Set<string>()
  for (const op of ops.update) {
    if (seenUpdates.has(op.id)) continue
    seenUpdates.add(op.id)
    const text = normalizeMemoryText(op.text)
    if (text.length === 0) continue
    const before = items.get(op.id)
    if (!before) continue
    if (textKey(before.text) === textKey(text)) continue
    const next = await updateMemory(op.id, { text })
    if (!next) continue
    if (!updatedBefore.has(next.id)) updatedBefore.set(next.id, before)
    items.set(next.id, next)
    updated.push(next)
  }

  // 2. Removals — after updates so the removed snapshot is the original value.
  const removedIds = new Set<string>()
  for (const id of ops.remove) {
    if (removedIds.has(id)) continue
    const before = items.get(id)
    if (!before) continue
    if (!(await removeMemory(id))) continue
    removedIds.add(id)
    items.delete(id)
    removed.push(updatedBefore.get(id) ?? before)
  }

  // 3. Adds — capped, deduped, evicting unpinned memories when full.
  const seenKeys = new Set(Array.from(items.values()).map((item) => textKey(item.text)))
  for (const op of ops.add.slice(0, MAX_ADDS_PER_TURN)) {
    const text = normalizeMemoryText(op.text)
    if (text.length === 0) continue
    const key = textKey(text)
    if (seenKeys.has(key)) continue

    while (items.size >= LIMITS.memory.maxItems) {
      const victim = evictionCandidate(items)
      if (!victim) break
      if (!(await removeMemory(victim.id))) break
      items.delete(victim.id)
      const snapshot = updatedBefore.get(victim.id) ?? victim
      evicted.push(snapshot)
    }
    if (items.size >= LIMITS.memory.maxItems) break

    const kind: MemoryKind = MEMORY_KINDS.includes(op.kind) ? op.kind : 'fact'
    const created = await addMemory({ text, kind, source: 'chat' })
    items.set(created.id, created)
    seenKeys.add(key)
    added.push(created)
  }

  const result: AppliedMemoryOps = { threadId, added, updated, removed }
  if (updatedBefore.size > 0 || evicted.length > 0) {
    result.previous = {
      updated: Array.from(updatedBefore.values()),
      evicted,
    }
  }
  return result
}

/**
 * Reverts an applied batch: deletes added memories, restores updated items to
 * their previous snapshot, re-adds removed items (same id/source/timestamps)
 * and restores any memories evicted by the cap.
 *
 * Passing a partial result (`{ added: [item], updated: [], removed: [] }`)
 * removes just that one added memory — the *Bhool ja* single-chip undo.
 */
export async function undoMemoryOps(result: AppliedMemoryOps): Promise<void> {
  const previousById = new Map(
    (result.previous?.updated ?? []).map((item) => [item.id, item]),
  )
  const evicted = result.previous?.evicted ?? []
  const evictedIds = new Set(evicted.map((item) => item.id))
  const removedIds = new Set(result.removed.map((item) => item.id))

  for (const item of result.added) {
    await removeMemory(item.id)
  }
  for (const item of result.updated) {
    if (removedIds.has(item.id) || evictedIds.has(item.id)) continue
    const before = previousById.get(item.id)
    if (before) await saveMemory(before)
  }
  for (const item of result.removed) {
    await saveMemory(item)
  }
  for (const item of evicted) {
    await saveMemory(item)
  }
}

/** *Bhool ja* on one saved memory: deletes it from IndexedDB. */
export async function forgetMemory(memoryId: string): Promise<boolean> {
  return removeMemory(memoryId)
}
