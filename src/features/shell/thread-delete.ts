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
        void restoreThread(thread.id)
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
