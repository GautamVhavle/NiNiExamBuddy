// src/features/progress/notify.ts, optional toasts after a recorded progress event.
import { showToast } from '@/lib/toast'
import { copy } from '@/copy'
import { haptic } from '@/lib/motion'
import { readProgress } from './record'
import type { RecordProgressResult } from './record'

/**
 * Celebrates the single most important milestone from one recorded event:
 * daily mission bonus first, then daily goal, then first streak day. Recording
 * already succeeded; toasts stay best-effort and never throw.
 */
export async function announceProgress(result: RecordProgressResult): Promise<void> {
  try {
    if (result.missionCompleted) {
      haptic('success')
      showToast(
        copy.progress.missionCompleteToast.replace(
          '{points}',
          String(result.missionBonus ?? 15),
        ),
      )
      return
    }
    if (result.dailyGoalMet) {
      haptic('success')
      const progress = await readProgress()
      showToast(
        copy.progress.dailyGoalToast
          .replace('{points}', String(progress.todayPoints))
          .replace('{goal}', String(progress.dailyGoal)),
      )
      return
    }
    if (result.streakChanged) {
      const progress = await readProgress()
      showToast(copy.progress.streakPlusOne.replace('{streak}', String(progress.streak)))
    }
  } catch {
    // Toast is a nicety; ignore failures.
  }
}
