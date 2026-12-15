// Global listener mounted once in AppProviders: turns cross-tab quiz status
// broadcasts into toasts + system notifications for the tab that launched the quiz.
import { useEffect } from 'react'
import { toast } from 'sonner'
import { copy } from '@/copy'
import { isPageHidden, notifyIfEnabled } from '@/lib/notifications'
import {
  isQuizStatusMessage,
  QUIZ_STATUS_CHANNEL,
  QUIZ_TAB_ID,
  quizToastId,
  useQuizStatus,
} from './quiz-status'

const CLEAR_AFTER_MS = 8_000

export function QuizStatusBridge() {
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel(QUIZ_STATUS_CHANNEL)
    let clearTimer: number | undefined

    const scheduleClear = (draftId: string) => {
      if (clearTimer !== undefined) window.clearTimeout(clearTimer)
      clearTimer = window.setTimeout(() => {
        useQuizStatus.getState().clear(draftId)
        clearTimer = undefined
      }, CLEAR_AFTER_MS)
    }

    channel.onmessage = (event: MessageEvent<unknown>) => {
      const message = event.data
      if (!isQuizStatusMessage(message)) return
      if (message.openerId !== QUIZ_TAB_ID) return
      const state = useQuizStatus.getState()
      if (!state.pending || state.pending.draftId !== message.draftId) return

      if (message.phase === 'preparing' || message.phase === 'draft-ready') return

      if (message.phase === 'generating') {
        state.update(message.draftId, { phase: 'generating' })
        toast.loading(copy.quiz.statusGeneratingToast, {
          id: quizToastId(message.draftId),
          description: copy.quiz.examOpenedHint,
        })
        return
      }

      if (message.phase === 'ready') {
        state.update(message.draftId, { phase: 'ready', title: message.title })
        const title = message.title?.trim()
        toast.success(
          title
            ? copy.quiz.statusReadyToast.replace('{title}', title)
            : copy.quiz.statusReadyToast.replace('{title}', 'Quiz'),
          {
            id: quizToastId(message.draftId),
            description: copy.quiz.statusReadyHint,
          },
        )
        if (isPageHidden()) {
          notifyIfEnabled(copy.notifications.quizReadyTitle, {
            body: copy.notifications.quizReadyBody,
            tag: `nini-quiz-${message.draftId}`,
            onClick: () => window.focus(),
          })
        }
        scheduleClear(message.draftId)
        return
      }

      if (message.phase === 'error') {
        const errorText = message.message?.trim() || copy.notifications.quizErrorBody
        state.update(message.draftId, { phase: 'error', message: errorText })
        toast.error(copy.quiz.statusErrorToast, {
          id: quizToastId(message.draftId),
          description: errorText,
        })
        if (isPageHidden()) {
          notifyIfEnabled(copy.notifications.quizErrorTitle, {
            body: errorText,
            tag: `nini-quiz-${message.draftId}`,
            onClick: () => window.focus(),
          })
        }
        scheduleClear(message.draftId)
      }
    }

    return () => {
      channel.close()
      if (clearTimer !== undefined) window.clearTimeout(clearTimer)
    }
  }, [])

  return null
}
