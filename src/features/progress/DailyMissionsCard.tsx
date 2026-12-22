import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CheckCheckIcon, CheckIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { POINTS } from '@shared/progress'
import { cn } from 'cn'
import { PixelGlyph } from '@/components/brand/PixelGlyph'
import { copy } from '@/copy'
import { celebrate } from '@/lib/celebrate'
import { duration, ease, spring, useMotionPrefs } from '@/lib/motion'
import type { DailyMissionState } from './record'

export type DailyMissionsCardProps = {
  state: DailyMissionState
  className?: string
}

type MissionId = DailyMissionState['missions'][number]['id']

type MissionSnapshot = {
  day: string
  done: Record<MissionId, boolean>
  allDone: boolean
}

/**
 * Today's three small wins (one doubt, one "Samajh aa gaya" stamp, one
 * correct quiz answer) with a one-time Dimaag Points bonus. Pure presentation
 * so the kitchen sink can preview every state.
 *
 * Live feedback: a mission that flips to done while this card is mounted gets
 * a checked stamp pop and the all-done ribbon fires one `celebrate('win', ...)`.
 * Already-done missions on mount stay still (historical loads never animate or
 * celebrate). Haptics stay with `announceProgress`, so the bonus is never
 * felt twice.
 */
export function DailyMissionsCard({ state, className }: DailyMissionsCardProps) {
  const { reduced } = useMotionPrefs()
  const { missions, completed, total, allDone, bonusClaimed } = state
  const bonus = String(POINTS.dailyMissionBonus)

  const [stamped, setStamped] = useState<{ day: string; ids: readonly MissionId[] }>(() => ({
    day: state.day,
    ids: [],
  }))
  const [liveRibbonDay, setLiveRibbonDay] = useState<string | null>(null)
  const previousRef = useRef<MissionSnapshot | null>(null)
  const liveCompletionRef = useRef(false)
  const celebratedDayRef = useRef<string | null>(null)

  // Detect transitions before paint so a live tick mounts directly in its
  // animated state (no static frame). The first render only records the
  // snapshot, so historical mounts never animate.
  useLayoutEffect(() => {
    const done = Object.fromEntries(
      state.missions.map((mission) => [mission.id, mission.done]),
    ) as Record<MissionId, boolean>
    const previous = previousRef.current
    previousRef.current = { day: state.day, done, allDone: state.allDone }

    if (!previous) return
    if (previous.day !== state.day) {
      setStamped({ day: state.day, ids: [] })
      setLiveRibbonDay(null)
      liveCompletionRef.current = false
      celebratedDayRef.current = null
      return
    }

    const newlyDone = state.missions
      .filter((mission) => mission.done && !previous.done[mission.id])
      .map((mission) => mission.id)
    if (newlyDone.length > 0) {
      setStamped((current) => {
        const base = current.day === state.day ? current.ids : []
        return { day: state.day, ids: [...new Set([...base, ...newlyDone])] }
      })
    }

    if (!state.allDone) {
      liveCompletionRef.current = false
      celebratedDayRef.current = null
      setLiveRibbonDay(null)
      return
    }
    if (!previous.allDone) liveCompletionRef.current = true
    if (!state.bonusClaimed || !liveCompletionRef.current) return
    setLiveRibbonDay(state.day)
  }, [state])

  const liveRibbon = liveRibbonDay === state.day
  useEffect(() => {
    if (!liveRibbon) return
    if (celebratedDayRef.current === state.day) return
    celebratedDayRef.current = state.day
    celebrate('win', { reduced })
  }, [liveRibbon, reduced, state.day])

  const stampedIds = stamped.day === state.day ? stamped.ids : []
  const showRibbon = allDone && bonusClaimed

  return (
    <article
      data-slot="daily-missions-card"
      data-complete={allDone ? 'true' : undefined}
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-xl border-2 bg-paper px-4 py-4 text-foreground shadow-ink',
        allDone ? 'border-success/70' : 'border-foreground/80',
        className,
      )}
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <PixelGlyph glyph="brain" size={30} active={completed > 0} className="mt-0.5" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <h3 className="min-w-0 font-display text-lg leading-tight wrap-break-word">
              {copy.progress.dailyMissionsTitle}
            </h3>
            <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {copy.progress.dailyMissionsDescription}
            </p>
          </div>
        </div>
        <span
          data-slot="daily-missions-count"
          className="shrink-0 rounded-full border border-foreground/70 bg-background/70 px-2.5 py-1 font-display text-xs leading-none tabular-nums"
        >
          {copy.progress.dailyMissionsProgress
            .replace('{done}', String(completed))
            .replace('{total}', String(total))}
        </span>
      </div>

      <ul className="grid min-w-0 gap-2 sm:grid-cols-3">
        {missions.map((mission, index) => {
          const meta = copy.progress.dailyMissions[mission.id]
          const stampedNow = stampedIds.includes(mission.id)
          return (
            <li
              key={mission.id}
              data-slot="daily-mission"
              data-mission={mission.id}
              data-done={mission.done ? 'true' : undefined}
              className={cn(
                'flex min-w-0 items-start gap-2 rounded-lg border px-2.5 py-2.5',
                mission.done ? 'border-success/60 bg-accent/50' : 'border-border bg-background/40',
              )}
            >
              <span className="relative mt-0.5 inline-flex size-6 shrink-0 items-center justify-center">
                {mission.done ? (
                  <>
                    {stampedNow && !reduced ? (
                      <motion.span
                        aria-hidden="true"
                        data-slot="daily-mission-ink"
                        className="pointer-events-none absolute inset-0 rounded-full border-2 border-success/60"
                        initial={{ opacity: 0.6, scale: 0.85 }}
                        animate={{ opacity: 0, scale: 1.6 }}
                        transition={{ duration: duration.slow, ease: ease.out }}
                      />
                    ) : null}
                    <motion.span
                      aria-hidden="true"
                      data-slot="daily-mission-tick"
                      data-live={stampedNow ? 'true' : undefined}
                      className="flex size-6 items-center justify-center rounded-full border-2 border-success bg-success text-paper"
                      initial={
                        stampedNow
                          ? reduced
                            ? { opacity: 0 }
                            : { opacity: 0, scale: 0.9, rotate: -8 }
                          : false
                      }
                      animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, rotate: 0 }}
                      transition={
                        reduced ? { duration: duration.fast, ease: ease.out } : spring.snappy
                      }
                    >
                      <CheckIcon className="size-3.5" strokeWidth={3} />
                    </motion.span>
                  </>
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex size-6 items-center justify-center rounded-full border-2 border-foreground/35 bg-paper font-display text-[0.65rem] leading-none text-muted-foreground"
                  >
                    {index + 1}
                  </span>
                )}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="min-w-0 font-sans text-sm leading-snug font-semibold wrap-break-word">
                  {meta.title}
                </span>
                <span className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
                  {meta.hint}
                </span>
                <span className="sr-only">
                  {mission.done
                    ? copy.progress.dailyMissionsDone
                    : copy.progress.dailyMissionsPending}
                </span>
              </span>
            </li>
          )
        })}
      </ul>

      {showRibbon ? (
        <motion.div
          data-slot="daily-missions-ribbon"
          data-live={liveRibbon ? 'true' : undefined}
          initial={
            liveRibbon
              ? reduced
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.95, y: 4 }
              : false
          }
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={reduced ? { duration: duration.fast, ease: ease.out } : spring.snappy}
          className="inline-flex w-fit max-w-full min-w-0 items-center gap-1.5 self-start rounded-md border-2 border-success/70 bg-hl-3 px-2.5 py-1 font-hand text-xs leading-tight font-bold text-hl-ink shadow-ink"
        >
          <CheckCheckIcon aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 wrap-break-word">{copy.progress.dailyMissionsRibbon}</span>
        </motion.div>
      ) : null}

      <p
        data-slot="daily-missions-reward"
        className={cn(
          'min-w-0 rounded-lg border px-3 py-2 font-hand text-xs leading-snug font-bold wrap-break-word',
          allDone && bonusClaimed
            ? 'border-success/60 bg-accent/50 text-foreground'
            : 'border-dashed border-border bg-background/40 text-muted-foreground',
        )}
      >
        {allDone && bonusClaimed
          ? copy.progress.dailyMissionsComplete.replace('{points}', bonus)
          : copy.progress.dailyMissionsReward.replace('{points}', bonus)}
      </p>
    </article>
  )
}
