// src/features/learnings/LearnManager.tsx, persistence owner for Settings ›
// Self-learning: Dexie calls, toasts, saved tick and haptic. Renders the
// presentational LearnBoard with live notes and resolved scope labels.
import { useMemo } from 'react'
import { toast } from 'sonner'
import type { LearnNote, MemoryKind } from '@shared/types'
import { copy } from '@/copy'
import { useSavedFlash } from '@/features/settings/SavedNotice'
import { haptic } from '@/lib/motion'
import {
  addLearnNote,
  deleteAllLearnNotes,
  removeLearnNote,
  updateLearnNote,
  useLearnNotes,
} from '@/lib/repos/learnings'
import { useNotebooks } from '@/lib/repos/notebooks'
import { useThreads } from '@/lib/repos/threads'
import { LearnBoard } from './LearnBoard'

export type LearnManagerProps = {
  className?: string
}

export function LearnManager({ className }: LearnManagerProps) {
  const notes = useLearnNotes()
  const notebooks = useNotebooks()
  const threads = useThreads()
  const flash = useSavedFlash()
  const manager = copy.settings.learnings.manager

  const folderNames = useMemo(
    () => Object.fromEntries(notebooks.map((folder) => [folder.id, folder.name])),
    [notebooks],
  )
  const threadTitles = useMemo(
    () =>
      Object.fromEntries(
        threads.map((thread) => [
          thread.id,
          thread.title.trim() || copy.empty.loading.titlePending,
        ]),
      ),
    [threads],
  )

  const handleAdd = async (input: {
    text: string
    kind: MemoryKind
  }): Promise<LearnNote | null> => {
    try {
      const item = await addLearnNote({
        text: input.text,
        kind: input.kind,
        scope: 'global',
        source: 'user',
      })
      if (!item) {
        toast.error(manager.addFailed)
        return null
      }
      flash()
      haptic('tap')
      toast.success(manager.addDone)
      return item
    } catch {
      return null
    }
  }

  const handleUpdateText = async (id: string, text: string): Promise<LearnNote | null> => {
    const next = await updateLearnNote(id, { text })
    if (!next) {
      toast.error(manager.updateFailed)
      return null
    }
    flash()
    return next
  }

  const handleTogglePin = async (note: LearnNote): Promise<LearnNote | null> => {
    const next = await updateLearnNote(note.id, { pinned: !note.pinned })
    if (!next) {
      toast.error(manager.pinFailed)
      return null
    }
    flash()
    return next
  }

  const handleDelete = async (note: LearnNote): Promise<boolean> => {
    const ok = await removeLearnNote(note.id)
    if (!ok) {
      toast.error(manager.deleteFailed)
      return false
    }
    toast.success(manager.deleted)
    return true
  }

  const handleWipe = async (): Promise<number | null> => {
    try {
      const count = await deleteAllLearnNotes()
      if (count === null) {
        toast.error(manager.wipeFailed)
        return null
      }
      flash()
      toast.success(manager.wiped)
      return count
    } catch {
      toast.error(manager.wipeFailed)
      return null
    }
  }

  return (
    <LearnBoard
      notes={notes}
      folderNames={folderNames}
      threadTitles={threadTitles}
      onAdd={handleAdd}
      onUpdateText={handleUpdateText}
      onTogglePin={handleTogglePin}
      onDelete={handleDelete}
      onWipe={handleWipe}
      className={className}
    />
  )
}
