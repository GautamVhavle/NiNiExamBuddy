// src/features/progress/ProgressRoute.tsx, `/progress` (design-system §7):
// streak + 7-day markers, daily points ring vs dailyGoal, rank stamp + bar to
// next rank, mastery map grouped by subject (tap → revise chat / quiz) and
// quiz history. Everything hides behind a kind off-state when gamification is
// off. `streakBroken` shows once, kindly.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { nanoid } from 'nanoid'
import { motion, useAnimationControls } from 'motion/react'
import { duration, ease, spring, useMotionPrefs } from '@/lib/motion'
import { toast } from 'sonner'
import {
  BookOpenIcon,
  CalendarDaysIcon,
  CheckIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  ClockIcon,
  ListChecksIcon,
  MessageCircleIcon,
  Share2Icon,
  SparklesIcon,
  SproutIcon,
  TargetIcon,
  TrendingUpIcon,
  TrophyIcon,
  MinusIcon,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import { RANKS } from '@shared/progress'
import type { NiniUIMessage } from '@shared/types'
import { PixelBuddy } from '@/components/brand/PixelBuddy'
import { PixelGlyph } from '@/components/brand/PixelGlyph'
import type { PixelGlyphId } from '@/lib/pixel-glyphs/types'
import { DeskNote } from '@/components/experience/DeskNote'
import { ExamCountdown } from '@/components/experience/ExamCountdown'
import { ShareCardDialog } from '@/components/experience/ShareCardDialog'
import { EmptyState } from '@/components/layout/EmptyState'
import { PageSection } from '@/components/layout/PageSection'
import { PageShell } from '@/components/layout/PageShell'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from '@/components/ui/item'
import { Progress } from '@/components/ui/progress'
import { SidebarTrigger } from '@/components/ui/sidebar-core'
import { Skeleton } from '@/components/ui/skeleton'
import { copy, pickLine } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'
import type { ConceptRecord, QuizRecord } from '@/lib/db'
import { useConcepts } from '@/lib/repos/concepts'
import { upsertMessage } from '@/lib/repos/messages'
import { localDay } from '@/lib/repos/progress'
import { useQuizRecords } from '@/lib/repos/quizzes'
import { useSoul } from '@/lib/repos/soul'
import { createThread, updateThread } from '@/lib/repos/threads'
import type { ShareCardPayload } from '@/lib/share-card'
import { useSettings } from '@/stores/settings'
import { QuizLauncher } from '@/features/quiz/QuizLauncher'
import type { QuizLauncherHandle } from '@/features/quiz/QuizLauncher'
import {
  QUIZ_RANK_BANDS,
  formatQuizScore,
  rankBandFor,
} from '@/features/quiz/QuizReportCard'
import { DailyMissionsCard } from './DailyMissionsCard'
import { announceProgress } from './notify'
import {
  claimDailyMissionBonus,
  consumeStreakBrokenNotice,
  dailyMissionStatus,
  nextRankFor,
  previousDay,
  rankFor,
  recentDayStatuses,
  syncStreakSnapshot,
  useProgress,
  useProgressEventsState,
} from './record'
import type { DailyMissionState, DayStatus } from './record'

const EMPTY_MESSAGES: readonly NiniUIMessage[] = []
const STATUS_ORDER: Record<ConceptRecord['status'], number> = {
  shaky: 0,
  learning: 1,
  solid: 2,
}
const STATUS_CLASS: Record<ConceptRecord['status'], string> = {
  shaky: 'bg-hl-2 text-hl-ink',
  learning: 'bg-hl-1 text-hl-ink',
  solid: 'bg-hl-3 text-hl-ink',
}
const STATUS_ICON: Record<ConceptRecord['status'], LucideIcon> = {
  shaky: CircleAlertIcon,
  learning: TrendingUpIcon,
  solid: CircleCheckIcon,
}

// ---------------------------------------------------------------------------
// Presentational pieces (also used by the kitchen sink)
// ---------------------------------------------------------------------------

export type ProgressHeroProps = {
  name?: string
  examDate?: string
  examGoal?: string
  className?: string
}

/** Personal greeting beside the daily desk note and optional exam countdown. */
export function ProgressHero({ name, examDate, examGoal, className }: ProgressHeroProps) {
  const soulName = name?.trim() || copy.rituals.greetingFallbackName
  const greeting = pickLine(copy.progress.greeting, 'progress-hero-greeting', { name: soulName })

  return (
    <div
      data-slot="progress-hero"
      className={cn(
        'flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4',
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p
          data-slot="progress-greeting"
          className="min-w-0 font-hand text-sm leading-snug font-bold text-primary wrap-break-word"
        >
          {greeting}
        </p>
        <DeskNote className="max-w-sm" />
      </div>
      <ExamCountdown
        examDate={examDate}
        examGoal={examGoal}
        className="max-w-full self-start sm:max-w-64"
      />
    </div>
  )
}

export function DailyGoalRing({
  points,
  goal,
  className,
}: {
  points: number
  goal: number
  className?: string
}) {
  const { reduced } = useMotionPrefs()
  const size = 92
  const stroke = 8
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const ratio = goal > 0 ? Math.min(1, Math.max(0, points / goal)) : 0
  const met = goal > 0 && points >= goal
  const aria = copy.progress.dailyGoalAria
    .replace('{points}', String(points))
    .replace('{goal}', String(goal))
  const valueLabel = copy.progress.dailyGoalRingValue
    .replace('{points}', String(points))
    .replace('{goal}', String(goal))

  return (
    <div
      data-slot="daily-goal-ring"
      data-goal-met={met ? 'true' : undefined}
      role="img"
      aria-label={aria}
      className={cn(
        'relative inline-flex size-[5.75rem] shrink-0 items-center justify-center',
        className,
      )}
    >
      <svg viewBox={`0 0 ${size} ${size}`} className="size-full -rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-muted"
        />
        {/* Mounts at the current value (no historical fill animation); later
            changes tween the stroke with ease.out, or snap under reduced motion. */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset: circumference * (1 - ratio) }}
          transition={reduced ? { duration: 0 } : { duration: duration.slow, ease: ease.out }}
          className={cn(
            'transition-[stroke] duration-[360ms] ease-out',
            reduced && 'transition-none',
            met ? 'stroke-success' : 'stroke-primary',
          )}
        />
      </svg>
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-0 flex items-center justify-center px-2 text-center font-display leading-none tabular-nums',
          valueLabel.length > 5 ? 'text-sm' : 'text-base',
          met ? 'text-success' : 'text-foreground',
        )}
      >
        {valueLabel}
      </span>
    </div>
  )
}

export function DailyGoalCard({
  points,
  goal,
  className,
}: {
  points: number
  goal: number
  className?: string
}) {
  const met = goal > 0 && points >= goal
  const remaining = Math.max(0, goal - points)
  const hitLine = pickLine(copy.progress.dailyGoalHit, 'progress-goal-hit')

  return (
    <div
      data-slot="daily-goal-card"
      data-goal-met={met ? 'true' : undefined}
      className={cn(
        'flex min-w-0 items-center gap-4 rounded-xl border-2 border-foreground/80 bg-paper px-4 py-4 text-foreground shadow-ink',
        className,
      )}
    >
      <DailyGoalRing points={points} goal={goal} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.progress.dailyGoalTitle}
        </span>
        <span className="inline-flex min-w-0 items-center gap-1.5 font-hand text-xs font-bold text-muted-foreground">
          <PixelGlyph glyph="brain" size={16} active={points > 0} />
          {copy.progress.dailyGoalUnit}
        </span>
        {met ? (
          <span className="inline-flex min-w-0 items-start gap-1 font-hand text-xs leading-snug font-bold text-success wrap-break-word">
            <SparklesIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span className="min-w-0 wrap-break-word">{hitLine}</span>
          </span>
        ) : (
          <span className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
            {copy.progress.dailyGoalPending.replace('{remaining}', String(remaining))}
          </span>
        )}
      </div>
    </div>
  )
}

type StreakDayPillState = 'done' | 'today' | 'missed' | 'upcoming'

const STREAK_DAY_PILL_CLASS: Record<StreakDayPillState, string> = {
  done: 'border-success bg-success text-paper',
  today: 'border-primary bg-paper text-primary',
  missed: 'border-dashed border-foreground/30 bg-paper text-muted-foreground',
  upcoming: 'border-dashed border-foreground/35 bg-paper text-muted-foreground',
}

function formatStreakDay(day: string): string {
  const [year, month, date] = day.split('-').map(Number)
  if (!year || !month || !date) return day
  return new Date(year, month - 1, date).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

function streakDayPillState(day: DayStatus, todayKey: string | null): StreakDayPillState {
  if (day.qualified) return 'done'
  if (day.isToday) return 'today'
  if (todayKey && day.day > todayKey) return 'upcoming'
  return 'missed'
}

function streakDayStateLabel(day: DayStatus, state: StreakDayPillState): string {
  const base =
    state === 'done'
      ? copy.progress.dayQualified
      : state === 'today'
        ? copy.progress.dayPending
        : state === 'missed'
          ? copy.progress.dayMissed
          : copy.progress.dayUpcoming
  return day.isToday ? `${base} (${copy.progress.todayLabel})` : base
}

function StreakDayIcon({ state }: { state: StreakDayPillState }) {
  if (state === 'done') return <CheckIcon className="size-3.5" strokeWidth={3} />
  if (state === 'today') return <ClockIcon className="size-3.5" strokeWidth={2.5} />
  if (state === 'missed') return <MinusIcon className="size-3.5" strokeWidth={2.5} />
  return <CircleDashedIcon className="size-3.5" strokeWidth={2.5} />
}

export function StreakCard({
  streak,
  days,
  className,
}: {
  streak: number
  days: readonly DayStatus[]
  className?: string
}) {
  const { reduced } = useMotionPrefs()
  const flameControls = useAnimationControls()
  const previousStreakRef = useRef(streak)

  // Animate the flame only when the streak increments (same bump as
  // PointsChip; reduced motion snaps and mount never animates).
  useEffect(() => {
    const previous = previousStreakRef.current
    previousStreakRef.current = streak
    if (reduced) return
    if (streak > previous) {
      void flameControls.start({
        scale: [1, 1.35, 1],
        rotate: [0, -8, 0],
        transition: spring.bouncy,
      })
    }
  }, [streak, reduced, flameControls])

  const todayKey = days.find((day) => day.isToday)?.day ?? null

  return (
    <div
      data-slot="streak-card"
      data-streak={streak}
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-xl border-2 border-foreground/80 bg-paper px-4 py-4 text-foreground shadow-ink',
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.progress.streakTitle}
        </span>
        <div className="flex min-w-0 items-center gap-2">
          <motion.span animate={flameControls} className="inline-flex shrink-0">
            <PixelGlyph glyph="flame" size={32} active={streak > 0} />
          </motion.span>
          <span className="min-w-0 font-display text-2xl leading-none tabular-nums wrap-break-word">
            {copy.progress.streakValue.replace('{streak}', String(streak))}
          </span>
        </div>
      </div>
      <ol
        data-slot="streak-days"
        aria-label={copy.progress.streakDaysAria}
        className="flex min-w-0 items-start justify-between gap-1"
      >
        {days.map((day) => {
          const pillState = streakDayPillState(day, todayKey)
          const dayLabel = copy.progress.dayAria
            .replace('{date}', formatStreakDay(day.day))
            .replace('{state}', streakDayStateLabel(day, pillState))
          return (
            <li
              key={day.day}
              data-slot="streak-day"
              data-state={pillState}
              data-today={day.isToday ? 'true' : undefined}
              title={dayLabel}
              className="flex min-w-0 flex-1 flex-col items-center gap-1"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full border-2 sm:size-8',
                  STREAK_DAY_PILL_CLASS[pillState],
                  day.isToday && 'ring-2 ring-primary/40 ring-offset-1 ring-offset-paper',
                )}
              >
                <StreakDayIcon state={pillState} />
              </span>
              {day.isToday ? (
                <span
                  aria-hidden="true"
                  className="font-hand text-xs leading-none font-bold text-muted-foreground"
                >
                  {copy.progress.todayLabel}
                </span>
              ) : null}
              <span className="sr-only">{dayLabel}</span>
            </li>
          )
        })}
      </ol>
      <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
        {pickLine(copy.progress.streakHint, 'progress-streak-hint')}
      </p>
    </div>
  )
}

export function RankCard({
  totalPoints,
  className,
}: {
  totalPoints: number
  className?: string
}) {
  const rank = rankFor(totalPoints)
  const nextRank = nextRankFor(rank)
  const span = nextRank ? Math.max(1, nextRank.min - rank.min) : 1
  const current = Math.max(0, totalPoints - rank.min)
  const percent = nextRank ? Math.min(100, Math.max(0, Math.round((current / span) * 100))) : 100
  const remaining = nextRank ? Math.max(0, nextRank.min - totalPoints) : 0
  const barAria = nextRank
    ? copy.progress.rankBarAria
        .replace('{rank}', rank.label)
        .replace('{next}', nextRank.label)
        .replace('{percent}', String(percent))
    : copy.progress.rankBarMaxAria.replace('{rank}', rank.label)

  return (
    <div
      data-slot="rank-card"
      data-rank={rank.id}
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-xl border-2 border-foreground/80 bg-paper px-4 py-4 text-foreground shadow-ink',
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <img
          src={`/assets/ranks/${rank.id}.svg`}
          alt={copy.progress.rankStampAlt.replace('{rank}', rank.label)}
          width={64}
          height={64}
          className="size-16 shrink-0 object-contain"
          loading="lazy"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.progress.rankTitle}
          </span>
          <span className="min-w-0 font-display text-lg leading-tight wrap-break-word">
            {rank.label}
          </span>
          <span className="font-hand text-xs text-muted-foreground">
            {copy.progress.rankPoints.replace('{points}', String(totalPoints))}
          </span>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <Progress
          value={percent}
          aria-label={barAria}
          className="min-w-0 [&_[data-slot=progress-track]]:h-2"
        />
        <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
          {nextRank
            ? copy.progress.rankNext
                .replace('{rank}', nextRank.label)
                .replace('{remaining}', String(remaining))
            : copy.progress.rankMax}
        </p>
      </div>
    </div>
  )
}

/** Compact rank ladder built from the shared `RANKS` table (no new rank math). */
export function RankLadder({
  totalPoints,
  className,
}: {
  totalPoints: number
  className?: string
}) {
  const rank = rankFor(totalPoints)
  const currentIndex = RANKS.findIndex((item) => item.id === rank.id)

  return (
    <div
      data-slot="rank-ladder"
      data-rank={rank.id}
      data-points={totalPoints}
      className={cn('min-w-0 max-w-full', className)}
    >
      <ol
        aria-label={copy.progress.rankLadderAria}
        className="scroll-fade-x scrollbar-none flex min-w-0 snap-x snap-mandatory items-center gap-2 overflow-x-auto overscroll-x-contain pt-0.5 pb-2 sm:flex-wrap sm:overflow-visible sm:pb-0 sm:scroll-fade-none"
      >
        {RANKS.map((item, index) => {
          const state =
            index === currentIndex ? 'current' : index < currentIndex ? 'reached' : 'upcoming'
          const current = state === 'current'
          const reached = state !== 'upcoming'
          const stateLabel = current
            ? copy.progress.rankLadderCurrent
            : reached
              ? copy.progress.rankLadderReached
              : copy.progress.rankLadderUpcoming
          return (
            <li key={item.id} className="relative flex shrink-0 snap-start items-center">
              <span
                data-slot="rank-ladder-item"
                data-rank={item.id}
                data-state={state}
                aria-current={current ? 'step' : undefined}
                title={copy.progress.rankLadderItemTitle
                  .replace('{rank}', item.label)
                  .replace('{points}', String(item.min))
                  .replace('{state}', stateLabel)}
                className={cn(
                  'inline-flex min-w-0 items-center gap-1.5 rounded-full border-2 px-2.5 py-1.5 font-hand text-xs leading-none font-bold whitespace-nowrap',
                  current
                    ? 'border-foreground bg-hl-1 text-hl-ink shadow-ink'
                    : reached
                      ? 'border-foreground/60 bg-paper text-foreground'
                      : 'border-dashed border-foreground/35 bg-paper text-muted-foreground',
                )}
              >
                {reached ? (
                  <CheckIcon
                    aria-hidden="true"
                    className="size-3.5 shrink-0"
                    strokeWidth={2.75}
                  />
                ) : (
                  <CircleDashedIcon aria-hidden="true" className="size-3.5 shrink-0" />
                )}
                <span>{item.label}</span>
                <span className="tabular-nums">
                  {copy.progress.rankLadderPoints.replace('{points}', String(item.min))}
                </span>
                <span className="sr-only">, {stateLabel}</span>
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export function TodayCluster({
  missions,
  streak,
  days,
  todayPoints,
  dailyGoal,
  totalPoints,
  className,
}: {
  missions: DailyMissionState
  streak: number
  days: readonly DayStatus[]
  todayPoints: number
  dailyGoal: number
  totalPoints: number
  className?: string
}) {
  return (
    <div
      data-slot="today-cluster"
      className={cn('grid min-w-0 gap-4 sm:grid-cols-2', className)}
    >
      <DailyMissionsCard state={missions} className="sm:col-span-2" />
      <StreakCard streak={streak} days={days} />
      <DailyGoalCard points={todayPoints} goal={dailyGoal} />
      <RankCard totalPoints={totalPoints} className="sm:col-span-2" />
    </div>
  )
}

export function ConceptPill({
  concept,
  onSelect,
  className,
}: {
  concept: ConceptRecord
  onSelect: (concept: ConceptRecord) => void
  className?: string
}) {
  const { reduced } = useMotionPrefs()
  const statusLabel = copy.progress.masteryStatus[concept.status]
  const StatusIcon = STATUS_ICON[concept.status]
  const controls = useAnimationControls()
  const previousStatusRef = useRef(concept.status)

  // Live status changes only: nudge the pill 0.98 -> 1 while the colour
  // transitions. Historical mounts stay still and reduced motion is instant.
  // Ordering stays unchanged, so there is no reorder animation either.
  useEffect(() => {
    const previous = previousStatusRef.current
    previousStatusRef.current = concept.status
    if (previous === concept.status) return
    if (reduced) {
      controls.set({ scale: 1 })
      return
    }
    void controls.start({
      scale: [0.98, 1],
      transition: { duration: duration.fast, ease: ease.out },
    })
  }, [concept.status, reduced, controls])

  return (
    <motion.button
      type="button"
      data-slot="concept-pill"
      data-concept-status={concept.status}
      aria-label={copy.progress.masteryConceptAria
        .replace('{concept}', concept.name)
        .replace('{status}', statusLabel)}
      onClick={() => onSelect(concept)}
      animate={controls}
      className={cn(
        'inline-flex min-h-11 max-w-full min-w-0 items-center gap-2 rounded-lg border-2 border-foreground/70 px-3 py-2 text-left font-hand text-sm font-bold shadow-ink outline-none pointer-fine:hover:border-foreground active:shadow-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring',
        reduced
          ? 'transition-none'
          : 'transition-[background-color,border-color,color,box-shadow,translate,scale] duration-150 ease-out pointer-fine:hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] motion-reduce:transform-none motion-reduce:transition-none',
        STATUS_CLASS[concept.status],
        className,
      )}
    >
      <span className="min-w-0 truncate" title={concept.name}>
        {concept.name}
      </span>
      <span
        data-slot="concept-pill-status"
        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-foreground/40 bg-background/75 px-1.5 py-0.5 font-sans text-xs leading-none font-semibold text-foreground"
      >
        <StatusIcon aria-hidden="true" className="size-3 shrink-0" strokeWidth={2.75} />
        {statusLabel}
      </span>
    </motion.button>
  )
}

function historyDate(createdAt: number): string {
  const day = localDay(createdAt)
  const today = localDay()
  if (day === today) return copy.progress.quizHistoryToday
  if (day === previousDay(today)) return copy.progress.quizHistoryYesterday
  const date = new Date(createdAt)
  const sameYear = date.getFullYear() === new Date().getFullYear()
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  })
}

function historyFullDate(createdAt: number): string {
  return new Date(createdAt).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function QuizHistoryItem({ record }: { record: QuizRecord }) {
  const total = record.quiz.questions.length
  const percent = total > 0 ? Math.round((record.score / total) * 100) : 0
  const band = rankBandFor(percent)
  const info = QUIZ_RANK_BANDS[band]
  const scoreText = formatQuizScore(record.score)
  const scoreAria = copy.progress.quizHistoryScoreAria
    .replace('{score}', scoreText)
    .replace('{total}', String(total))
    .replace('{percent}', String(percent))
  const dateLabel = historyDate(record.createdAt)
  const fullDate = historyFullDate(record.createdAt)
  const timestamp = new Date(record.createdAt).toISOString()

  return (
    <Item
      variant="outline"
      role="listitem"
      data-slot="quiz-history-item"
      data-rank-band={band}
      className="min-w-0 flex-wrap items-start gap-3 rounded-xl border-2 border-foreground/25 bg-paper px-3 py-3 text-foreground shadow-soft sm:items-center sm:gap-4 sm:px-4"
    >
      <ItemMedia
        variant="image"
        className="size-14 shrink-0 rounded-lg border-2 border-foreground/25 bg-background/70 sm:size-16"
      >
        <PixelBuddy
          body={info.character}
          mood={info.mood}
          fluid
          track={false}
          decorative
          className="scale-110"
        />
      </ItemMedia>
      <ItemContent className="min-w-0 grow basis-44 gap-1.5">
        <ItemTitle
          className="w-full max-w-full min-w-0 truncate font-sans text-sm leading-snug font-semibold text-foreground"
          title={record.quiz.title}
        >
          {record.quiz.title}
        </ItemTitle>
        <ItemDescription className="line-clamp-none flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-hand text-xs leading-snug text-muted-foreground">
          <span
            data-slot="quiz-history-band"
            title={info.label}
            className="inline-flex min-h-6 max-w-full min-w-0 items-center rounded-md border border-foreground/30 bg-hl-1 px-2 py-0.5 font-hand text-xs leading-none font-bold text-hl-ink"
          >
            <span className="min-w-0 wrap-break-word">{info.label}</span>
          </span>
          <span className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap">
            <CalendarDaysIcon aria-hidden="true" className="size-3.5 shrink-0" />
            <time dateTime={timestamp} title={fullDate}>
              {dateLabel}
            </time>
          </span>
        </ItemDescription>
      </ItemContent>
      <span
        data-slot="quiz-history-score"
        title={scoreAria}
        className="ml-auto inline-flex min-h-8 shrink-0 items-center gap-1.5 self-center rounded-full border-2 border-foreground/70 bg-hl-3 px-2.5 py-1 font-display text-xs leading-none text-hl-ink shadow-ink"
      >
        <span className="sr-only">{scoreAria}</span>
        <span aria-hidden="true" className="tabular-nums">
          {scoreText}/{total}
        </span>
        <span
          aria-hidden="true"
          className="rounded-full border border-foreground/25 bg-paper px-1.5 py-0.5 font-sans text-[0.65rem] leading-none font-bold text-foreground tabular-nums"
        >
          {percent}%
        </span>
      </span>
    </Item>
  )
}

export function QuizHistoryEmpty({ className }: { className?: string }) {
  return (
    <div data-slot="quiz-history-empty" className={cn('min-w-0', className)}>
      <EmptyState
        className="border-foreground/25 bg-paper/60 py-5 sm:py-6"
        title={copy.progress.quizHistoryEmptyTitle}
        description={
          <span className="flex min-w-0 flex-col items-center gap-1">
            <span className="min-w-0 wrap-break-word">{copy.progress.quizHistoryEmpty}</span>
            <span className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {copy.progress.quizHistoryEmptyHint}
            </span>
          </span>
        }
        actions={
          <Link
            to="/chat"
            className={buttonVariants({
              variant: 'outline',
              className: 'min-h-11 border-2 border-foreground/70 px-4',
            })}
          >
            {copy.progress.quizHistoryEmptyCta}
          </Link>
        }
      />
    </div>
  )
}

export function QuizHistorySkeleton({
  rows = 2,
  className,
}: {
  rows?: number
  className?: string
}) {
  const count = Math.max(1, Math.min(rows, 6))
  return (
    <div
      data-slot="quiz-history-skeleton"
      aria-hidden="true"
      className={cn('flex min-w-0 flex-col gap-2.5', className)}
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex min-w-0 flex-wrap items-start gap-3 rounded-xl border-2 border-border/50 bg-paper px-3 py-3 sm:items-center sm:gap-4 sm:px-4"
        >
          <Skeleton className="size-14 shrink-0 rounded-lg sm:size-16" />
          <div className="flex min-w-0 grow basis-44 flex-col gap-1.5">
            <Skeleton className="h-4 w-3/4 max-w-full rounded-md" />
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Skeleton className="h-6 w-28 max-w-full rounded-md" />
              <Skeleton className="h-4 w-14 rounded-md" />
            </div>
          </div>
          <Skeleton className="ml-auto h-8 w-20 shrink-0 self-center rounded-full" />
        </div>
      ))}
    </div>
  )
}

export function MasteryLegend({ className }: { className?: string }) {
  return (
    <ul
      data-slot="mastery-legend"
      aria-label={copy.progress.masteryLegendAria}
      className={cn('flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2', className)}
    >
      {(['shaky', 'learning', 'solid'] as const).map((status) => {
        const StatusIcon = STATUS_ICON[status]
        return (
          <li
            key={status}
            className="inline-flex min-w-0 items-center gap-1.5 font-hand text-xs font-bold text-muted-foreground"
          >
            <span
              aria-hidden="true"
              className={cn(
                'inline-flex size-5 shrink-0 items-center justify-center rounded-sm border border-foreground/70',
                STATUS_CLASS[status],
              )}
            >
              <StatusIcon className="size-3" strokeWidth={2.75} />
            </span>
            {copy.progress.masteryStatus[status]}
          </li>
        )
      })}
    </ul>
  )
}

export function MasteryEmpty({ className }: { className?: string }) {
  return (
    <div data-slot="mastery-empty" className={cn('min-w-0', className)}>
      <EmptyState
        className="border-foreground/25 bg-paper/60 py-5 sm:py-6"
        title={copy.progress.masteryEmptyTitle}
        description={
          <span className="flex min-w-0 flex-col items-center gap-1">
            <span className="min-w-0 wrap-break-word">{copy.progress.masteryEmpty}</span>
            <span className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {copy.progress.masteryEmptyHint}
            </span>
          </span>
        }
        actions={
          <Link
            to="/chat"
            className={buttonVariants({
              variant: 'outline',
              className: 'min-h-11 border-2 border-foreground/70 px-4',
            })}
          >
            {copy.progress.masteryEmptyCta}
          </Link>
        }
      />
    </div>
  )
}

export function MasteryMap({
  concepts,
  onSelect,
  className,
}: {
  concepts: readonly ConceptRecord[]
  onSelect: (concept: ConceptRecord) => void
  className?: string
}) {
  const groups = useMemo(() => groupConceptsBySubject(concepts), [concepts])

  return (
    <div data-slot="mastery-map" className={cn('flex min-w-0 flex-col gap-4', className)}>
      <MasteryLegend />
      {concepts.length === 0 ? (
        <MasteryEmpty />
      ) : (
        <div className="flex min-w-0 flex-col gap-4">
          {groups.map((group) => (
            <div
              key={group.subject}
              data-slot="mastery-subject-group"
              className="flex min-w-0 flex-col gap-2"
            >
              <h3 className="flex min-w-0 items-baseline gap-1 font-hand text-sm font-bold text-muted-foreground">
                <span className="min-w-0 truncate" title={group.subject}>
                  {group.subject}
                </span>{' '}
                <span className="shrink-0 font-sans text-xs font-normal">
                  ({group.concepts.length})
                </span>
              </h3>
              <ul
                aria-label={copy.progress.masterySubjectAria.replace(
                  '{subject}',
                  group.subject,
                )}
                className="flex min-w-0 flex-wrap gap-2"
              >
                {group.concepts.map((concept) => (
                  <li key={concept.id} className="min-w-0 max-w-full">
                    <ConceptPill concept={concept} onSelect={onSelect} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function StreakBrokenNotice({ className }: { className?: string }) {
  return (
    <div
      data-slot="streak-broken-notice"
      data-kind="sticky-note"
      role="status"
      className={cn(
        'relative flex min-w-0 max-w-md items-start gap-2.5 rounded-[6px] border-2 border-foreground/70 bg-sticky px-3.5 pt-3.5 pb-3 font-hand text-sm leading-snug font-bold text-foreground shadow-ink',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="absolute -top-1.5 right-4 h-3 w-8 -rotate-2 rounded-[2px] border border-foreground/20 bg-hl-1/70"
      />
      <span
        aria-hidden="true"
        className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-foreground/40 bg-paper text-success"
      >
        <SproutIcon className="size-4" strokeWidth={2.5} />
      </span>
      <p className="min-w-0 wrap-break-word">{copy.progress.streakBroken}</p>
    </div>
  )
}

export type ProgressPosterPayload = Extract<ShareCardPayload, { kind: 'progress' }>

function progressDateLabel(day: string = localDay()): string {
  const [year, month, date] = day.split('-').map(Number)
  const value = year && month && date ? new Date(year, month - 1, date) : new Date()
  return value.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

/** Clipboard/unsupported-share summary built from the same read-only page values. */
export function buildProgressShareText(payload: ProgressPosterPayload): string {
  const progressCopy = copy.shareCard.progress
  const name = payload.name.trim() || copy.rituals.greetingFallbackName
  const rank = payload.rankLabel.trim() || copy.progress.rankTitle
  const lines = [
    progressCopy.shareHeader.replace('{name}', name),
    progressCopy.shareRank.replace('{rank}', rank),
    progressCopy.shareStreak.replace('{streak}', String(payload.streak)),
    progressCopy.sharePoints.replace('{points}', String(payload.totalPoints)),
    progressCopy.shareGoal.replace('{goal}', String(payload.dailyGoal)),
  ]
  const solid = payload.solid
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .slice(0, 4)
  if (solid.length > 0) {
    lines.push(progressCopy.shareSolid.replace('{concepts}', solid.join(', ')))
  }
  const date = payload.dateLabel.trim()
  if (date.length > 0) lines.push(date)
  return lines.join('\n')
}

export type ProgressPosterButtonProps = {
  /** Built from read-only page values (soul name, rank, streak, points, concepts). */
  payload: ProgressPosterPayload
  /** KitchenSink overrides; the page default is `Poster banao`. */
  label?: string
  ariaLabel?: string
  className?: string
}

/** 44 px header trigger + ShareCardDialog; the dialog returns focus on close. */
export function ProgressPosterButton({
  payload,
  label,
  ariaLabel,
  className,
}: ProgressPosterButtonProps) {
  const [open, setOpen] = useState(false)
  const shareText = useMemo(() => buildProgressShareText(payload), [payload])

  return (
    <>
      <Button
        type="button"
        variant="outline"
        data-slot="progress-poster-trigger"
        className={cn(
          'min-h-11 min-w-11 shrink-0 justify-center gap-1.5 border-2 border-foreground/70 px-2.5 sm:px-3',
          className,
        )}
        aria-label={ariaLabel ?? copy.progress.posterActionAria}
        onClick={() => setOpen(true)}
      >
        <Share2Icon data-icon="inline-start" aria-hidden="true" />
        {label ?? copy.progress.posterAction}
      </Button>
      <ShareCardDialog
        open={open}
        onOpenChange={setOpen}
        payload={payload}
        shareText={shareText}
      />
    </>
  )
}

/** Existing gamification-off scene, kept intact (hero desk props are not points). */
export function ProgressGamificationOff({ className }: { className?: string }) {
  return (
    <EmptyState
      className={className}
      mood="sleepy"
      title={copy.progress.gamificationOffTitle}
      description={copy.progress.gamificationOffBody}
      actions={
        <Link to="/settings/goals" className={buttonVariants({ className: 'min-h-11 px-4' })}>
          {copy.progress.gamificationOffCta}
        </Link>
      }
    />
  )
}

/** New learner: the friendly "Abhi toh paudha hai" note with today's missions still visible. */
export function ProgressNewLearner({
  state,
  className,
}: {
  state: DailyMissionState
  className?: string
}) {
  return (
    <div data-slot="progress-new-learner" className={cn('flex min-w-0 flex-col gap-6', className)}>
      <EmptyState
        mood="creating"
        title={copy.progress.emptyTitle}
        description={copy.empty.progress}
        actions={
          <Link to="/chat" className={buttonVariants({ className: 'min-h-11 px-4' })}>
            {copy.progress.emptyCta}
          </Link>
        }
      />
      <PageSection
        eyebrow={copy.progress.overviewEyebrow}
        title={copy.progress.todayTitle}
        description={copy.progress.description}
      >
        <DailyMissionsCard state={state} />
      </PageSection>
    </div>
  )
}

/** Plain-language explainer so points, streaks, ranks and mastery are never a mystery. */
function ProgressGuide() {
  const { guideItems, guideNote } = copy.progress
  const items: readonly {
    id: string
    title: string
    text: string
    icon?: LucideIcon
    glyph?: PixelGlyphId
  }[] = [
    {
      id: 'points',
      icon: MessageCircleIcon,
      title: guideItems.points.title,
      text: guideItems.points.text,
    },
    {
      id: 'missions',
      icon: TargetIcon,
      title: guideItems.missions.title,
      text: guideItems.missions.text,
    },
    {
      id: 'streak',
      glyph: 'flame',
      title: guideItems.streak.title,
      text: guideItems.streak.text,
    },
    { id: 'rank', icon: TrophyIcon, title: guideItems.rank.title, text: guideItems.rank.text },
    {
      id: 'mastery',
      glyph: 'brain',
      title: guideItems.mastery.title,
      text: guideItems.mastery.text,
    },
    {
      id: 'history',
      icon: ListChecksIcon,
      title: guideItems.history.title,
      text: guideItems.history.text,
    },
  ]

  return (
    <PageSection
      title={copy.progress.guideTitle}
      description={copy.progress.guideDescription}
      className="gap-4"
    >
      <ul className="grid min-w-0 gap-3 sm:grid-cols-2">
        {items.map(({ id, icon: Icon, glyph, title, text }) => (
          <li
            key={id}
            className="flex min-w-0 items-start gap-3 rounded-xl border border-border bg-card px-3 py-3"
          >
            <span
              aria-hidden="true"
              className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-primary"
            >
              {glyph ? <PixelGlyph glyph={glyph} size={22} /> : Icon ? <Icon className="size-4" /> : null}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h3 className="min-w-0 font-sans text-sm font-semibold text-foreground wrap-break-word">
                {title}
              </h3>
              <p className="min-w-0 text-sm leading-relaxed text-muted-foreground wrap-break-word">
                {text}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className="min-w-0 rounded-lg border border-dashed border-border bg-muted/40 px-3 py-2 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
        {guideNote}
      </p>
    </PageSection>
  )
}

export function ProgressSkeleton() {
  return (
    <div
      data-slot="progress-skeleton"
      role="status"
      aria-label={copy.progress.loadingAria}
      className="flex min-w-0 flex-col gap-6"
    >
      <div aria-hidden="true" className="flex min-w-0 flex-col gap-3">
        <Skeleton className="h-5 w-56 max-w-full rounded-md" />
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <Skeleton className="h-24 w-full max-w-sm rounded-[6px]" />
          <Skeleton className="h-8 w-52 max-w-full rounded-[4px]" />
        </div>
      </div>
      <div aria-hidden="true" className="flex min-w-0 flex-col gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Skeleton className="h-4 w-24 rounded-md" />
          <Skeleton className="h-5 w-44 max-w-full rounded-md" />
          <Skeleton className="h-4 w-full max-w-md rounded-md" />
        </div>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <Skeleton className="h-44 w-full rounded-xl sm:col-span-2" />
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl sm:col-span-2" />
        </div>
      </div>
      <div aria-hidden="true" className="flex min-w-0 flex-col gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Skeleton className="h-4 w-20 rounded-md" />
          <Skeleton className="h-5 w-36 max-w-full rounded-md" />
          <Skeleton className="h-4 w-full max-w-sm rounded-md" />
        </div>
        <div className="flex min-w-0 gap-2 overflow-hidden">
          <Skeleton className="h-8 w-32 shrink-0 rounded-full" />
          <Skeleton className="h-8 w-36 shrink-0 rounded-full" />
          <Skeleton className="h-8 w-24 shrink-0 rounded-full" />
        </div>
      </div>
      <div aria-hidden="true" className="flex min-w-0 flex-col gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Skeleton className="h-4 w-20 rounded-md" />
          <Skeleton className="h-5 w-36 max-w-full rounded-md" />
          <Skeleton className="h-4 w-full max-w-sm rounded-md" />
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Skeleton className="h-5 w-20 rounded-sm" />
          <Skeleton className="h-5 w-24 rounded-sm" />
          <Skeleton className="h-5 w-16 rounded-sm" />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <Skeleton className="h-4 w-24 rounded-md" />
          <div className="flex min-w-0 flex-wrap gap-2">
            <Skeleton className="h-11 w-40 max-w-full rounded-lg" />
            <Skeleton className="h-11 w-36 max-w-full rounded-lg" />
            <Skeleton className="h-11 w-28 max-w-full rounded-lg" />
          </div>
        </div>
      </div>
      <div aria-hidden="true" className="flex min-w-0 flex-col gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Skeleton className="h-4 w-24 rounded-md" />
          <Skeleton className="h-5 w-40 max-w-full rounded-md" />
          <Skeleton className="h-4 w-full max-w-md rounded-md" />
        </div>
        <QuizHistorySkeleton rows={2} />
      </div>
      <div aria-hidden="true" className="flex min-w-0 flex-col gap-4">
        <Skeleton className="h-5 w-48 max-w-full rounded-md" />
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      </div>
      <span className="sr-only">{copy.progress.loadingAria}</span>
    </div>
  )
}

type ConceptActionsProps = {
  concept: ConceptRecord | null
  onOpenChange: (open: boolean) => void
  onRevise: (concept: ConceptRecord) => void
  onQuiz: (concept: ConceptRecord) => void
}

function ConceptActions({ concept, onOpenChange, onRevise, onQuiz }: ConceptActionsProps) {
  const isMobile = useIsMobile()
  const open = concept !== null
  const statusLabel = concept ? copy.progress.masteryStatus[concept.status] : ''

  const body = concept ? (
    <div data-slot="concept-actions" className="flex min-w-0 flex-col gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span
          className={cn(
            'inline-flex items-center rounded-full border border-foreground/70 px-2 py-0.5 font-hand text-xs font-bold',
            STATUS_CLASS[concept.status],
          )}
        >
          {statusLabel}
        </span>
        {concept.subject ? (
          <span className="min-w-0 truncate font-hand text-xs text-muted-foreground">
            {concept.subject}
          </span>
        ) : null}
      </div>
      <Button
        type="button"
        className="min-h-11 w-full justify-start gap-2"
        onClick={() => onRevise(concept)}
      >
        <BookOpenIcon aria-hidden="true" />
        {copy.progress.reviseAction}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="min-h-11 w-full justify-start gap-2"
        onClick={() => onQuiz(concept)}
      >
        <ListChecksIcon aria-hidden="true" />
        {copy.progress.quizAction}
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 w-full"
        onClick={() => onOpenChange(false)}
      >
        {copy.common.close}
      </Button>
    </div>
  ) : null

  const title = concept
    ? copy.progress.conceptActionsTitle.replace('{concept}', concept.name)
    : ''

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle swipeDirection="down">
        <DrawerContent>
          <DrawerHeader className="min-w-0 text-left">
            <DrawerTitle className="min-w-0 font-display text-lg wrap-break-word">
              {title}
            </DrawerTitle>
            <DrawerDescription className="font-hand text-xs">
              {copy.progress.conceptActionsDescription}
            </DrawerDescription>
          </DrawerHeader>
          <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-4">
            {body}
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader className="min-w-0 text-left">
          <DialogTitle className="min-w-0 font-display text-lg wrap-break-word">
            {title}
          </DialogTitle>
          <DialogDescription className="font-hand text-xs">
            {copy.progress.conceptActionsDescription}
          </DialogDescription>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  )
}

function groupConceptsBySubject(
  concepts: readonly ConceptRecord[],
): { subject: string; concepts: ConceptRecord[] }[] {
  const groups = new Map<string, ConceptRecord[]>()
  for (const concept of concepts) {
    const subject = concept.subject?.trim() || copy.progress.masteryNoSubject
    const list = groups.get(subject)
    if (list) list.push(concept)
    else groups.set(subject, [concept])
  }
  return [...groups.entries()]
    .map(([subject, items]) => ({
      subject,
      concepts: [...items].sort(
        (a, b) =>
          STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.name.localeCompare(b.name),
      ),
    }))
    .sort((a, b) => {
      const aGeneral = a.subject === copy.progress.masteryNoSubject
      const bGeneral = b.subject === copy.progress.masteryNoSubject
      if (aGeneral !== bGeneral) return aGeneral ? 1 : -1
      return a.subject.localeCompare(b.subject)
    })
}

export default function ProgressRoute() {
  const navigate = useNavigate()
  const gamification = useSettings((state) => state.gamification)
  const dailyGoal = useSettings((state) => state.dailyGoal)
  const progress = useProgress()
  const { events, loaded } = useProgressEventsState()
  const concepts = useConcepts()
  const quizzes = useQuizRecords()
  const soul = useSoul()
  const [today, setToday] = useState(() => localDay())

  const days = useMemo(() => recentDayStatuses(events, today, 7), [events, today])
  const missions = useMemo(() => dailyMissionStatus(events, today), [events, today])
  const [brokenNotice, setBrokenNotice] = useState(false)
  const [selectedConcept, setSelectedConcept] = useState<ConceptRecord | null>(null)
  const [quizConcept, setQuizConcept] = useState<ConceptRecord | null>(null)
  const quizLauncherRef = useRef<QuizLauncherHandle>(null)
  const quizThreadRef = useRef<{ conceptId: string; threadId: string } | null>(null)
  const posterDateLabel = useMemo(() => progressDateLabel(today), [today])
  const posterPayload = useMemo<ProgressPosterPayload>(
    () => ({
      kind: 'progress',
      name: soul?.name?.trim() || copy.rituals.greetingFallbackName,
      rankLabel: progress.rank.label,
      streak: progress.streak,
      totalPoints: progress.totalPoints,
      dailyGoal,
      solid: concepts
        .filter((concept) => concept.status === 'solid')
        .map((concept) => concept.name),
      learning: concepts
        .filter((concept) => concept.status === 'learning')
        .map((concept) => concept.name),
      dateLabel: posterDateLabel,
    }),
    [
      soul?.name,
      progress.rank.label,
      progress.streak,
      progress.totalPoints,
      dailyGoal,
      concepts,
      posterDateLabel,
    ],
  )

  // Keep the day-dependent progress view correct across midnight and tab wake-up.
  useEffect(() => {
    const refresh = () => {
      const next = localDay()
      setToday((current) => (current === next ? current : next))
    }
    const timer = window.setInterval(refresh, 60_000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  // Streak-break notice: waits for IDB, syncs the snapshot, then consumes once.
  useEffect(() => {
    if (!gamification || !loaded) return
    syncStreakSnapshot(events, today)
    if (consumeStreakBrokenNotice()) setBrokenNotice(true)
  }, [events, loaded, today, gamification])

  // Repair days where all three missions were already done before the bonus
  // feature landed (or restored from an older backup). Idempotent and serialized.
  useEffect(() => {
    if (!gamification || !loaded) return
    if (!missions.allDone || missions.bonusClaimed) return
    let cancelled = false
    void claimDailyMissionBonus()
      .then((result) => (cancelled ? undefined : announceProgress(result)))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [gamification, loaded, missions.allDone, missions.bonusClaimed])

  // A repaired streak makes the old "tuta hua" notice stale.
  useEffect(() => {
    if (progress.streak > 0 && brokenNotice) setBrokenNotice(false)
  }, [progress.streak, brokenNotice])

  // Fresh QuizLauncher per concept (initialTopic is read at mount).
  useEffect(() => {
    if (quizConcept) quizLauncherRef.current?.openConfig()
  }, [quizConcept])

  const startReviseChat = useCallback(
    async (text: string, conceptName?: string) => {
      try {
        const settings = useSettings.getState()
        const thread = await createThread({
          title: conceptName
            ? copy.progress.reviseThreadTitle.replace('{concept}', conceptName)
            : copy.empty.loading.titlePending,
          titleStatus: conceptName ? 'manual' : 'pending',
          personaId: settings.defaultPersonaId,
          tier: settings.defaultTier,
        })
        const message: NiniUIMessage = {
          id: nanoid(),
          role: 'user',
          parts: [{ type: 'text', text }],
          metadata: { createdAt: Date.now(), intent: 're-explain' },
        }
        await upsertMessage(thread.id, message)
        await updateThread(thread.id, { updatedAt: Date.now() })
        navigate(`/c/${thread.id}`)
      } catch {
        toast.error(copy.errors.generic)
      }
    },
    [navigate],
  )

  const handleRevise = useCallback(
    (concept: ConceptRecord) => {
      setSelectedConcept(null)
      const text = copy.progress.revisePrompt.replace('{concept}', concept.name)
      void startReviseChat(text, concept.name)
    },
    [startReviseChat],
  )

  const handleQuiz = useCallback((concept: ConceptRecord) => {
    setSelectedConcept(null)
    setQuizConcept(concept)
  }, [])

  const ensureQuizThread = useCallback(
    async (conceptId: string, conceptName: string): Promise<string | null> => {
      if (quizThreadRef.current?.conceptId === conceptId) {
        return quizThreadRef.current.threadId
      }
      try {
        const settings = useSettings.getState()
        const thread = await createThread({
          title: copy.progress.quizThreadTitle.replace('{concept}', conceptName),
          titleStatus: 'manual',
          personaId: settings.defaultPersonaId,
          tier: settings.defaultTier,
        })
        quizThreadRef.current = { conceptId, threadId: thread.id }
        return thread.id
      } catch {
        return null
      }
    },
    [],
  )

  const hasAnyActivity =
    events.length > 0 || progress.totalPoints > 0 || concepts.length > 0 || quizzes.length > 0

  const hero = (
    <ProgressHero name={soul?.name} examDate={soul?.examDate} examGoal={soul?.examGoal} />
  )

  return (
    <PageShell
      title={copy.nav.progress}
      back={<SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />}
      actions={
        gamification && loaded ? <ProgressPosterButton payload={posterPayload} /> : null
      }
    >
      <div
        data-slot="progress-route"
        data-gamification={gamification ? 'on' : 'off'}
        className="flex min-w-0 flex-col gap-6"
      >
        {!gamification ? (
          <>
            {hero}
            <ProgressGamificationOff />
            <ProgressGuide />
          </>
        ) : !loaded ? (
          <ProgressSkeleton />
        ) : !hasAnyActivity ? (
          <>
            {hero}
            <ProgressNewLearner state={missions} />
            <ProgressGuide />
          </>
        ) : (
          <>
            {hero}
            {brokenNotice ? <StreakBrokenNotice /> : null}

            <PageSection
              eyebrow={copy.progress.overviewEyebrow}
              title={copy.progress.todayTitle}
              description={copy.progress.description}
            >
              <TodayCluster
                missions={missions}
                streak={progress.streak}
                days={days}
                todayPoints={progress.todayPoints}
                dailyGoal={dailyGoal}
                totalPoints={progress.totalPoints}
              />
            </PageSection>

            <PageSection
              eyebrow={copy.progress.momentumEyebrow}
              title={copy.progress.momentumTitle}
              description={copy.progress.momentumDescription}
            >
              <RankLadder totalPoints={progress.totalPoints} />
            </PageSection>

            <PageSection
              eyebrow={copy.progress.masteryEyebrow}
              title={copy.progress.masteryTitle}
              description={copy.progress.masteryDescription}
            >
              <MasteryMap concepts={concepts} onSelect={setSelectedConcept} />
            </PageSection>

            <PageSection
              eyebrow={copy.progress.quizHistoryEyebrow}
              title={copy.progress.quizHistoryTitle}
              description={copy.progress.quizHistoryDescription}
            >
              {quizzes.length === 0 ? (
                <QuizHistoryEmpty />
              ) : (
                <ItemGroup className="gap-2.5">
                  {quizzes.slice(0, 20).map((record) => (
                    <QuizHistoryItem key={record.id} record={record} />
                  ))}
                </ItemGroup>
              )}
            </PageSection>

            <ProgressGuide />
          </>
        )}
      </div>

      <ConceptActions
        concept={selectedConcept}
        onOpenChange={(open) => {
          if (!open) setSelectedConcept(null)
        }}
        onRevise={handleRevise}
        onQuiz={handleQuiz}
      />

      {quizConcept ? (
        <QuizLauncher
          key={quizConcept.id}
          ref={quizLauncherRef}
          showTrigger={false}
          threadId={`progress:${quizConcept.id}`}
          messages={EMPTY_MESSAGES}
          initialTopic={quizConcept.name}
          ensureThread={() => ensureQuizThread(quizConcept.id, quizConcept.name)}
          onReExplain={(message) => {
            const name = quizConcept.name
            setQuizConcept(null)
            void startReviseChat(message, name)
          }}
          onOpenChange={(open) => {
            if (!open) setQuizConcept(null)
          }}
        />
      ) : null}
    </PageShell>
  )
}
