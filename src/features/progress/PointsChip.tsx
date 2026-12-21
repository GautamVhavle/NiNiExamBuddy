// src/features/progress/PointsChip.tsx, sidebar header chip: pixel flame
// streak · pixel brain Dimaag Points. Counts up with a spring when points
// change, bumps the flame when the streak increments and pulses the brain when
// points grow (design-system §3). Hidden when gamification is off.
import { useEffect, useRef, useState } from 'react'
import { NavLink } from 'react-router'
import { animate, motion, useAnimationControls } from 'motion/react'
import { cn } from 'cn'
import { PixelGlyph } from '@/components/brand/PixelGlyph'
import { copy } from '@/copy'
import { ease, spring, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'
import { useProgress } from './record'

export type PointsChipPreview = { streak: number; totalPoints: number }

export type PointsChipProps = {
  /** Icon-rail layout (collapsed desktop sidebar). */
  collapsed?: boolean
  /** Small inline pill for the profile row (no full-width slot padding). */
  compact?: boolean
  onNavigate?: () => void
  /** Static preview for /dev/kitchen-sink; omitted → live `useProgress()`. */
  preview?: PointsChipPreview
  className?: string
}

export function PointsChip({
  collapsed = false,
  compact = false,
  onNavigate,
  preview,
  className,
}: PointsChipProps) {
  const live = useProgress()
  const gamification = useSettings((state) => state.gamification)
  const { reduced } = useMotionPrefs()
  const streak = preview?.streak ?? live.streak
  const totalPoints = preview?.totalPoints ?? live.totalPoints

  const [displayPoints, setDisplayPoints] = useState(totalPoints)
  const previousPointsRef = useRef(totalPoints)
  const previousStreakRef = useRef(streak)
  const flameControls = useAnimationControls()
  const brainControls = useAnimationControls()
  const flamePulsedRef = useRef(false)

  // Count-up spring on the points number (spring on number, reduced → snap).
  // While reduced, `shownPoints` reads `totalPoints` directly; the ref keeps
  // the last animated value so toggling reduced off resumes from the right place.
  useEffect(() => {
    if (reduced) return
    const from = previousPointsRef.current
    previousPointsRef.current = totalPoints
    if (from === totalPoints) return
    if (totalPoints > from) {
      void brainControls.start({
        scale: [1, 1.28, 1],
        transition: spring.bouncy,
      })
    }
    const controls = animate(from, totalPoints, {
      ...spring.snappy,
      onUpdate: (value) => setDisplayPoints(Math.round(value)),
      onComplete: () => setDisplayPoints(totalPoints),
    })
    return () => controls.stop()
  }, [totalPoints, reduced, brainControls])

  // Flame bumps when the streak increments; a short 3-cycle pulse on first
  // render (design-system §3 rule 8: loops stop after 3 cycles).
  useEffect(() => {
    const previous = previousStreakRef.current
    previousStreakRef.current = streak
    if (reduced) {
      flamePulsedRef.current = true
      return
    }
    if (streak > previous) {
      flamePulsedRef.current = true
      void flameControls.start({
        scale: [1, 1.35, 1],
        rotate: [0, -8, 0],
        transition: spring.bouncy,
      })
      return
    }
    if (!flamePulsedRef.current && streak > 0) {
      flamePulsedRef.current = true
      void flameControls.start({
        scale: [1, 1.1, 1],
        transition: { duration: 1.1, repeat: 2, ease: ease.inOut },
      })
    }
  }, [streak, reduced, flameControls])

  if (!gamification && !preview) return null

  const shownPoints = reduced ? totalPoints : displayPoints
  const aria = copy.progress.chipAria
    .replace('{streak}', String(streak))
    .replace('{points}', String(totalPoints))

  const iconRail = collapsed && !compact
  const linkClassName = compact
    ? cn(
        'sidebar-row flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-sidebar-border bg-sidebar-accent/45 px-2.5 font-hand text-xs font-bold whitespace-nowrap text-sidebar-foreground transition-colors outline-none hover:bg-sidebar-accent focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-sidebar-ring',
        className,
      )
    : cn(
        'flex min-h-11 min-w-11 w-full items-center justify-center rounded-lg border border-sidebar-border bg-sidebar-accent/45 px-2 py-1 font-hand font-bold whitespace-nowrap text-sidebar-foreground transition-colors outline-none hover:bg-sidebar-accent focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-sidebar-ring',
        collapsed ? 'flex-col gap-1 text-xs leading-tight' : 'gap-2 text-sm',
        className,
      )

  return (
    <div
      data-slot="points-chip-slot"
      className={
        compact
          ? 'flex min-w-0 items-center justify-center'
          : 'flex min-h-11 min-w-0 items-center justify-center px-2 group-data-[collapsible=icon]:px-0'
      }
    >
      <NavLink
        to="/progress"
        onClick={onNavigate}
        aria-label={aria}
        title={copy.progress.pointsTooltip}
        data-slot="points-chip"
        data-streak={streak}
        data-points={totalPoints}
        data-collapsed={collapsed ? 'true' : undefined}
        className={linkClassName}
      >
        {iconRail ? (
          <>
            <span aria-hidden="true" className="inline-flex items-center gap-1">
              <motion.span animate={flameControls} className="inline-flex shrink-0">
                <PixelGlyph glyph="flame" size={18} active={streak > 0} />
              </motion.span>
              <span
                className="inline-block min-w-[2ch] text-center tabular-nums"
                data-slot="streak-value"
              >
                {streak}
              </span>
            </span>
            <span aria-hidden="true" className="inline-flex items-center gap-1">
              <motion.span animate={brainControls} className="inline-flex shrink-0">
                <PixelGlyph glyph="brain" size={18} active={totalPoints > 0} />
              </motion.span>
              <span
                className="inline-block min-w-[2ch] text-center tabular-nums"
                data-slot="points-value"
              >
                {shownPoints}
              </span>
            </span>
          </>
        ) : (
          <span
            aria-hidden="true"
            className="inline-flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <span className="inline-flex items-center gap-1">
              <motion.span animate={flameControls} className="inline-flex shrink-0">
                <PixelGlyph glyph="flame" size={18} active={streak > 0} />
              </motion.span>
              <span
                className="inline-block min-w-[2ch] text-center tabular-nums"
                data-slot="streak-value"
              >
                {streak}
              </span>
            </span>
            <span className="text-sidebar-foreground/60">·</span>
            <span className="inline-flex items-center gap-1">
              <motion.span animate={brainControls} className="inline-flex shrink-0">
                <PixelGlyph glyph="brain" size={18} active={totalPoints > 0} />
              </motion.span>
              <span
                className="inline-block min-w-[2ch] text-center tabular-nums"
                data-slot="points-value"
              >
                {shownPoints}
              </span>
            </span>
          </span>
        )}
      </NavLink>
    </div>
  )
}

export default PointsChip
