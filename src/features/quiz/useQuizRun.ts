// src/features/quiz/useQuizRun.ts — pure state machine + hook for one quiz run.
// Scoring (docs/ai-engineering §8 / PLAN Task 9.2): right on the first try = 1,
// right after a hint or a wrong try = 0.5, wrong twice = 0. Max 2 attempts per
// question (one retry), hinted reveals the nudge and caps the question at 0.5.
import { useCallback, useEffect, useMemo, useReducer } from 'react'
import type { Quiz, QuizOption, QuizQuestion } from '@shared/types'
import { announceProgress } from '@/features/progress/notify'
import { recordProgress } from '@/features/progress/record'

export const MAX_QUIZ_ATTEMPTS = 2
export const FIRST_TRY_AWARD = 1
export const NUDGED_AWARD = 0.5
const ZERO_AWARD = 0

// Progress dedupe across re-renders/re-mounts: one quiz-answer per answered
// question and one quiz-complete per generated quiz id.
const recordedQuizAnswers = new Set<string>()
const recordedQuizCompletions = new Set<string>()

export type QuizQuestionRun = {
  /** Wrong picks so far (0..2); a correct pick leaves it at the number of failed tries. */
  attempts: number
  hinted: boolean
  revealed: boolean
  correct: boolean
  picked: QuizOption['id'] | null
  wrongPicks: QuizOption['id'][]
  awarded: number
}

export type QuizAnswerRecord = { picked: string; attempts: number; hinted: boolean }
export type QuizAnswers = Record<string, QuizAnswerRecord>

export type QuizQuestionResult = {
  question: QuizQuestion
  run: QuizQuestionRun
  /** Wrong twice (awarded 0) — feeds *Galtiyan samjha* and struggle memories. */
  missed: boolean
}

export type QuizRunSummary = {
  quiz: Quiz
  score: number
  total: number
  percent: number
  answers: QuizAnswers
  results: QuizQuestionResult[]
  missedConcepts: string[]
}

export type QuizRunState = {
  quiz: Quiz
  index: number
  done: boolean
  runs: Record<string, QuizQuestionRun>
}

export type QuizRunAction =
  | { type: 'pick'; optionId: QuizOption['id'] }
  | { type: 'hint' }
  | { type: 'next' }
  | { type: 'reset'; quiz: Quiz }

export function emptyQuestionRun(): QuizQuestionRun {
  return {
    attempts: 0,
    hinted: false,
    revealed: false,
    correct: false,
    picked: null,
    wrongPicks: [],
    awarded: ZERO_AWARD,
  }
}

export function createQuizRunState(quiz: Quiz): QuizRunState {
  return {
    quiz,
    index: 0,
    done: quiz.questions.length === 0,
    runs: {},
  }
}

function currentQuestion(state: QuizRunState): QuizQuestion | null {
  if (state.done) return null
  return state.quiz.questions[state.index] ?? null
}

/** Pure reducer: pick / hint / next / reset. */
export function quizRunReducer(state: QuizRunState, action: QuizRunAction): QuizRunState {
  switch (action.type) {
    case 'reset':
      return createQuizRunState(action.quiz)
    case 'pick': {
      const question = currentQuestion(state)
      if (!question) return state
      const run = state.runs[question.id] ?? emptyQuestionRun()
      if (run.revealed) return state

      if (action.optionId === question.correctId) {
        const awarded =
          run.attempts === 0 && !run.hinted ? FIRST_TRY_AWARD : NUDGED_AWARD
        const nextRun: QuizQuestionRun = {
          ...run,
          picked: action.optionId,
          revealed: true,
          correct: true,
          awarded,
        }
        return { ...state, runs: { ...state.runs, [question.id]: nextRun } }
      }

      const attempts = Math.min(MAX_QUIZ_ATTEMPTS, run.attempts + 1)
      const exhausted = attempts >= MAX_QUIZ_ATTEMPTS
      const nextRun: QuizQuestionRun = {
        ...run,
        attempts,
        picked: action.optionId,
        wrongPicks: [...run.wrongPicks, action.optionId],
        revealed: exhausted,
        correct: false,
        awarded: ZERO_AWARD,
      }
      return { ...state, runs: { ...state.runs, [question.id]: nextRun } }
    }
    case 'hint': {
      const question = currentQuestion(state)
      if (!question) return state
      const run = state.runs[question.id] ?? emptyQuestionRun()
      if (run.revealed || run.hinted) return state
      return {
        ...state,
        runs: { ...state.runs, [question.id]: { ...run, hinted: true } },
      }
    }
    case 'next': {
      const question = currentQuestion(state)
      if (!question) return state
      const run = state.runs[question.id]
      if (!run?.revealed) return state
      if (state.index + 1 >= state.quiz.questions.length) {
        return { ...state, done: true }
      }
      return { ...state, index: state.index + 1 }
    }
    default:
      return state
  }
}

export function questionRunOf(state: QuizRunState, questionId: string): QuizQuestionRun {
  return state.runs[questionId] ?? emptyQuestionRun()
}

/** Derives score, QuizRecord answers, per-question results and missed concepts. */
export function summarizeQuizRun(state: QuizRunState): QuizRunSummary {
  const results: QuizQuestionResult[] = []
  const answers: QuizAnswers = {}
  const missedConcepts: string[] = []
  const seenMissed = new Set<string>()
  let score = 0

  for (const question of state.quiz.questions) {
    const run = questionRunOf(state, question.id)
    if (run.revealed) score += run.awarded
    const missed = run.revealed && run.awarded === ZERO_AWARD
    if (run.picked !== null) {
      answers[question.id] = {
        picked: run.picked,
        attempts: run.attempts,
        hinted: run.hinted,
      }
    }
    if (missed) {
      const concept = question.concept.trim()
      const key = concept.toLowerCase()
      if (concept.length > 0 && !seenMissed.has(key)) {
        seenMissed.add(key)
        missedConcepts.push(concept)
      }
    }
    results.push({ question, run, missed })
  }

  const total = state.quiz.questions.length
  const percent = total > 0 ? Math.round((score / total) * 100) : 0
  return {
    quiz: state.quiz,
    score,
    total,
    percent,
    answers,
    results,
    missedConcepts,
  }
}

export type QuizRun = {
  index: number
  current: QuizQuestion | null
  pick: (optionId: QuizOption['id']) => void
  /** Wrong picks on the current question (0..2). */
  attempts: number
  hinted: boolean
  revealed: boolean
  /** Accumulated points so far (1 / 0.5 per question; total = questions). */
  score: number
  done: boolean
  next: () => void
  hint: () => void
  // Extras used by the question card, report card and persistence.
  correct: boolean
  picked: QuizOption['id'] | null
  wrongPicks: QuizOption['id'][]
  awarded: number
  total: number
  percent: number
  answers: QuizAnswers
  results: QuizQuestionResult[]
  missedConcepts: string[]
  summary: QuizRunSummary
  state: QuizRunState
}

export function useQuizRun(quiz: Quiz): QuizRun {
  const [state, dispatch] = useReducer(quizRunReducer, quiz, createQuizRunState)

  useEffect(() => {
    if (state.quiz.id !== quiz.id) dispatch({ type: 'reset', quiz })
  }, [quiz, state.quiz.id])

  const summary = useMemo(() => summarizeQuizRun(state), [state])
  const current = state.done ? null : (state.quiz.questions[state.index] ?? null)
  const run = current ? questionRunOf(state, current.id) : emptyQuestionRun()

  const pick = useCallback((optionId: QuizOption['id']) => {
    dispatch({ type: 'pick', optionId })
  }, [])
  const next = useCallback(() => {
    dispatch({ type: 'next' })
  }, [])
  const hint = useCallback(() => {
    dispatch({ type: 'hint' })
  }, [])

  // Dimaag Points: each correctly answered question earns 10 (first try) or 5
  // (after a hint/wrong try); finishing the quiz earns +20. Wrong twice earns
  // no quiz-answer event. Dedupe keys keep re-renders/re-mounts idempotent.
  useEffect(() => {
    for (const question of state.quiz.questions) {
      const questionRun = state.runs[question.id]
      if (!questionRun || !questionRun.revealed || !questionRun.correct) continue
      const key = `${state.quiz.id}:${question.id}`
      if (recordedQuizAnswers.has(key)) continue
      recordedQuizAnswers.add(key)
      const correctness =
        questionRun.awarded >= FIRST_TRY_AWARD ? 'first-try' : 'after-nudge'
      void recordProgress({ type: 'quiz-answer', correctness })
        .then(announceProgress)
        .catch(() => undefined)
    }
    if (state.done && state.quiz.questions.length > 0) {
      if (recordedQuizCompletions.has(state.quiz.id)) return
      recordedQuizCompletions.add(state.quiz.id)
      void recordProgress({ type: 'quiz-complete' })
        .then(announceProgress)
        .catch(() => undefined)
    }
  }, [state])

  return {
    index: state.index,
    current,
    pick,
    attempts: run.attempts,
    hinted: run.hinted,
    revealed: run.revealed,
    score: summary.score,
    done: state.done,
    next,
    hint,
    correct: run.correct,
    picked: run.picked,
    wrongPicks: run.wrongPicks,
    awarded: run.awarded,
    total: summary.total,
    percent: summary.percent,
    answers: summary.answers,
    results: summary.results,
    missedConcepts: summary.missedConcepts,
    summary,
    state,
  }
}
