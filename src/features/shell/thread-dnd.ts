// src/features/shell/thread-dnd.ts, tiny helpers for dragging chat rows onto
// folders with native HTML5 drag and drop (desktop mouse only).
import { useEffect, useState } from 'react'
import type { DragEvent as ReactDragEvent } from 'react'

/** Custom MIME so only our chat rows can be dropped on folders. */
export const THREAD_DRAG_MIME = 'application/x-nini-thread'

/** Cursor cue for fine-pointer chat rows that can be dragged onto a folder. */
export const THREAD_DRAG_CURSOR_CLASS = 'cursor-grab active:cursor-grabbing'

const FINE_POINTER_QUERY = '(pointer: fine)'

const finePointerSnapshot = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia(FINE_POINTER_QUERY).matches
}

/** True on devices with a precise mouse/trackpad pointer (not touch). */
export function useFinePointer(): boolean {
  const [fine, setFine] = useState(finePointerSnapshot)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const media = window.matchMedia(FINE_POINTER_QUERY)
    const onChange = () => setFine(media.matches)
    media.addEventListener('change', onChange)
    onChange()
    return () => media.removeEventListener('change', onChange)
  }, [])
  return fine
}

/** Whether a drag event carries one of our chat rows. */
export function isThreadDrag(event: ReactDragEvent<HTMLElement>): boolean {
  const types = event.dataTransfer?.types
  if (!types) return false
  return Array.from(types).includes(THREAD_DRAG_MIME)
}
