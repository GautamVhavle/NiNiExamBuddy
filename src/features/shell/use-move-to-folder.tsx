// src/features/shell/use-move-to-folder.tsx, folder-picker state for the chat
// row menu and the /chats bulk bar: move with undo + create-folder dialog.
import { useCallback, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Notebook, Thread } from '@/lib/db'
import { moveThreadsWithUndo } from './move-threads'
import { NotebookDialog } from './NotebookDialog'

export type MoveToFolderController = {
  /** Move chats into a folder (or out with `null`) with an Undo toast. */
  moveThreads: (threads: readonly Thread[], folderId: string | null) => Promise<void>
  /** Opens the create-folder dialog; the new folder receives these chats. */
  createFolderFor: (threads: readonly Thread[]) => void
  /** Mount once next to the menu so the dialog survives the menu closing. */
  dialog: ReactNode
}

/** Shared state for the folder picker + "naya folder bana ke bhej" dialog. */
export function useMoveToFolder(): MoveToFolderController {
  const [dialogOpen, setDialogOpen] = useState(false)
  const pendingRef = useRef<readonly Thread[]>([])

  const createFolderFor = useCallback((threads: readonly Thread[]) => {
    pendingRef.current = threads
    setDialogOpen(true)
  }, [])

  const handleCreated = useCallback((notebook: Notebook) => {
    const targets = pendingRef.current
    pendingRef.current = []
    void moveThreadsWithUndo(targets, notebook.id)
  }, [])

  const dialog = (
    <NotebookDialog
      open={dialogOpen}
      notebook={null}
      onOpenChange={(open) => {
        setDialogOpen(open)
        if (!open) pendingRef.current = []
      }}
      onCreated={handleCreated}
    />
  )

  return { moveThreads: moveThreadsWithUndo, createFolderFor, dialog }
}
