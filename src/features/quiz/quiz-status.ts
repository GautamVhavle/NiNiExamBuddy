// src/features/quiz/quiz-status.ts, cross-tab quiz lifecycle status + local store.
// The opener tab opens the exam tab synchronously, then waits while the exam tab
// builds the paper. The exam tab broadcasts progress over BroadcastChannel so
// the original tab can keep chatting, show live status and notify the learner.
import { nanoid } from 'nanoid'
import { create } from 'zustand'

export const QUIZ_STATUS_CHANNEL = 'nini-quiz-status'
/** Stable per-tab id so broadcasts from other tabs are ignored. */
export const QUIZ_TAB_ID = nanoid(10)

export type QuizStatusPhase = 'preparing' | 'draft-ready' | 'generating' | 'ready' | 'error'

export type QuizStatusMessage = {
  type: 'quiz-status'
  draftId: string
  openerId: string
  phase: QuizStatusPhase
  title?: string
  message?: string
  at: number
}

export type PendingQuiz = {
  draftId: string
  phase: QuizStatusPhase
  title?: string
  message?: string
  at: number
}

export function quizToastId(draftId: string): string {
  return `nini-quiz-${draftId}`
}

type QuizStatusState = {
  pending: PendingQuiz | null
  begin: (draftId: string) => void
  update: (draftId: string, patch: Partial<Omit<PendingQuiz, 'draftId'>>) => void
  clear: (draftId?: string) => void
}

export const useQuizStatus = create<QuizStatusState>((set) => ({
  pending: null,
  begin: (draftId) =>
    set({ pending: { draftId, phase: 'preparing', at: Date.now() } }),
  update: (draftId, patch) =>
    set((state) => {
      if (!state.pending || state.pending.draftId !== draftId) return state
      return { pending: { ...state.pending, ...patch, at: Date.now() } }
    }),
  clear: (draftId) =>
    set((state) => {
      if (!state.pending) return state
      if (draftId !== undefined && state.pending.draftId !== draftId) return state
      return { pending: null }
    }),
}))

/** Announces a quiz lifecycle phase from the exam tab to the opener tab. */
export function broadcastQuizStatus(input: {
  draftId: string
  openerId?: string | null
  phase: QuizStatusPhase
  title?: string
  message?: string
}): void {
  if (!input.draftId || !input.openerId) return
  if (typeof BroadcastChannel === 'undefined') return
  try {
    const channel = new BroadcastChannel(QUIZ_STATUS_CHANNEL)
    const message: QuizStatusMessage = {
      type: 'quiz-status',
      draftId: input.draftId,
      openerId: input.openerId,
      phase: input.phase,
      ...(input.title ? { title: input.title } : {}),
      ...(input.message ? { message: input.message } : {}),
      at: Date.now(),
    }
    channel.postMessage(message)
    channel.close()
  } catch {
    // Broadcast is an enhancement; the exam tab still works without it.
  }
}

export function isQuizStatusMessage(value: unknown): value is QuizStatusMessage {
  if (!value || typeof value !== 'object') return false
  const record = value as Partial<QuizStatusMessage>
  return (
    record.type === 'quiz-status' &&
    typeof record.draftId === 'string' &&
    typeof record.openerId === 'string' &&
    typeof record.phase === 'string' &&
    ['preparing', 'draft-ready', 'generating', 'ready', 'error'].includes(record.phase)
  )
}
