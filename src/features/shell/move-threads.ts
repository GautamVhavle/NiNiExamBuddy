// src/features/shell/move-threads.ts, moving chats between folders without
// touching their order, with an Undo toast that restores every previous folder.
import { toast } from 'sonner'
import { stripEmDashes } from '@shared/text'
import { copy } from '@/copy'
import type { Thread } from '@/lib/db'
import { getNotebook } from '@/lib/repos/notebooks'
import { getThread, updateThread } from '@/lib/repos/threads'

const displayTitle = (thread: Thread): string =>
  stripEmDashes(thread.title.trim()) || copy.empty.loading.titlePending

/**
 * Moves chats into a folder (or out with `null`), keeping each chat's
 * `updatedAt`, then shows an Undo toast that restores every previous folder.
 * No-ops when every chat is already in the target folder or it no longer exists.
 */
export async function moveThreadsWithUndo(
  threads: readonly Thread[],
  folderId: string | null,
): Promise<void> {
  const targets = threads.filter((thread) => (thread.notebookId ?? null) !== folderId)
  if (targets.length === 0) return
  let folderName = ''
  if (folderId !== null) {
    const folder = await getNotebook(folderId)
    if (!folder) return
    folderName = folder.name
  }
  const results = await Promise.all(
    targets.map((thread) =>
      updateThread(thread.id, { notebookId: folderId, updatedAt: thread.updatedAt }),
    ),
  )
  if (results.every((row) => row === null)) return

  const first = targets[0]
  const message =
    targets.length === 1 && first
      ? folderId === null
        ? copy.sidebar.removedFromFolder.replace('{title}', displayTitle(first))
        : copy.sidebar.moved
            .replace('{title}', displayTitle(first))
            .replace('{folder}', folderName)
      : folderId === null
        ? copy.sidebar.removedMany.replace('{count}', String(targets.length))
        : copy.sidebar.movedMany
            .replace('{count}', String(targets.length))
            .replace('{folder}', folderName)

  toast(message, {
    action: {
      label: copy.chats.undo,
      onClick: () => {
        void Promise.all(
          targets.map((thread) =>
            updateThread(thread.id, {
              notebookId: thread.notebookId ?? null,
              updatedAt: thread.updatedAt,
            }),
          ),
        ).catch(() => toast.error(copy.toasts.undoFailed))
      },
    },
  })
}

/** Looks up one chat (e.g. a dragged row) and moves it; no-op if it is gone. */
export async function moveThreadIdToFolder(
  threadId: string,
  folderId: string | null,
): Promise<void> {
  const thread = await getThread(threadId)
  if (!thread || thread.deletedAt !== undefined) return
  await moveThreadsWithUndo([thread], folderId)
}
