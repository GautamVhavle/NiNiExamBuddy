// src/components/experience/ExamCountdown.tsx, a thin pencil ribbon under the
// desk empty state (docs/design-system.md §3, §7 Chat). Renders only while
// there is a future exam date; static under reduced motion, no timers.
import { PencilIcon } from 'lucide-react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { examCountdown, useLocalDate } from '@/lib/desk'

export type ExamCountdownProps = {
  examDate?: string
  examGoal?: string
  className?: string
}

export function ExamCountdown({ examDate, examGoal, className }: ExamCountdownProps) {
  const today = useLocalDate()
  const info = examCountdown(examDate, today)
  if (!info) return null

  const goal = examGoal?.trim() ?? ''
  const template = info.days === 0
    ? goal.length > 0
      ? copy.rituals.examCountdown.todayWithGoal
      : copy.rituals.examCountdown.today
    : goal.length > 0
      ? copy.rituals.examCountdown.withGoal
      : copy.rituals.examCountdown.line
  const line = template
    .replace('{goal}', () => goal)
    .replace('{date}', () => info.examDateLabel)
    .replace('{days}', () => String(info.days))

  return (
    <div
      data-slot="exam-countdown"
      data-days={info.days}
      className={cn(
        'inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-[4px] border border-foreground/30 bg-hl-1 px-2.5 py-1 font-hand text-xs leading-snug font-bold text-hl-ink shadow-ink',
        className,
      )}
    >
      <PencilIcon aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">{line}</span>
    </div>
  )
}
