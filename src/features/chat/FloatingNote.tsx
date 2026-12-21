// src/features/chat/FloatingNote.tsx: the provider and the single positioned
// floating-note area above the composer (docs/design-system.md §6, §7 Chat).
// ChatView mounts one FloatingNoteArea in its composer bar; IdleNudge renders
// there today and the ChaiBreak note (Phase 9) mounts in the same area. The
// slot rules and useFloatingNote live in ./floating-note.
import { useCallback, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { cn } from 'cn'
import {
  FloatingNoteContext,
  type FloatingNoteId,
  type FloatingNoteSlotValue,
} from './floating-note'

/** Owns the one-note-at-a-time rule for the floating area above the composer. */
export function FloatingNoteProvider({ children }: { children: ReactNode }) {
  const activeRef = useRef<FloatingNoteId | null>(null)
  const [active, setActive] = useState<FloatingNoteId | null>(null)

  const claim = useCallback((id: FloatingNoteId): boolean => {
    const current = activeRef.current
    if (current !== null && current !== id) return false
    if (current === id) return true
    activeRef.current = id
    setActive(id)
    return true
  }, [])

  const release = useCallback((id: FloatingNoteId): void => {
    if (activeRef.current !== id) return
    activeRef.current = null
    setActive((current) => (current === id ? null : current))
  }, [])

  const isHeldByOther = useCallback((id: FloatingNoteId): boolean => {
    return activeRef.current !== null && activeRef.current !== id
  }, [])

  const value = useMemo<FloatingNoteSlotValue>(
    () => ({ active, claim, release, isHeldByOther }),
    [active, claim, release, isHeldByOther],
  )

  return <FloatingNoteContext.Provider value={value}>{children}</FloatingNoteContext.Provider>
}

export type FloatingNoteAreaProps = {
  children?: ReactNode
  className?: string
}

/**
 * The only positioned floating-note area above the composer. Mount exactly
 * once in ChatView's composer bar; the notes inside decide which one renders.
 */
export function FloatingNoteArea({ children, className }: FloatingNoteAreaProps) {
  return (
    <div
      data-slot="floating-note-area"
      className={cn(
        'pointer-events-none absolute inset-x-4 bottom-full z-nudge mx-auto mb-2 max-w-(--chat-width) min-w-0 sm:inset-x-6',
        className,
      )}
    >
      {children}
    </div>
  )
}
