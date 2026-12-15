// src/hooks/use-after-route-paint.ts — waits until a route's main surface is
// in the DOM and one animation frame has passed, so shell chrome (sidebar,
// banners) never competes with the route's first paint.
import { useEffect, useState } from 'react'

const ROUTE_SURFACES =
  '[data-slot="chat-view"],[data-slot="page-shell"],[data-slot="onboarding-flow"],[data-slot="route-error"],[data-slot="kitchen-sink"]'

export function useAfterRoutePaint(): boolean {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (ready) return
    let cancelled = false
    let frame = 0
    const poll = () => {
      if (cancelled) return
      if (document.querySelector(ROUTE_SURFACES)) {
        frame = window.requestAnimationFrame(() => {
          if (!cancelled) setReady(true)
        })
        return
      }
      frame = window.requestAnimationFrame(poll)
    }
    frame = window.requestAnimationFrame(poll)
    return () => {
      cancelled = true
      window.cancelAnimationFrame(frame)
    }
  }, [ready])

  return ready
}
