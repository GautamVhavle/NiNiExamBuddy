// src/features/progress/record.ts, Dimaag Points recorder, daily caps, streaks,
// ranks and the live `useProgress` hook (PLAN §4.2, docs/ai-engineering.md §8).
// All writes go through one serial queue so caps and rank crossings stay exact
// when two events land together (e.g. last quiz answer + quiz-complete).
import { useEffect, useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { DAILY_MISSIONS, POINTS, RANKS, STREAK_DAY_MIN_POINTS } from '@shared/progress'
import type { DailyGoal } from '@/stores/settings'
import { useSettings } from '@/stores/settings'
import { addProgressEvent, listProgressEvents, localDay } from '@/lib/repos/progress'
import { scopedKey } from '@/lib/user-scope'
import type { ProgressEvent } from '@/lib/repos/progress'
import { announceRankUp } from './rank-up'

/** A reply must be at least this long to count as a learn-turn. */
export const LEARN_TURN_MIN_CHARS = 200

export type Rank = (typeof RANKS)[number]
export type ProgressEventType = ProgressEvent['type']
export type ProgressCorrectness = 'first-try' | 'after-nudge'

export type ProgressEventInput = {
  type: ProgressEventType
  correctness?: ProgressCorrectness
}

export type RecordProgressResult = {
  pointsAdded: number
  streakChanged: boolean
  rankUp?: Rank
  /** Daily mission bonus awarded by this event (0/undefined when none). */
  missionBonus?: number
  /** True when this event completed today's three missions and paid the bonus. */
  missionCompleted?: boolean
  /** True when this event pushed today's points from below to at/above the goal. */
  dailyGoalMet?: boolean
}

/** Stable id so two open tabs can never pay today's mission bonus twice. */
function missionBonusEventId(day: string): string {
  return `mission-complete:${day}`
}

export type DailyMissionProgress = {
  id: (typeof DAILY_MISSIONS)[number]['id']
  event: ProgressEventType
  target: number
  count: number
  done: boolean
}

export type DailyMissionState = {
  day: string
  missions: DailyMissionProgress[]
  completed: number
  total: number
  allDone: boolean
  bonusClaimed: boolean
}

export type ProgressSummary = {
  todayPoints: number
  totalPoints: number
  streak: number
  rank: Rank
  nextRank: Rank | null
  dailyGoal: DailyGoal
}

export type DayStatus = {
  day: string
  qualified: boolean
  isToday: boolean
}

export const STREAK_SNAPSHOT_KEY = 'nini:progress:streak-v1'
export const LEARNED_TURNS_KEY = 'nini:progress:learned-turns-v1'
export const GOT_IT_KEY = 'nini:progress:got-it-v1'
const DEDUPE_LIMIT = 200

// ---------------------------------------------------------------------------
// Day keys & streak math (pure)
// ---------------------------------------------------------------------------

/** Previous local calendar day for a YYYY-MM-DD key. */
export function previousDay(day: string): string {
  const [year, month, date] = day.split('-').map(Number)
  if (!year || !month || !date) return day
  const value = new Date(year, month - 1, date)
  value.setDate(value.getDate() - 1)
  return localDay(value.getTime())
}

function qualifyingDays(events: readonly ProgressEvent[]): Set<string> {
  const pointsByDay = new Map<string, number>()
  const qualifying = new Set<string>()
  for (const event of events) {
    if (event.type === 'quiz-complete') qualifying.add(event.day)
    pointsByDay.set(event.day, (pointsByDay.get(event.day) ?? 0) + event.points)
  }
  for (const [day, points] of pointsByDay) {
    if (points >= STREAK_DAY_MIN_POINTS) qualifying.add(day)
  }
  return qualifying
}

/** A day counts for the streak with ≥ `STREAK_DAY_MIN_POINTS` points or any completed quiz. */
export function dayQualifies(events: readonly ProgressEvent[], day: string): boolean {
  let points = 0
  for (const event of events) {
    if (event.day !== day) continue
    if (event.type === 'quiz-complete') return true
    points += event.points
  }
  return points >= STREAK_DAY_MIN_POINTS
}

/**
 * Current streak: consecutive qualifying days ending today when today already
 * qualifies, otherwise consecutive qualifying days ending yesterday (so the
 * chain stays alive until the end of today).
 */
export function computeStreak(
  events: readonly ProgressEvent[],
  today: string = localDay(),
): number {
  const qualifying = qualifyingDays(events)
  let cursor = qualifying.has(today) ? today : previousDay(today)
  let streak = 0
  // Bounded by the number of days present in the log.
  while (qualifying.has(cursor) && streak <= qualifying.size) {
    streak += 1
    cursor = previousDay(cursor)
  }
  return streak
}

/** Most recent qualifying day of the current streak (today or yesterday), else null. */
function streakEndDay(events: readonly ProgressEvent[], today: string): string | null {
  if (dayQualifies(events, today)) return today
  const yesterday = previousDay(today)
  return dayQualifies(events, yesterday) ? yesterday : null
}

/** Last `count` local days (oldest first) with qualification flags for the streak markers. */
export function recentDayStatuses(
  events: readonly ProgressEvent[],
  today: string = localDay(),
  count = 7,
): DayStatus[] {
  const qualifying = qualifyingDays(events)
  const keys: string[] = []
  let cursor = today
  for (let index = 0; index < count; index += 1) {
    keys.unshift(cursor)
    cursor = previousDay(cursor)
  }
  return keys.map((day) => ({
    day,
    qualified: qualifying.has(day),
    isToday: day === today,
  }))
}

// ---------------------------------------------------------------------------
// Points, caps & ranks (pure)
// ---------------------------------------------------------------------------

export function basePointsFor(event: ProgressEventInput): number {
  switch (event.type) {
    case 'learn-turn':
      return POINTS.learnTurn
    case 'got-it':
      return POINTS.gotIt
    case 'quiz-answer':
      return event.correctness === 'after-nudge' ? POINTS.quizAfterNudge : POINTS.quizFirstTry
    case 'quiz-complete':
      return POINTS.quizComplete
    case 'mission-complete':
      return POINTS.dailyMissionBonus
    default:
      return 0
  }
}

const DAILY_CAP: Partial<Record<ProgressEventType, number>> = {
  'learn-turn': POINTS.learnTurnDailyCap,
  'got-it': POINTS.gotItDailyCap,
  'mission-complete': POINTS.dailyMissionBonus,
}

export function pointsForTypeOnDay(
  events: readonly ProgressEvent[],
  type: ProgressEventType,
  day: string,
): number {
  let total = 0
  for (const event of events) {
    if (event.day === day && event.type === type) total += event.points
  }
  return total
}

/** Today's three small missions + whether the one-time bonus event was paid. */
export function dailyMissionStatus(
  events: readonly ProgressEvent[],
  day: string = localDay(),
): DailyMissionState {  const missions = DAILY_MISSIONS.map((mission) => {
    const count = Math.min(
      mission.target,
      events.filter((event) => event.day === day && event.type === mission.event).length,
    )
    return {
      id: mission.id,
      event: mission.event as ProgressEventType,
      target: mission.target,
      count,
      done: count >= mission.target,
    }
  })
  const completed = missions.filter((mission) => mission.done).length
  return {
    day,
    missions,
    completed,
    total: missions.length,
    allDone: completed === missions.length,
    bonusClaimed: events.some((event) => event.day === day && event.type === 'mission-complete'),
  }
}

/** Points this event would earn today, respecting per-type daily caps (partial allowed). */
export function pointsForToday(
  events: readonly ProgressEvent[],
  input: ProgressEventInput,
  day: string = localDay(),
): number {
  const base = basePointsFor(input)
  if (base <= 0) return 0
  const cap = DAILY_CAP[input.type]
  if (cap === undefined) return base
  const used = pointsForTypeOnDay(events, input.type, day)
  return Math.max(0, Math.min(base, cap - used))
}

export function sumPoints(events: readonly ProgressEvent[]): number {
  let total = 0
  for (const event of events) total += event.points
  return total
}

export function pointsForDay(events: readonly ProgressEvent[], day: string): number {
  let total = 0
  for (const event of events) {
    if (event.day === day) total += event.points
  }
  return total
}

export function rankIndexFor(totalPoints: number): number {
  let index = 0
  for (let cursor = 0; cursor < RANKS.length; cursor += 1) {
    const rank = RANKS[cursor]
    if (rank && totalPoints >= rank.min) index = cursor
  }
  return index
}

export function rankFor(totalPoints: number): Rank {
  return RANKS[rankIndexFor(totalPoints)] ?? RANKS[0]
}

export function nextRankFor(rank: Rank): Rank | null {
  const index = RANKS.findIndex((item) => item.id === rank.id)
  if (index < 0 || index + 1 >= RANKS.length) return null
  return RANKS[index + 1] ?? null
}

export function summarizeProgress(
  events: readonly ProgressEvent[],
  dailyGoal: DailyGoal,
  today: string = localDay(),
): ProgressSummary {
  const totalPoints = sumPoints(events)
  const rank = rankFor(totalPoints)
  return {
    todayPoints: pointsForDay(events, today),
    totalPoints,
    streak: computeStreak(events, today),
    rank,
    nextRank: nextRankFor(rank),
    dailyGoal,
  }
}

// ---------------------------------------------------------------------------
// Streak-break snapshot (localStorage; only shows `streakBroken` once)
// ---------------------------------------------------------------------------

type StreakSnapshot = {
  streak: number
  lastQualifiedDay: string | null
  noticeShownFor: string | null
  pendingNotice: boolean
}

function localStorageSafe(): Storage | null {
  try {
    if (typeof window === 'undefined') return null
    return window.localStorage
  } catch {
    // localStorage can throw in restricted frames / private mode.
    return null
  }
}

function readSnapshot(): StreakSnapshot | null {
  try {
    const raw = localStorageSafe()?.getItem(scopedKey(STREAK_SNAPSHOT_KEY))
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    const value = parsed as Partial<StreakSnapshot>
    return {
      streak:
        typeof value.streak === 'number' && Number.isFinite(value.streak) ? value.streak : 0,
      lastQualifiedDay: typeof value.lastQualifiedDay === 'string' ? value.lastQualifiedDay : null,
      noticeShownFor: typeof value.noticeShownFor === 'string' ? value.noticeShownFor : null,
      pendingNotice: value.pendingNotice === true,
    }
  } catch {
    return null
  }
}

function writeSnapshot(snapshot: StreakSnapshot): void {
  try {
    localStorageSafe()?.setItem(scopedKey(STREAK_SNAPSHOT_KEY), JSON.stringify(snapshot))
  } catch {
    // Snapshot persistence is best-effort; streaks still work from events.
  }
}

function snapshotsEqual(a: StreakSnapshot | null, b: StreakSnapshot): boolean {
  if (!a) return false
  return (
    a.streak === b.streak &&
    a.lastQualifiedDay === b.lastQualifiedDay &&
    a.noticeShownFor === b.noticeShownFor &&
    a.pendingNotice === b.pendingNotice
  )
}

/**
 * Saves the current streak and detects a break: if the last snapshot had a
 * live streak (> 0), its qualifying day still exists in the log, and the
 * current streak is 0, a pending "streak broken" notice is queued once for
 * that last qualifying day. Returns true when this call queued a new notice.
 */
export function syncStreakSnapshot(
  events: readonly ProgressEvent[],
  today: string = localDay(),
): boolean {
  const previous = readSnapshot()
  const streak = computeStreak(events, today)
  const endDay = streakEndDay(events, today)
  let lastQualifiedDay = previous?.lastQualifiedDay ?? null
  let noticeShownFor = previous?.noticeShownFor ?? null
  let pendingNotice = previous?.pendingNotice ?? false
  let brokeNow = false

  if (streak > 0) {
    lastQualifiedDay = endDay
  } else {
    const wasLive = (previous?.streak ?? 0) > 0
    const lastDayStillQualifies =
      lastQualifiedDay !== null && dayQualifies(events, lastQualifiedDay)
    if (
      wasLive &&
      lastDayStillQualifies &&
      lastQualifiedDay !== null &&
      noticeShownFor !== lastQualifiedDay
    ) {
      brokeNow = true
      pendingNotice = true
      noticeShownFor = lastQualifiedDay
    }
    if (!lastDayStillQualifies) {
      // Data was wiped or storage was empty, reset quietly, never guilt-trip.
      lastQualifiedDay = null
      pendingNotice = false
    }
  }

  const next: StreakSnapshot = { streak, lastQualifiedDay, noticeShownFor, pendingNotice }
  if (!snapshotsEqual(previous, next)) writeSnapshot(next)
  return brokeNow
}

/** Returns true once per break; persists the consumption across reloads. */
export function consumeStreakBrokenNotice(): boolean {
  const snapshot = readSnapshot()
  if (!snapshot?.pendingNotice) return false
  writeSnapshot({ ...snapshot, pendingNotice: false })
  return true
}

export function clearStreakSnapshot(): void {
  try {
    localStorageSafe()?.removeItem(scopedKey(STREAK_SNAPSHOT_KEY))
  } catch {
    // Ignore blocked storage.
  }
}

/** Current snapshot (probes / debugging). */
export function readStreakSnapshot(): StreakSnapshot | null {
  return readSnapshot()
}

// ---------------------------------------------------------------------------
// Once-per-turn dedupe (localStorage-backed, capped)
// ---------------------------------------------------------------------------

const memoryDedupe = new Map<string, Set<string>>()

function readStoredList(key: string): string[] {
  try {
    const raw = localStorageSafe()?.getItem(scopedKey(key))
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is string => typeof item === 'string')
  } catch {
    return []
  }
}

function dedupeSet(key: string): Set<string> {
  let set = memoryDedupe.get(key)
  if (set) return set
  set = new Set(readStoredList(key))
  memoryDedupe.set(key, set)
  return set
}

function claimDedupe(key: string, id: string): boolean {
  const trimmed = id.trim()
  if (!trimmed) return false
  const set = dedupeSet(key)
  if (set.has(trimmed)) return false
  set.add(trimmed)
  if (set.size > DEDUPE_LIMIT) {
    const oldest = set.values().next().value
    if (typeof oldest === 'string') set.delete(oldest)
  }
  try {
    localStorageSafe()?.setItem(scopedKey(key), JSON.stringify([...set]))
  } catch {
    // Memory set still dedupes for this session.
  }
  return true
}

/** One learn-turn per user message: returns true the first time this turn is claimed. */
export function claimLearnTurn(userMessageId: string): boolean {
  return claimDedupe(LEARNED_TURNS_KEY, userMessageId)
}

/** One +5 got-it per assistant reply, even if stamps are switched back and forth. */
export function claimGotIt(messageId: string): boolean {
  return claimDedupe(GOT_IT_KEY, messageId)
}

/** Clears the in-memory dedupe caches and stored claims (probes / data reset). */
export function resetProgressClaims(): void {
  memoryDedupe.clear()
  try {
    localStorageSafe()?.removeItem(scopedKey(LEARNED_TURNS_KEY))
    localStorageSafe()?.removeItem(scopedKey(GOT_IT_KEY))
  } catch {
    // Ignore blocked storage.
  }
}

// ---------------------------------------------------------------------------
// Recorder
// ---------------------------------------------------------------------------

const EMPTY_RESULT: RecordProgressResult = { pointsAdded: 0, streakChanged: false }

let recordQueue: Promise<void> = Promise.resolve()

type FinishProgressInput = {
  nextEvents: ProgressEvent[]
  day: string
  basePoints: number
  bonusPoints: number
  qualifiedBefore: boolean
  dayPointsBefore: number
  goal: number
  beforeIndex: number
}

function finishProgressWrite({
  nextEvents,
  day,
  basePoints,
  bonusPoints,
  qualifiedBefore,
  dayPointsBefore,
  goal,
  beforeIndex,
}: FinishProgressInput): RecordProgressResult {
  const totalAfter = sumPoints(nextEvents)
  const afterIndex = rankIndexFor(totalAfter)
  const streakChanged = !qualifiedBefore && dayQualifies(nextEvents, day)
  syncStreakSnapshot(nextEvents, day)

  const result: RecordProgressResult = { pointsAdded: basePoints, streakChanged }
  if (bonusPoints > 0) {
    result.missionBonus = bonusPoints
    result.missionCompleted = true
  }
  if (dayPointsBefore < goal && pointsForDay(nextEvents, day) >= goal) {
    result.dailyGoalMet = true
  }
  if (afterIndex > beforeIndex) {
    const rankUp = rankFor(totalAfter)
    result.rankUp = rankUp
    announceRankUp(rankUp)
  }
  return result
}

/**
 * Applies one progress event: computes capped points, writes the event, pays
 * today's mission bonus when the third mission lands, updates the streak
 * snapshot, announces a crossed rank and reports streak/goal crossings. No-op
 * when gamification is off.
 */
export function recordProgress(event: ProgressEventInput): Promise<RecordProgressResult> {
  const run = recordQueue.then(() => recordProgressNow(event))
  recordQueue = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

async function recordProgressNow(event: ProgressEventInput): Promise<RecordProgressResult> {
  try {
    if (!useSettings.getState().gamification) return { ...EMPTY_RESULT }
    if (event.type === 'mission-complete') return { ...EMPTY_RESULT }
    const at = Date.now()
    const day = localDay(at)
    const existing = await listProgressEvents()
    const pointsAdded = pointsForToday(existing, event, day)
    if (pointsAdded <= 0) return { ...EMPTY_RESULT }

    const goal = useSettings.getState().dailyGoal
    const dayPointsBefore = pointsForDay(existing, day)
    const qualifiedBefore = dayQualifies(existing, day)
    const beforeIndex = rankIndexFor(sumPoints(existing))
    const saved = await addProgressEvent({ type: event.type, points: pointsAdded, at, day })
    const nextEvents = [...existing, saved]

    let bonusPoints = 0
    const missions = dailyMissionStatus(nextEvents, day)
    if (missions.allDone && !missions.bonusClaimed) {
      bonusPoints = POINTS.dailyMissionBonus
      const bonusEvent = await addProgressEvent({
        id: missionBonusEventId(day),
        type: 'mission-complete',
        points: bonusPoints,
        at: at + 1,
        day,
      })
      nextEvents.push(bonusEvent)
    }

    return finishProgressWrite({
      nextEvents,
      day,
      basePoints: pointsAdded,
      bonusPoints,
      qualifiedBefore,
      dayPointsBefore,
      goal,
      beforeIndex,
    })
  } catch {
    // Progress must never break chat or quiz flows.
    return { ...EMPTY_RESULT }
  }
}

/**
 * Legacy repair: if today's missions were already done before the mission
 * bonus shipped (or restored from an older backup), pay the one-time bonus
 * once and announce it. Serialized with all other progress writes.
 */
export function claimDailyMissionBonus(): Promise<RecordProgressResult> {
  const run = recordQueue.then(() => claimDailyMissionBonusNow())
  recordQueue = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

async function claimDailyMissionBonusNow(): Promise<RecordProgressResult> {
  try {
    if (!useSettings.getState().gamification) return { ...EMPTY_RESULT }
    const at = Date.now()
    const day = localDay(at)
    const existing = await listProgressEvents()
    const missions = dailyMissionStatus(existing, day)
    if (!missions.allDone || missions.bonusClaimed) return { ...EMPTY_RESULT }

    const goal = useSettings.getState().dailyGoal
    const dayPointsBefore = pointsForDay(existing, day)
    const qualifiedBefore = dayQualifies(existing, day)
    const beforeIndex = rankIndexFor(sumPoints(existing))
    const bonusEvent = await addProgressEvent({
      id: missionBonusEventId(day),
      type: 'mission-complete',
      points: POINTS.dailyMissionBonus,
      at,
      day,
    })
    return finishProgressWrite({
      nextEvents: [...existing, bonusEvent],
      day,
      basePoints: 0,
      bonusPoints: POINTS.dailyMissionBonus,
      qualifiedBefore,
      dayPointsBefore,
      goal,
      beforeIndex,
    })
  } catch {
    return { ...EMPTY_RESULT }
  }
}

/** One-shot read of the current progress summary (callers toasting streak changes). */
export async function readProgress(): Promise<ProgressSummary> {
  const events = await listProgressEvents()
  return summarizeProgress(events, useSettings.getState().dailyGoal, localDay())
}

// ---------------------------------------------------------------------------
// Live hooks
// ---------------------------------------------------------------------------

export type ProgressEventsState = { loaded: boolean; events: ProgressEvent[] }

const EMPTY_EVENTS_STATE: ProgressEventsState = { loaded: false, events: [] }

/** Live progress events plus a `loaded` flag so snapshot sync waits for IDB. */
export function useProgressEventsState(): ProgressEventsState {
  const state = useLiveQuery(
    async (): Promise<ProgressEventsState> => ({
      loaded: true,
      events: await listProgressEvents(),
    }),
    [],
    EMPTY_EVENTS_STATE,
  )
  return state
}

/** Live progress summary for the sidebar chip and `/progress`. */
export function useProgress(): ProgressSummary {
  const { events, loaded } = useProgressEventsState()
  const dailyGoal = useSettings((state) => state.dailyGoal)
  const gamification = useSettings((state) => state.gamification)
  const today = localDay()
  const summary = useMemo(
    () => summarizeProgress(events, dailyGoal, today),
    [events, dailyGoal, today],
  )

  useEffect(() => {
    if (!gamification) {
      clearStreakSnapshot()
      return
    }
    if (!loaded) return
    syncStreakSnapshot(events, today)
  }, [events, loaded, today, gamification])

  return summary
}
