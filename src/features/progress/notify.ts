// src/features/progress/notify.ts — optional toasts after a recorded progress event.
import { showToast } from '@/lib/toast'
import { copy } from '@/copy'
import { readProgress } from './record'
import type { RecordProgressResult } from './record'

/**
 * Shows the "Streak +1" toast when this event first activated today.
 * Recording already succeeded; toasts stay best-effort and never throw.
 */
export async function announceProgress(result: RecordProgressResult): Promise<void> {
  if (!result.streakChanged) return
  try {
    const progress = await readProgress()
    showToast(copy.progress.streakPlusOne.replace('{streak}', String(progress.streak)))
  } catch {
    // Toast is a nicety; ignore failures.
  }
}
