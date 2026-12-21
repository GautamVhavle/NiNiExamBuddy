import { useEffect, type RefObject } from 'react'

/** Software keyboards are at least ~200 px tall; browser chrome settle shifts are below this. */
const KEYBOARD_OVERLAP_THRESHOLD = 120

/**
 * Keeps the shell framed to the visible viewport while a software keyboard
 * overlaps the layout viewport. Android Chrome resizes the layout viewport via
 * `interactive-widget=resizes-content` (no overlap, so this is a no-op); on
 * iOS Safari the visual viewport shrinks instead, so the shell is pinned to its
 * height and offset and the chat composer stays above the keyboard. Cleans up
 * on unmount and when the keyboard/zoom closes; instant, no transition.
 */
export function useVisualViewportFrame(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const node = ref.current
    if (!node || typeof window === 'undefined') return
    const viewport = window.visualViewport
    if (!viewport) return

    let frame = 0

    const reset = () => {
      node.style.removeProperty('position')
      node.style.removeProperty('top')
      node.style.removeProperty('left')
      node.style.removeProperty('right')
      node.style.removeProperty('height')
      delete node.dataset.keyboardOpen
    }

    const apply = () => {
      frame = 0
      const overlap = window.innerHeight - viewport.height
      const keyboardOpen = viewport.scale === 1 && overlap > KEYBOARD_OVERLAP_THRESHOLD
      if (!keyboardOpen) {
        reset()
        return
      }
      node.style.position = 'fixed'
      node.style.left = '0'
      node.style.right = '0'
      node.style.top = `${Math.max(0, Math.round(viewport.offsetTop))}px`
      node.style.height = `${Math.round(viewport.height)}px`
      node.dataset.keyboardOpen = 'true'
    }

    const schedule = () => {
      if (frame !== 0) return
      frame = window.requestAnimationFrame(apply)
    }

    apply()
    viewport.addEventListener('resize', schedule)
    viewport.addEventListener('scroll', schedule)
    window.addEventListener('resize', schedule)
    return () => {
      if (frame !== 0) window.cancelAnimationFrame(frame)
      viewport.removeEventListener('resize', schedule)
      viewport.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      reset()
    }
  }, [ref])
}
