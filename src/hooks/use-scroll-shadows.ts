import { useCallback, useEffect, useState } from 'react'

const EDGE_EPSILON = 2

/**
 * Passive, rAF-throttled scroll shadow flagger for a scroll container.
 * Toggles `data-scrolled-top` / `data-scrolled-bottom` so CSS edge shadows can
 * fade in without reading layout every frame, then re-checks when the content
 * or viewport resizes. Returns a callback ref for the container.
 */
export function useScrollShadows<T extends HTMLElement>(
  enabled = true,
): (element: T | null) => void {
  const [node, setNode] = useState<T | null>(null)

  useEffect(() => {
    if (!enabled || !node) return

    let frame = 0
    const update = () => {
      frame = 0
      const max = node.scrollHeight - node.clientHeight
      const scrollable = max > EDGE_EPSILON
      node.toggleAttribute('data-scrolled-top', scrollable && node.scrollTop > EDGE_EPSILON)
      node.toggleAttribute(
        'data-scrolled-bottom',
        scrollable && node.scrollTop < max - EDGE_EPSILON,
      )
    }
    const schedule = () => {
      if (frame) return
      frame = requestAnimationFrame(update)
    }

    update()
    node.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })

    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(schedule)
      resizeObserver.observe(node)
    }
    let mutationObserver: MutationObserver | null = null
    if (typeof MutationObserver === 'function') {
      mutationObserver = new MutationObserver(schedule)
      mutationObserver.observe(node, { childList: true, subtree: true, characterData: true })
    }

    return () => {
      if (frame) cancelAnimationFrame(frame)
      node.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      resizeObserver?.disconnect()
      mutationObserver?.disconnect()
      node.removeAttribute('data-scrolled-top')
      node.removeAttribute('data-scrolled-bottom')
    }
  }, [enabled, node])

  return useCallback((element: T | null) => setNode(element), [])
}
