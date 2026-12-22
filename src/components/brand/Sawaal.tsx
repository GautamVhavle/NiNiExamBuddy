import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { haptic, useMotionPrefs } from '@/lib/motion'
import { createSawaal } from '@/lib/sawaal/engine'
import type { SawaalMood, SawaalReaction } from '@/lib/sawaal/types'

export type SawaalCharHandle = {
  /** Plays a one-shot reaction (poke, hop, wobble, nod, shake, dizzy, celebrate, blink). */
  react(kind: SawaalReaction): void
  /** Pokes Sawaal: five quick pokes make it dizzy. */
  poke(): SawaalReaction | null
}

export type SawaalCharProps = {
  mood?: SawaalMood
  /** Follow a fine pointer with its eyes and lean toward it. */
  track?: boolean
  className?: string
  onReact?: (kind: SawaalReaction) => void
}

/**
 * Sawaal's live pixel character (48×48 canvas, nearest-neighbour, shared
 * 60 fps clock). Fills its parent; art + engine live in `src/lib/sawaal/`.
 */
export const SawaalChar = forwardRef<SawaalCharHandle, SawaalCharProps>(function SawaalChar(
  { mood = 'idle', track = true, className, onReact },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const controllerRef = useRef<ReturnType<typeof createSawaal> | null>(null)
  const onReactRef = useRef(onReact)
  const { reduced } = useMotionPrefs()

  useEffect(() => {
    onReactRef.current = onReact
  }, [onReact])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const controller = createSawaal({ canvas, mood, track, reduced })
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
      react(kind: SawaalReaction) {
        controllerRef.current?.react(kind)
        onReactRef.current?.(kind)
      },
      poke() {
        const played = controllerRef.current?.poke() ?? null
        if (played) onReactRef.current?.(played)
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

const SIZE_CLASS: Record<NonNullable<SawaalProps['size']>, string> = {
  sm: 'size-8',
  default: 'size-11',
  lg: 'size-12',
  xl: 'size-16',
}

const FRAME_CLASS =
  'relative inline-flex shrink-0 items-center justify-center rounded-full bg-paper after:pointer-events-none after:absolute after:inset-0 after:rounded-full after:border after:border-foreground/30'

export type SawaalProps = {
  mood?: SawaalMood
  size?: 'sm' | 'default' | 'lg' | 'xl'
  /** Render as a button: taps poke Sawaal and play a reaction. */
  interactive?: boolean
  decorative?: boolean
  /** Overrides the accessible label. */
  label?: string
  track?: boolean
  className?: string
  onReact?: (kind: SawaalReaction) => void
}

/**
 * Sawaal's framed avatar: the faceless paper-sheet draft on the cast-sheet
 * create invitation. Safe in cards and previews; set `interactive` where the
 * wrapper does not already own the click.
 */
export function Sawaal({
  mood = 'idle',
  size = 'default',
  interactive = false,
  decorative = true,
  label,
  track = true,
  className,
  onReact,
}: SawaalProps) {
  const charRef = useRef<SawaalCharHandle>(null)

  if (interactive) {
    return (
      <button
        type="button"
        data-slot="sawaal"
        data-mood={mood}
        aria-label={label ?? copy.sawaal.pokeLabel}
        onClick={() => {
          charRef.current?.poke()
          haptic('tap')
        }}
        className={cn(
          FRAME_CLASS,
          SIZE_CLASS[size],
          'cursor-pointer appearance-none border-0 p-0 leading-none outline-none',
          'motion-safe:transition-transform motion-safe:active:scale-95',
          'focus-visible:inset-ring-2 focus-visible:inset-ring-ring',
          className,
        )}
      >
        <SawaalChar
          ref={charRef}
          mood={mood}
          track={track}
          onReact={onReact}
          className="pointer-events-none"
        />
      </button>
    )
  }

  return (
    <span
      data-slot="sawaal"
      data-mood={mood}
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : (label ?? copy.sawaal.label)}
      className={cn(FRAME_CLASS, SIZE_CLASS[size], className)}
    >
      <SawaalChar ref={charRef} mood={mood} track={track} onReact={onReact} />
    </span>
  )
}
