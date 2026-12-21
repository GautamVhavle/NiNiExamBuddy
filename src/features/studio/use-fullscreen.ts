// Fullscreen toggle for studio viewers. Uses the browser Fullscreen API on the
// document root (viewer dialogs are portaled into <body>, so the header stays
// reachable); browsers without it (iOS Safari) flip a CSS overlay flag instead.
import { useCallback, useEffect, useState } from 'react'

export type FullscreenControls = {
  /** Native fullscreen or the CSS fallback overlay is on. */
  active: boolean
  /** True when native fullscreen is unavailable and the CSS overlay is used. */
  pseudo: boolean
  toggle: () => void
}

export function useFullscreen(): FullscreenControls {
  const [native, setNative] = useState(false)
  const [pseudo, setPseudo] = useState(false)

  useEffect(() => {
    const sync = () => setNative(document.fullscreenElement === document.documentElement)
    sync()
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  // Closing the viewer while native fullscreen is on must not leave the app
  // stuck in fullscreen with no exit affordance.
  useEffect(() => {
    return () => {
      if (
        document.fullscreenElement === document.documentElement &&
        typeof document.exitFullscreen === 'function'
      ) {
        void document.exitFullscreen().catch(() => undefined)
      }
    }
  }, [])

  const toggle = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined)
      return
    }
    if (pseudo) {
      setPseudo(false)
      return
    }
    const root = document.documentElement
    if (typeof root.requestFullscreen !== 'function') {
      setPseudo(true)
      return
    }
    // A rejected request (for example an embedded browser that blocks it)
    // falls back to the fixed overlay instead of failing the action.
    void root.requestFullscreen().catch(() => {
      setPseudo(true)
    })
  }, [pseudo])

  return { active: native || pseudo, pseudo, toggle }
}
