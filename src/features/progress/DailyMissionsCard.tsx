import { CheckIcon } from 'lucide-react'
import { POINTS } from '@shared/progress'
import { cn } from 'cn'
import { PixelGlyph } from '@/components/brand/PixelGlyph'
import { copy } from '@/copy'
import type { DailyMissionState } from './record'

export type DailyMissionsCardProps = {
  state: DailyMissionState
  className?: string
}

/**
 * Today's three small wins (one doubt, one "Samajh aa gaya" stamp, one
 * correct quiz answer) with a one-time Dimaag Points bonus. Pure presentation
 * so the kitchen sink can preview every state.
 */
export function DailyMissionsCard({ state, className }: DailyMissionsCardProps) {
  const { missions, completed, total, allDone, bonusClaimed } = state
  const bonus = String(POINTS.dailyMissionBonus)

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
          return (
            <li
              key={mission.id}
              data-slot="daily-mission"
              data-mission={mission.id}
              data-done={mission.done ? 'true' : undefined}
              className={cn(
                'flex min-w-0 items-start gap-2 rounded-lg border px-2.5 py-2.5',
                mission.done ? 'border-success/60 bg-hl-3/30' : 'border-border bg-background/40',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border-2',
                  mission.done
                    ? 'border-success bg-success text-success-foreground'
                    : 'border-foreground/35 bg-paper font-display text-[0.65rem] leading-none text-muted-foreground',
                )}
              >
                {mission.done ? <CheckIcon className="size-3.5" strokeWidth={3} /> : index + 1}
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

      <p
        data-slot="daily-missions-reward"
        className={cn(
          'min-w-0 rounded-lg border px-3 py-2 font-hand text-xs leading-snug font-bold wrap-break-word',
          allDone && bonusClaimed
            ? 'border-success/60 bg-hl-3/40 text-foreground'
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
