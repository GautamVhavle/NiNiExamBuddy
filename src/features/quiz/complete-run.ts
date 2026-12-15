// src/features/quiz/complete-run.ts, persists a finished quiz attempt from the
// full-screen exam tab: report record, concept mastery, struggle memories, the
// quiz-done chat marker, and a BroadcastChannel ping so an open chat tab can
// show that marker live without reloading.
import { LIMITS } from '@shared/limits'
import type { NiniUIMessage } from '@shared/types'
import { copy, pickLine } from '@/copy'
import { createMarkerMessage } from '@/features/chat/persist'
import { saveMemoryWithCap } from '@/features/memory/apply-ops'
import { upsertConcept } from '@/lib/repos/concepts'
import { upsertMessage } from '@/lib/repos/messages'
import { saveQuizRecord } from '@/lib/repos/quizzes'
import { updateThread } from '@/lib/repos/threads'
import { useSettings } from '@/stores/settings'
import { resolveQuizConcept } from './concept-match'
import { formatQuizScore, rankBandFor } from './QuizReportCard'
import type { QuizRunSummary } from './useQuizRun'

export const QUIZ_BROADCAST_CHANNEL = 'nini-quiz'

export type QuizCompleteMessage = {
  type: 'quiz-complete'
  threadId: string
  marker: NiniUIMessage
}

export async function completeQuizAttempt(input: {
  summary: QuizRunSummary
  threadId: string
  focusConcepts: readonly string[]
}): Promise<NiniUIMessage> {
  const { summary, threadId, focusConcepts } = input
  const band = rankBandFor(summary.percent)
  const rankLine = pickLine(copy.quiz.rankBandLines[band], `${summary.quiz.id}:rank`)
  const markerText = copy.chat.markers.quizDone
    .replace('{score}', formatQuizScore(summary.score))
    .replace('{total}', String(summary.total))
    .replace('{rankLine}', rankLine)
  const marker = createMarkerMessage('quiz-done', markerText)

  try {
    await saveQuizRecord({
      threadId,
      quiz: summary.quiz,
      answers: summary.answers,
      score: summary.score,
    })
    for (const result of summary.results) {
      const concept = resolveQuizConcept(result.question.concept, focusConcepts)
      const delta = result.run.awarded >= 1 ? 2 : result.run.awarded > 0 ? 1 : -1
      await upsertConcept(concept, undefined, delta, threadId)
    }
    if (useSettings.getState().memoryEnabled && summary.missedConcepts.length > 0) {
      for (const rawConcept of summary.missedConcepts) {
        const concept = resolveQuizConcept(rawConcept, focusConcepts)
        if (!concept) continue
        const text = copy.quiz.struggleMemory
          .replace('{concept}', concept)
          .slice(0, LIMITS.memory.text)
        await saveMemoryWithCap({ text, kind: 'struggle', source: 'quiz' })
      }
    }
    await upsertMessage(threadId, marker)
    await updateThread(threadId, { updatedAt: Date.now() })
  } catch {
    // The result screen is still shown if a local write fails (storage blocked/full).
  }

  return marker
}

export function broadcastQuizComplete(threadId: string, marker: NiniUIMessage): void {
  if (typeof BroadcastChannel === 'undefined') return
  try {
    const channel = new BroadcastChannel(QUIZ_BROADCAST_CHANNEL)
    const message: QuizCompleteMessage = { type: 'quiz-complete', threadId, marker }
    channel.postMessage(message)
    channel.close()
  } catch {
    // Broadcast is an enhancement only.
  }
}
