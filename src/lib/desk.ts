// src/lib/desk.ts, shared desk helpers (docs/design-system.md §3, §7 Chat):
// time-of-day buckets, local calendar day keys and the exam countdown.
// All day math is local-calendar safe (never `new Date('YYYY-MM-DD')`, which
// parses as UTC midnight and can flip a day early or late).
import { useEffect, useState } from 'react'

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night' | 'lateNight'

const DAY_MS = 86_400_000
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const MONTH_PATTERN = /^(\d{4})-(\d{2})$/
const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

/** Buckets match the copy deck: 05-11 morning, 11-17 afternoon, 17-22 evening, 22-02 night, 02-05 lateNight. */
export function timeOfDay(now: Date = new Date()): TimeOfDay {
  const hour = now.getHours()
  if (hour >= 5 && hour < 11) return 'morning'
  if (hour >= 11 && hour < 17) return 'afternoon'
  if (hour >= 17 && hour < 22) return 'evening'
  if (hour >= 22 || hour < 2) return 'night'
  return 'lateNight'
}

/** Local calendar day as `YYYY-MM-DD` (same shape as `localDateStamp`). */
export function localDateKey(now: Date = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

type ExamDateParts = {
  year: number
  month: number
  day: number
  monthOnly: boolean
}

function parseExamDate(raw: string): ExamDateParts | null {
  const value = raw.trim()
  const dateMatch = DATE_PATTERN.exec(value)
  if (dateMatch) {
    const year = Number(dateMatch[1])
    const month = Number(dateMatch[2])
    const day = Number(dateMatch[3])
    const check = new Date(year, month - 1, day)
    if (
      month < 1 ||
      month > 12 ||
      day < 1 ||
      day > 31 ||
      check.getFullYear() !== year ||
      check.getMonth() !== month - 1 ||
      check.getDate() !== day
    ) {
      return null
    }
    return { year, month, day, monthOnly: false }
  }
  const monthMatch = MONTH_PATTERN.exec(value)
  if (monthMatch) {
    const year = Number(monthMatch[1])
    const month = Number(monthMatch[2])
    if (month < 1 || month > 12) return null
    // Existing Soul.examDate is collected with a month input (YYYY-MM); treat
    // that month as the deadline (its last local day) so the ribbon stays
    // useful all month and hides after it ends.
    const lastDay = new Date(year, month, 0).getDate()
    return { year, month, day: lastDay, monthOnly: true }
  }
  return null
}

/**
 * Days left until the exam date (`0` means today) plus the display label.
 * Accepts `YYYY-MM-DD` (parsed as local midnight) and the month-only
 * `YYYY-MM` stored by onboarding/settings. Invalid or past dates return null.
 */
export function examCountdown(
  examDate: string | undefined,
  now: Date = new Date(),
): { days: number; examDateLabel: string } | null {
  if (!examDate || Number.isNaN(now.getTime())) return null
  const parsed = parseExamDate(examDate)
  if (!parsed) return null
  const targetDay = Date.UTC(parsed.year, parsed.month - 1, parsed.day)
  const currentDay = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const days = Math.round((targetDay - currentDay) / DAY_MS)
  if (days < 0) return null
  const monthLabel = MONTH_LABELS[parsed.month - 1] ?? ''
  const examDateLabel = parsed.monthOnly
    ? `${monthLabel} ${parsed.year}`
    : `${parsed.day} ${monthLabel} ${parsed.year}`
  return { days, examDateLabel }
}

/**
 * Local date that refreshes on mount and when the tab regains focus or
 * visibility (no midnight timer). `DeskNote` and `ExamCountdown` use it so the
 * daily line and countdown stay correct without any background loop.
 */
export function useLocalDate(): Date {
  const [today, setToday] = useState<Date>(() => new Date())

  useEffect(() => {
    const refresh = () => {
      const next = new Date()
      setToday((current) =>
        localDateKey(current) === localDateKey(next) ? current : next,
      )
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return today
}
