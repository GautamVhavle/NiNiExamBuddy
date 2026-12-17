import { useEffect, useLayoutEffect, useRef } from 'react'
import { cn } from 'cn'
import { createPixelGlyph } from '@/lib/pixel-glyphs/engine'
import type { PixelGlyphController, PixelGlyphId } from '@/lib/pixel-glyphs/types'
import { useMotionPrefs } from '@/lib/motion'

export type PixelGlyphProps = {
  /** `flame` for streak, `brain` for Dimaag Points. */
  glyph: PixelGlyphId
  /** CSS size in px. Keep at least 16 px so the pixels stay readable. */
  size?: number
  /** Lit icons get full colour, embers/spark and faster motion; idle ones stay muted. */
  active?: boolean
  className?: string
}

/**
 * Live pixel-art glyphs for gamification (docs/design-system.md §7 Progress):
 * a flickering flame that rises with the streak and a pulsing brain for
 * Dimaag Points. Original 12×12 sprites, crisp nearest-neighbour canvas, one
 * shared clock, static frame under reduced motion. Decorative; the number next
 * to it carries the meaning.
 */
export function PixelGlyph({ glyph, size = 20, active = true, className }: PixelGlyphProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const controllerRef = useRef<PixelGlyphController | null>(null)
  const { reduced } = useMotionPrefs()

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const controller = createPixelGlyph({ canvas, glyph, active, reduced, size })
    controllerRef.current = controller
    return () => {
      controller.destroy()
      controllerRef.current = null
    }
    // Mount-only: prop changes are pushed to the controller by the sync effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    controllerRef.current?.setGlyph(glyph)
  }, [glyph])

  useEffect(() => {
    controllerRef.current?.setActive(active)
  }, [active])

  useEffect(() => {
    controllerRef.current?.setReduced(reduced)
  }, [reduced])

  return (
    <span
      aria-hidden="true"
      data-slot="pixel-glyph"
      data-glyph={glyph}
      data-active={active ? 'true' : 'false'}
      className={cn('inline-block shrink-0 align-middle leading-none', className)}
      style={{ width: size, height: size }}
    >
      <canvas ref={canvasRef} className="block size-full [image-rendering:pixelated]" />
    </span>
  )
}
