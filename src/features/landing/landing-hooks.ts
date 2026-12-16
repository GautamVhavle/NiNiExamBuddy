import { useCallback, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { useMotionPrefs } from '@/lib/motion'

/** Tracks a white spotlight position inside cards for a tactile hover sheen. */
export function useSpotlight<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null)
  const onPointerMove = useCallback((event: ReactPointerEvent<T>) => {
    if (event.pointerType !== 'mouse') return
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    el.style.setProperty('--ld-mx', `${Math.round(event.clientX - rect.left)}px`)
    el.style.setProperty('--ld-my', `${Math.round(event.clientY - rect.top)}px`)
  }, [])
  return { ref, onPointerMove }
}

/** Gentle pointer tilt for the demo frame and poster. Mouse only. */
export function useTilt<T extends HTMLElement = HTMLDivElement>(maxDeg = 1.3) {
  const ref = useRef<T>(null)
  const { reduced } = useMotionPrefs()

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<T>) => {
      if (reduced || event.pointerType !== 'mouse') return
      const el = ref.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const x = (event.clientX - rect.left) / rect.width - 0.5
      const y = (event.clientY - rect.top) / rect.height - 0.5
      el.style.setProperty('--ld-tilt-x', `${(-y * maxDeg * 2).toFixed(2)}deg`)
      el.style.setProperty('--ld-tilt-y', `${(x * maxDeg * 2).toFixed(2)}deg`)
    },
    [maxDeg, reduced],
  )

  const onPointerLeave = useCallback(() => {
    const el = ref.current
    if (!el) return
    el.style.setProperty('--ld-tilt-x', '0deg')
    el.style.setProperty('--ld-tilt-y', '0deg')
  }, [])

  return { ref, onPointerMove, onPointerLeave }
}
