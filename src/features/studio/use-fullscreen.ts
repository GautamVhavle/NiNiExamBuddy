// Fullscreen toggle for studio viewers. Uses the browser Fullscreen API on the
// document root (viewer dialogs are portaled into <body>, so the header stays
// reachable); browsers without it (iOS Safari) flip a CSS overlay flag instead.
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { copy } from '@/copy'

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
    void root.requestFullscreen().catch(() => {
      setPseudo(true)
      toast.error(copy.studio.common.fullscreenFailed)
    })
  }, [pseudo])

  return { active: native || pseudo, pseudo, toggle }
}
