import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { cn } from 'cn'
import { createNiniCat } from '@/lib/nini-cat/engine'
import type { CatMood, CatTrick, NiniCatController } from '@/lib/nini-cat/types'
import { useMotionPrefs } from '@/lib/motion'

export type NiniCatHandle = {
  /** Plays a specific trick, or the next one from the shuffled deck. */
  trick(kind?: CatTrick): CatTrick | null
  /** Pointer activation: poke a prop on the canvas, or play the next trick. */
  interact(clientX?: number, clientY?: number): CatTrick | null
}

export type NiniCatProps = {
  mood?: CatMood
  /** Follow a fine pointer with eyes and head tilt. */
  track?: boolean
  className?: string
  onTrick?: (trick: CatTrick) => void
}

/**
 * NiNi's interactive pixel cat face (40×40 canvas, nearest-neighbour, shared
 * 60 fps clock). Fills its parent; original art + engine live in
 * `src/lib/nini-cat/`.
 */
export const NiniCat = forwardRef<NiniCatHandle, NiniCatProps>(function NiniCat(
  { mood = 'idle', track = true, className, onTrick },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const controllerRef = useRef<NiniCatController | null>(null)
  const onTrickRef = useRef(onTrick)
  const { reduced } = useMotionPrefs()

  useEffect(() => {
    onTrickRef.current = onTrick
  }, [onTrick])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const controller = createNiniCat({ canvas, mood, track, reduced })
    controllerRef.current = controller
    return () => {
      controller.destroy()
      controllerRef.current = null
    }
    // Mount-only: prop changes are pushed to the controller by the sync effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    controllerRef.current?.setMood(mood)
  }, [mood])

  useEffect(() => {
    controllerRef.current?.setTrack(track)
  }, [track])

  useEffect(() => {
    controllerRef.current?.setReduced(reduced)
  }, [reduced])

  useImperativeHandle(
    ref,
    () => ({
      trick(kind?: CatTrick) {
        const played = controllerRef.current?.trick(kind) ?? null
        if (played) onTrickRef.current?.(played)
        return played
      },
      interact(clientX?: number, clientY?: number) {
        const played = controllerRef.current?.interact(clientX, clientY) ?? null
        if (played) onTrickRef.current?.(played)
        return played
      },
    }),
    [],
  )

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn('block size-full [image-rendering:pixelated]', className)}
    />
  )
})
