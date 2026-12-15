// src/hooks/use-after-route-paint.ts — waits until a route's main surface is
// in the DOM and one animation frame has passed, so shell chrome (sidebar,
// banners) never competes with the route's first paint.
import { useEffect, useState } from 'react'

const ROUTE_SURFACES =
  '[data-slot="chat-view"],[data-slot="page-shell"],[data-slot="onboarding-flow"],[data-slot="route-error"],[data-slot="kitchen-sink"],[data-slot="empty-state"]'

// Bounded fallback: if a route never paints a known surface (e.g. an unknown
// path or a future state), mount shell chrome anyway and stop polling.
const FALLBACK_MS = 1_500

export function useAfterRoutePaint(): boolean {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (ready) return
    let cancelled = false
    let frame = 0
    let timeout = 0
    const settle = () => {
      if (cancelled) return
      cancelled = true
      window.clearTimeout(timeout)
      window.cancelAnimationFrame(frame)
      setReady(true)
    }
    const poll = () => {
      if (cancelled) return
      if (document.querySelector(ROUTE_SURFACES)) {
        frame = window.requestAnimationFrame(settle)
        return
      }
      frame = window.requestAnimationFrame(poll)
    }
    frame = window.requestAnimationFrame(poll)
    timeout = window.setTimeout(settle, FALLBACK_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timeout)
      window.cancelAnimationFrame(frame)
    }
  }, [ready])

  return ready
}
