import type { StudyStage } from '@shared/types'

/**
 * A 16×16 pixel-art object for one onboarding study stage. `mask` rows use
 * palette keys and `.` for transparent; every sprite is drawn for
 * NiNiExamBuddy in the same flat-outline style as the pixel buddies.
 */
export type StageArtSprite = {
  /** Accessible name for the object, e.g. "school bag". */
  name: string
  mask: readonly string[]
  palette: Readonly<Record<string, string>>
}

export type StageArtId = StudyStage
