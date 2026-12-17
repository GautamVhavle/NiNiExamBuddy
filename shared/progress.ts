// shared/progress.ts
export const POINTS = {
  learnTurn: 2,
  learnTurnDailyCap: 20,
  gotIt: 5,
  gotItDailyCap: 25,
  quizFirstTry: 10,
  quizAfterNudge: 5,
  quizComplete: 20,
  dailyMissionBonus: 15,
} as const

/** Three small same-day wins. All three done → one bonus event per day. */
export const DAILY_MISSIONS = [
  { id: 'ask', event: 'learn-turn', target: 1 },
  { id: 'got-it', event: 'got-it', target: 1 },
  { id: 'quiz', event: 'quiz-answer', target: 1 },
] as const

export type DailyMissionId = (typeof DAILY_MISSIONS)[number]['id']

export const RANKS = [
  { id: 'backbencher', label: 'Backbencher', min: 0 },
  { id: 'monitor', label: 'Class Monitor', min: 150 },
  { id: 'topper', label: 'Topper', min: 500 },
  { id: 'sharma', label: 'Sharma Ji Ka Beta Level', min: 1200 },
  { id: 'aryabhatta', label: 'Aryabhatta Mode', min: 3000 },
] as const

export const STREAK_DAY_MIN_POINTS = 20 // or any completed quiz
