// Goals.tsx, Settings › Padhai goals (Task 8.3 + Task 10.4): gamification
// switch, daily goal slider with a truthful readout + next-rank context, and
// the existing Soul exam month with a live ExamCountdown preview.
import { useEffect, useId, useRef, useState } from 'react'
import { CalendarDaysIcon, TrophyIcon } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from 'cn'
import { SoulSchema } from '@shared/schemas'
import type { Soul } from '@shared/types'
import { PixelGlyph } from '@/components/brand/PixelGlyph'
import { ExamCountdown } from '@/components/experience/ExamCountdown'
import { PageSection } from '@/components/layout/PageSection'
import { SettingRow } from '@/components/layout/SettingRow'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ItemGroup } from '@/components/ui/item'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { copy, pickLine } from '@/copy'
import { nextRankFor, rankFor, useProgress } from '@/features/progress/record'
import { examCountdown, useLocalDate } from '@/lib/desk'
import { saveSoul, useSoul } from '@/lib/repos/soul'
import type { DailyGoal } from '@/stores/settings'
import { useSettings } from '@/stores/settings'
import { useSavedFlash } from '../SavedNotice'

const GOAL_VALUES: readonly DailyGoal[] = [20, 50, 100]
const MONTH_VALUE = /^\d{4}-(0[1-9]|1[0-2])$/
const DATE_VALUE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

function isMonthValue(value: string): boolean {
  return value.length === 0 || MONTH_VALUE.test(value)
}

function isPreviewDateValue(value: string): boolean {
  return MONTH_VALUE.test(value) || DATE_VALUE.test(value)
}

export type DailyGoalControlProps = {
  value: DailyGoal
  onChange: (next: DailyGoal) => void
  className?: string
}

/** 20 / 50 / 100 daily goal slider with 44 px stop buttons and a plain readout. */
export function DailyGoalControl({ value, onChange, className }: DailyGoalControlProps) {
  const section = copy.settings.goals
  const selectedIndex = Math.max(0, GOAL_VALUES.indexOf(value))
  const selectedGoal = GOAL_VALUES[selectedIndex] ?? 20
  const selectedMeta =
    section.dailyGoals[String(selectedGoal) as keyof typeof section.dailyGoals]

  const changeIndex = (index: number) => {
    const next = GOAL_VALUES[index]
    if (next && next !== value) onChange(next)
  }

  return (
    <div
      data-slot="goals-daily-goal-control"
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-xl border-2 border-foreground/80 bg-paper p-3 text-foreground shadow-ink',
        className,
      )}
    >
      <Slider
        className="min-w-0 pt-2 [&_[data-slot=slider-thumb]]:size-5 [&_[data-slot=slider-thumb]]:after:-inset-3 [&_[data-slot=slider-track]]:h-2"
        min={0}
        max={GOAL_VALUES.length - 1}
        step={1}
        value={[selectedIndex]}
        getAriaValueText={(_, nextIndex) =>
          section.goalSliderValue.replace(
            '{goal}',
            String(GOAL_VALUES[nextIndex] ?? selectedGoal),
          )
        }
        onValueChange={(next) => {
          const index = Array.isArray(next) ? next[0] : next
          if (typeof index === 'number') changeIndex(index)
        }}
        aria-label={section.dailyGoalSliderAria}
      />
      <div
        className="grid min-w-0 grid-cols-3 gap-1.5"
        role="group"
        aria-label={section.dailyGoalAria}
      >
        {GOAL_VALUES.map((goal, index) => {
          const meta =
            section.dailyGoals[String(goal) as keyof typeof section.dailyGoals]
          const active = index === selectedIndex
          return (
            <button
              key={goal}
              type="button"
              aria-pressed={active}
              onClick={() => changeIndex(index)}
              className={cn(
                'flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border-2 px-1.5 py-1 text-center transition-colors duration-150 ease-out outline-none focus-visible:ring-3 focus-visible:ring-ring motion-reduce:transition-none',
                active
                  ? 'border-primary bg-hl-1 text-hl-ink shadow-ink'
                  : 'border-border bg-background/60 text-foreground hover:bg-muted/50',
              )}
            >
              <span className="font-display text-lg leading-none">{meta.label}</span>
              <span className="min-w-0 text-[0.65rem] leading-tight font-semibold wrap-break-word">
                {section.pointsUnit}
              </span>
            </button>
          )
        })}
      </div>
      <p className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
        {selectedMeta.description}
      </p>
    </div>
  )
}

export type GoalsSummaryProps = {
  dailyGoal: DailyGoal
  gamification: boolean
  totalPoints: number
  className?: string
}

/**
 * Plain Hinglish readout. The old points constants cannot truthfully promise
 * exact quiz/stamp conversions (daily caps differ), so this shows the daily
 * target plus the next-rank context instead of inventing conversions.
 */
export function GoalsSummary({
  dailyGoal,
  gamification,
  totalPoints,
  className,
}: GoalsSummaryProps) {
  const section = copy.settings.goals
  const rank = rankFor(totalPoints)
  const nextRank = nextRankFor(rank)
  const remaining = nextRank ? Math.max(0, nextRank.min - totalPoints) : 0
  const rankLine = nextRank
    ? copy.progress.rankNext
        .replace('{rank}', nextRank.label)
        .replace('{remaining}', String(remaining))
    : copy.progress.rankMax

  return (
    <div
      data-slot="goals-readout"
      className={cn(
        'flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-paper px-3 py-2.5',
        className,
      )}
    >
      <p className="min-w-0 font-hand text-base leading-snug font-bold text-foreground wrap-break-word">
        {section.goalReadout.replace('{goal}', String(dailyGoal))}
      </p>
      <p className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
        {rankLine}
      </p>
      {!gamification ? (
        <p className="min-w-0 font-hand text-xs leading-snug font-bold text-muted-foreground wrap-break-word">
          {section.rankPaused}
        </p>
      ) : null}
    </div>
  )
}

export type ExamDatePreviewProps = {
  examDate?: string
  examGoal?: string
  className?: string
}

/** Live countdown preview built from the existing Soul exam month + goal. */
export function ExamDatePreview({ examDate, examGoal, className }: ExamDatePreviewProps) {
  const section = copy.settings.goals
  const today = useLocalDate()
  const value = examDate?.trim() ?? ''

  if (value.length === 0) {
    return (
      <p
        data-slot="goals-exam-preview"
        data-state="empty"
        className={cn(
          'min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word',
          className,
        )}
      >
        {section.examDateEmptyNote}
      </p>
    )
  }

  if (!isPreviewDateValue(value)) {
    return (
      <p
        data-slot="goals-exam-preview"
        data-state="invalid"
        className={cn(
          'min-w-0 text-xs leading-snug text-destructive wrap-break-word',
          className,
        )}
      >
        {section.examDateInvalid}
      </p>
    )
  }

  const info = examCountdown(value, today)
  if (!info) {
    return (
      <p
        data-slot="goals-exam-preview"
        data-state="past"
        className={cn(
          'min-w-0 rounded-lg border border-border bg-paper px-3 py-2 text-xs leading-snug text-foreground wrap-break-word',
          className,
        )}
      >
        {section.examPastNote}
      </p>
    )
  }

  return (
    <div
      data-slot="goals-exam-preview"
      data-state={info.days === 0 ? 'today' : 'future'}
      className={cn('flex min-w-0 flex-col gap-1.5', className)}
    >
      <span className="min-w-0 font-hand text-xs leading-snug font-bold text-muted-foreground wrap-break-word">
        {section.examPreviewLabel}
      </span>
      <ExamCountdown examDate={value} examGoal={examGoal} className="self-start" />
      {info.days === 0 ? (
        <p className="min-w-0 rounded-lg border border-border bg-paper px-3 py-2 text-xs leading-snug text-foreground wrap-break-word">
          {section.examTodayNote}
        </p>
      ) : null}
    </div>
  )
}

export default function GoalsSection() {
  const gamification = useSettings((state) => state.gamification)
  const dailyGoal = useSettings((state) => state.dailyGoal)
  const setSettings = useSettings((state) => state.set)
  const flash = useSavedFlash()
  const section = copy.settings.goals
  const helpers = copy.settings.helpers
  const soul = useSoul()
  const progress = useProgress()
  const examDateId = useId()
  const examHintId = useId()
  const [examDateDraft, setExamDateDraft] = useState<string | null>(null)
  const [examDateError, setExamDateError] = useState<string | null>(null)
  const examSaveSeq = useRef(0)
  const examDateValue = examDateDraft ?? soul?.examDate ?? ''

  useEffect(() => {
    setExamDateDraft(soul?.examDate ?? '')
    setExamDateError(null)
  }, [soul?.examDate, soul?.updatedAt])

  const changeExamDate = (value: string) => {
    setExamDateDraft(value)
    setExamDateError(null)
    if (!isMonthValue(value)) {
      setExamDateError(section.examDateInvalid)
      return
    }
    const base = soul
    if (!base) return
    const next: Soul = {
      ...base,
      examDate: value.length > 0 ? value : undefined,
      updatedAt: Date.now(),
    }
    if (!SoulSchema.safeParse(next).success) {
      setExamDateError(section.examDateSaveFailed)
      return
    }
    const seq = ++examSaveSeq.current
    void saveSoul(next).then((ok) => {
      if (seq !== examSaveSeq.current) return
      if (ok) {
        flash()
        return
      }
      setExamDateError(section.examDateSaveFailed)
      setExamDateDraft(base.examDate ?? '')
    })
  }

  return (
    <PageSection
      eyebrow={section.eyebrow}
      title={section.title}
      description={section.description}
      className="gap-5"
    >
      <ItemGroup className="gap-2.5">
        <SettingRow
          icon={<TrophyIcon />}
          title={section.gamificationTitle}
          description={pickLine(helpers.gamification, 'settings-gamification')}
          htmlFor="settings-gamification"
          actions={
            <Switch
              className="after:-inset-x-3 after:-inset-y-3.5"
              id="settings-gamification"
              aria-label={section.gamificationTitle}
              checked={gamification}
              onCheckedChange={(checked) => {
                setSettings({ gamification: checked })
                flash()
              }}
            />
          }
        />
      </ItemGroup>

      {!gamification ? (
        <p className="min-w-0 rounded-lg border border-warning/60 bg-warning/10 px-3 py-2 font-hand text-sm font-bold text-foreground wrap-break-word">
          {section.hiddenNote}
        </p>
      ) : null}

      <FieldGroup className="gap-5">
        <Field className="min-w-0">
          <FieldLabel className="gap-2">
            <PixelGlyph glyph="flame" size={20} active={gamification} />
            {section.dailyGoalTitle}
          </FieldLabel>
          <FieldDescription>{section.dailyGoalHelper}</FieldDescription>
          <DailyGoalControl
            value={dailyGoal}
            onChange={(next) => {
              if (next === dailyGoal) return
              setSettings({ dailyGoal: next })
              flash()
            }}
          />
          <GoalsSummary
            dailyGoal={dailyGoal}
            gamification={gamification}
            totalPoints={progress.totalPoints}
          />
        </Field>

        <Field className="min-w-0" data-invalid={examDateError ? true : undefined}>
          <FieldLabel className="gap-2" htmlFor={examDateId}>
            <CalendarDaysIcon
              aria-hidden="true"
              className="size-4 text-muted-foreground"
            />
            {section.examDateTitle}
          </FieldLabel>
          <Input
            id={examDateId}
            type="month"
            value={examDateValue}
            disabled={!soul}
            aria-label={section.examDateAria}
            aria-invalid={examDateError ? true : undefined}
            aria-describedby={examHintId}
            className="h-11 text-base md:text-base"
            onChange={(event) => changeExamDate(event.target.value)}
          />
          {examDateError ? (
            <FieldError id={examHintId} className="font-hand font-bold">
              {examDateError}
            </FieldError>
          ) : (
            <FieldDescription id={examHintId}>
              {soul ? section.examDateHint : section.examDateNoSoul}
            </FieldDescription>
          )}
          {soul ? (
            <ExamDatePreview examDate={examDateValue} examGoal={soul.examGoal} />
          ) : (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-fit"
              nativeButton={false}
              render={<Link to="/settings/profile" />}
            >
              {section.examDateGoProfile}
            </Button>
          )}
        </Field>
      </FieldGroup>
    </PageSection>
  )
}
