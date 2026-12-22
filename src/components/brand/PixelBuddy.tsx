import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { createPixelBuddy, type PixelBuddyController } from '@/lib/pixel-buddies/engine'
import type {
  BuddyMood,
  BuddyReaction,
  PixelCharacterId,
} from '@/lib/pixel-buddies/types'
import { haptic, useMotionPrefs } from '@/lib/motion'

export type PixelBuddyHandle = {
  /** Plays a one-shot reaction (hop, wobble, nod, shake, dizzy, celebrate, blink). */
  react(kind: BuddyReaction): void
}

export type PixelBuddyProps = {
  /** Which original pixel character to render (study buddy or built-in persona). */
  body?: PixelCharacterId
  /** Mood drives expression and idle behaviour. */
  mood?: BuddyMood
  /** Square CSS size in px. Multiples of 32 keep the 32×32 grid exact. Ignored when fluid. */
  size?: number
  /** Follow a fine pointer with its eyes and lean in when curious. */
  track?: boolean
  /** Wander left/right in a small lane (kitchen-sink showcase). */
  roam?: boolean
  /** Issue one random reaction on mount (celebrating personalities, welcome). */
  fluid?: boolean
  /** Render as a button: taps poke the buddy (five quick taps make it dizzy). */
  tappable?: boolean
  /** Overrides the accessible label. */
  label?: string
  decorative?: boolean
  className?: string
  onReact?: (kind: BuddyReaction) => void
}

/**
 * Smooth 60 fps interactive pixel character (crisp 32×32 canvas, nearest
 * neighbour). Original art + engine live in `src/lib/pixel-buddies/`.
 */
export const PixelBuddy = forwardRef<PixelBuddyHandle, PixelBuddyProps>(function PixelBuddy(
  {
    body = 'chai',
    mood = 'idle',
    size = 96,
    track = true,
    roam = false,
    fluid = false,
    tappable = false,
    label,
    decorative = false,
    className,
    onReact,
  },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const controllerRef = useRef<PixelBuddyController | null>(null)
  const onReactRef = useRef(onReact)
  const { reduced } = useMotionPrefs()

  useEffect(() => {
    onReactRef.current = onReact
  }, [onReact])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const controller = createPixelBuddy({ canvas, body, mood, track, roam, reduced })
    controllerRef.current = controller
    return () => {
      controller.destroy()
      controllerRef.current = null
    }
    // Mount-only: prop changes are pushed to the controller by the sync effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    controllerRef.current?.setBody(body)
  }, [body])

  useEffect(() => {
    controllerRef.current?.setMood(mood)
  }, [mood])

  useEffect(() => {
    controllerRef.current?.setTrack(track)
  }, [track])

  useEffect(() => {
    controllerRef.current?.setRoam(roam)
  }, [roam])

  useEffect(() => {
    controllerRef.current?.setReduced(reduced)
  }, [reduced])

  useImperativeHandle(
    ref,
    () => ({
      react(kind: BuddyReaction) {
        controllerRef.current?.react(kind)
        onReactRef.current?.(kind)
      },
    }),
    [],
  )

  const name = copy.pixelBuddies.names[body]
  const defaultLabel = tappable
    ? copy.pixelBuddies.pokeLabel.replace('{name}', name)
    : copy.pixelBuddies.label.replace('{name}', name)
  const a11yLabel = label ?? defaultLabel
  const boxSize = tappable ? Math.max(44, size) : size
  const boxStyle = fluid ? undefined : { width: boxSize, height: boxSize }

  // The 16×16 sprite sits centred in a 32×32 grid with particle headroom, so
  // it is scaled about its own centre to fill ~80% of the frame like NiNi.
  const canvasEl = (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="block size-full origin-center [image-rendering:pixelated] [transform:scale(1.6)_translateY(-9.375%)]"
      style={boxStyle}
    />
  )

  if (tappable) {
    return (
      <button
        type="button"
        data-slot="pixel-buddy"
        data-buddy={body}
        data-mood={mood}
        aria-label={a11yLabel}
        onClick={() => {
          const controller = controllerRef.current
          if (!controller) return
          const kind = controller.poke()
          haptic('tap')
          onReactRef.current?.(kind)
        }}
        style={boxStyle}
        className={cn(
          'inline-grid shrink-0 cursor-pointer appearance-none place-items-center rounded-full border-0 bg-transparent p-0 align-middle leading-none outline-none',
          'motion-safe:transition-transform motion-safe:active:scale-95',
          'focus-visible:inset-ring-3 focus-visible:inset-ring-ring',
          fluid && 'size-full',
          className,
        )}
      >
        {canvasEl}
      </button>
    )
  }

  return (
    <span
      data-slot="pixel-buddy"
      data-buddy={body}
      data-mood={mood}
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : a11yLabel}
      style={boxStyle}
      className={cn('inline-block shrink-0 align-middle leading-none', fluid && 'size-full', className)}
    >
      {canvasEl}
    </span>
  )
})
