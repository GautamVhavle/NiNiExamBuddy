// src/hooks/use-after-paint.ts — true only after the browser has had a chance
// to paint the first frame. Used to defer non-critical lazy chunks so they
// don't compete with the first chat paint on slow networks.
import { useEffect, useState } from 'react'

export function useAfterPaint(): boolean {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (ready) return
    let second = 0
    const first = window.requestAnimationFrame(() => {
      second = window.requestAnimationFrame(() => setReady(true))
    })
    return () => {
      window.cancelAnimationFrame(first)
      window.cancelAnimationFrame(second)
    }
  }, [ready])

  return ready
}
