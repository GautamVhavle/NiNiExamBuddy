// src/features/shell/thread-delete.ts, delete-with-undo timers that survive unmount/reload.
import { toast } from 'sonner'
import { copy } from '@/copy'
import type { Thread } from '@/lib/db'
import { purgeThread, restoreThread, softDeleteThread } from '@/lib/repos/threads'

export const UNDO_WINDOW_MS = 5_000
/** Extra grace so a late Undo click at the end of the toast still wins. */
export const PURGE_GRACE_MS = 250

/** Purge timers survive ThreadItem unmount so a soft-deleted chat can't leave a ghost. */
const purgeTimers = new Map<string, ReturnType<typeof setTimeout>>()

function clearPurgeTimer(id: string): void {
  const timer = purgeTimers.get(id)
  if (timer !== undefined) clearTimeout(timer)
  purgeTimers.delete(id)
}

function schedulePurge(id: string, delayMs: number): void {
  clearPurgeTimer(id)
  const timer = setTimeout(() => {
    purgeTimers.delete(id)
    // Purges only this thread, and only while it is still soft-deleted.
    void purgeThread(id)
  }, Math.max(delayMs, 0))
  purgeTimers.set(id, timer)
}

/**
 * Soft-deletes one thread and shows the Undo toast. After its own undo window
 * (plus a small grace for a late click) only that thread is purged, other
 * chats deleted in the meantime keep their full window.
 */
export async function deleteThreadWithUndo(thread: Thread): Promise<boolean> {
  const deleted = await softDeleteThread(thread.id)
  if (!deleted) return false
  schedulePurge(thread.id, UNDO_WINDOW_MS + PURGE_GRACE_MS)
  toast(copy.toasts.chatDeleted, {
    duration: UNDO_WINDOW_MS,
    action: {
      label: copy.toasts.undo,
      onClick: () => {
        clearPurgeTimer(thread.id)
        void restoreThread(thread.id, thread.updatedAt)
          .then((restored) => {
            if (restored) return
            schedulePurge(thread.id, PURGE_GRACE_MS)
            toast.error(copy.toasts.undoFailed)
          })
          .catch(() => {
            schedulePurge(thread.id, PURGE_GRACE_MS)
            toast.error(copy.toasts.undoFailed)
          })
      },
    },
  })
  return true
}

/** Reschedules purge timers for chats left soft-deleted across a reload. */
export function schedulePendingPurges(threads: readonly Thread[]): void {
  const now = Date.now()
  for (const thread of threads) {
    if (thread.deletedAt === undefined) continue
    if (purgeTimers.has(thread.id)) continue
    schedulePurge(thread.id, thread.deletedAt + UNDO_WINDOW_MS + PURGE_GRACE_MS - now)
  }
}

/**
 * Soft-deletes many threads with one Undo toast. Every thread keeps the same
 * undo window + grace as a single delete; one Undo click cancels every timer
 * and restores them all.
 */
export async function deleteThreadsWithUndo(threads: readonly Thread[]): Promise<number> {
  const targets = threads.filter((thread) => thread.deletedAt === undefined)
  if (targets.length === 0) return 0
  const deletedIds: string[] = []
  const updatedAtById = new Map(targets.map((thread) => [thread.id, thread.updatedAt]))
  for (const thread of targets) {
    const deleted = await softDeleteThread(thread.id)
    if (!deleted) continue
    deletedIds.push(thread.id)
    schedulePurge(thread.id, UNDO_WINDOW_MS + PURGE_GRACE_MS)
  }
  if (deletedIds.length === 0) return 0
  const message =
    deletedIds.length === 1
      ? copy.chats.bulkDeletedOne
      : copy.chats.bulkDeleted.replace('{count}', String(deletedIds.length))
  toast(message, {
    duration: UNDO_WINDOW_MS,
    action: {
      label: copy.chats.undo,
      onClick: () => {
        for (const id of deletedIds) clearPurgeTimer(id)
        void Promise.all(
          deletedIds.map((id) => restoreThread(id, updatedAtById.get(id))),
        )
          .then((results) => {
            if (results.every(Boolean)) return
            for (const id of deletedIds) schedulePurge(id, PURGE_GRACE_MS)
            toast.error(copy.toasts.undoFailed)
          })
          .catch(() => {
            for (const id of deletedIds) schedulePurge(id, PURGE_GRACE_MS)
            toast.error(copy.toasts.undoFailed)
          })
      },
    },
  })
  return deletedIds.length
}
