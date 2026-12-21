import { useEffect } from 'react'
import type { RefObject } from 'react'

type ElementRef = RefObject<HTMLElement | null>

const EDGE_EPSILON = 1

/** Writes `data-scrolled` only when the state flips, no React renders. */
function writeScrolled(target: HTMLElement, scrolled: boolean): void {
  target.toggleAttribute('data-scrolled', scrolled)
}

/**
 * Passive, rAF-throttled fallback: one `scrollTop` read per frame, no layout
 * reads for size, cleanup removes the listener and the flag.
 */
function attachPassiveFlag(scroller: HTMLElement, target: HTMLElement): () => void {
  let frame = 0
  const update = () => {
    frame = 0
    writeScrolled(target, scroller.scrollTop > EDGE_EPSILON)
  }
  const schedule = () => {
    if (frame) return
    frame = requestAnimationFrame(update)
  }

  update()
  scroller.addEventListener('scroll', schedule, { passive: true })
  let resizeObserver: ResizeObserver | null = null
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(schedule)
    resizeObserver.observe(scroller)
    const content = scroller.firstElementChild
    if (content) resizeObserver.observe(content)
  }

  return () => {
    if (frame) cancelAnimationFrame(frame)
    scroller.removeEventListener('scroll', schedule)
    resizeObserver?.disconnect()
    target.removeAttribute('data-scrolled')
  }
}

/**
 * Scroll-aware sticky header flag for a scroll container PageShell owns.
 * A 1 px sentinel sits at the top of the scroll content; when it leaves the
 * scrollport the IntersectionObserver sets `data-scrolled` on the scroll
 * container (or `targetRef`). No scroll listener and no per-frame layout
 * reads. Falls back to a passive rAF listener only where IntersectionObserver
 * is unavailable.
 */
export function useScrollSentinelFlag(
  scrollRef: ElementRef,
  sentinelRef: ElementRef,
  targetRef?: ElementRef,
): void {
  useEffect(() => {
    const scroller = scrollRef.current
    const sentinel = sentinelRef.current
    if (!scroller || !sentinel) return
    const target = targetRef?.current ?? scroller

    if (typeof IntersectionObserver !== 'function') {
      return attachPassiveFlag(scroller, target)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1]
        if (!entry) return
        writeScrolled(target, !entry.isIntersecting)
      },
      { root: scroller, threshold: 0 },
    )
    observer.observe(sentinel)

    return () => {
      observer.disconnect()
      target.removeAttribute('data-scrolled')
    }
  }, [scrollRef, sentinelRef, targetRef])
}

/**
 * Passive fallback for a scroll container owned by another component (the AI
 * Elements message viewport): resolves it under `rootRef` and mirrors its
 * scrolled state onto `data-scrolled` (on the viewport by default) so the
 * sticky chat header can reveal the same hairline/shadow as PageShell.
 */
export function useScrollChildFlag(
  rootRef: ElementRef,
  selector: string,
  targetRef?: ElementRef,
): void {
  useEffect(() => {
    const scroller = rootRef.current?.querySelector<HTMLElement>(selector) ?? null
    if (!scroller) return
    return attachPassiveFlag(scroller, targetRef?.current ?? scroller)
  }, [rootRef, selector, targetRef])
}
