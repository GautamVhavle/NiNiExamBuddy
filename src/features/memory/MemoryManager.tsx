// MemoryManager.tsx, transparent long-term memory editor (Task 8.3, sticky-note
// board in Task 10.3, Settings › Yaadein, docs/ai-engineering §6.2/§6.6). Owns
// persistence (Dexie repos, toasts, saved tick, haptic) and renders the
// presentational board in `memory-board.tsx`. Live via `useMemories()`.
import { toast } from 'sonner'
import type { MemoryItem, MemoryKind } from '@shared/types'
import { copy } from '@/copy'
import { useSavedFlash } from '@/features/settings/SavedNotice'
import { haptic } from '@/lib/motion'
import {
  addMemory,
  deleteAllMemories,
  removeMemory,
  updateMemory,
  useMemories,
} from '@/lib/repos/memories'
import { MemoryBoard } from './memory-board'

export { MEMORY_KIND_ORDER } from './kinds'

export type MemoryManagerProps = {
  className?: string
}

export function MemoryManager({ className }: MemoryManagerProps) {
  const memories = useMemories()
  const flash = useSavedFlash()
  const manager = copy.settings.memory.manager

  const handleAdd = async (input: {
    text: string
    kind: MemoryKind
  }): Promise<MemoryItem | null> => {
    try {
      const item = await addMemory({ text: input.text, kind: input.kind, source: 'user' })
      flash()
      haptic('tap')
      toast.success(manager.addDone)
      return item
    } catch {
      return null
    }
  }

  const handleUpdateText = async (id: string, text: string): Promise<MemoryItem | null> => {
    const next = await updateMemory(id, { text })
    if (!next) {
      toast.error(manager.updateFailed)
      return null
    }
    flash()
    return next
  }

  const handleTogglePin = async (item: MemoryItem): Promise<MemoryItem | null> => {
    const next = await updateMemory(item.id, { pinned: !item.pinned })
    if (!next) {
      toast.error(manager.pinFailed)
      return null
    }
    flash()
    return next
  }

  const handleDelete = async (item: MemoryItem): Promise<boolean> => {
    const ok = await removeMemory(item.id)
    if (!ok) {
      toast.error(manager.deleteFailed)
      return false
    }
    toast.success(manager.deleted)
    return true
  }

  const handleWipe = async (): Promise<number | null> => {
    try {
      const count = await deleteAllMemories()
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
    <MemoryBoard
      memories={memories}
      onAdd={handleAdd}
      onUpdateText={handleUpdateText}
      onTogglePin={handleTogglePin}
      onDelete={handleDelete}
      onWipe={handleWipe}
      className={className}
    />
  )
}
