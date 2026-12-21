// src/features/chat/floating-note.ts: the one-note-at-a-time rule for the
// single floating area above the composer (docs/design-system.md §6, §7 Chat).
// IdleNudge holds the slot today and the ChaiBreak note (Phase 9) joins the
// same area: claim() succeeds only for the current owner, blocked / isBlocked
// tell a note to hold or defer, and release() clears only its own claim.
import { createContext, useCallback, useContext } from 'react'

export type FloatingNoteId = 'idle-nudge' | 'chai-break'

export type FloatingNoteSlotValue = {
  active: FloatingNoteId | null
  claim: (id: FloatingNoteId) => boolean
  release: (id: FloatingNoteId) => void
  /** Synchronous check for timers: true while another note owns the slot. */
  isHeldByOther: (id: FloatingNoteId) => boolean
}

export const DETACHED_FLOATING_NOTE_SLOT: FloatingNoteSlotValue = {
  active: null,
  claim: () => true,
  release: () => undefined,
  isHeldByOther: () => false,
}

export const FloatingNoteContext = createContext<FloatingNoteSlotValue>(
  DETACHED_FLOATING_NOTE_SLOT,
)

export type UseFloatingNoteResult = {
  /** Note currently holding the slot, or null while it is free. */
  active: FloatingNoteId | null
  /** True while another note owns the slot: hold or defer this note. */
  blocked: boolean
  /** Take the slot for this note; false while another note owns it. */
  claim: () => boolean
  /** Give the slot back when this note hides or unmounts. */
  release: () => void
  /** Synchronous check for scheduled callbacks (same rule as `blocked`). */
  isBlocked: () => boolean
}

/** One note's handle on the shared floating slot above the composer. */
export function useFloatingNote(id: FloatingNoteId): UseFloatingNoteResult {
  const slot = useContext(FloatingNoteContext)
  const { claim: claimSlot, release: releaseSlot, isHeldByOther } = slot
  const claim = useCallback(() => claimSlot(id), [claimSlot, id])
  const release = useCallback(() => releaseSlot(id), [releaseSlot, id])
  const isBlocked = useCallback(() => isHeldByOther(id), [isHeldByOther, id])
  return {
    active: slot.active,
    blocked: slot.active !== null && slot.active !== id,
    claim,
    release,
    isBlocked,
  }
}
