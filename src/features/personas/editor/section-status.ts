// Presentational step state for the character build room
// (docs/design-system.md §7 Characters studio). Reads the existing draft and
// validation result only: no new rules, never blocks saving.

import type { PersonaDraft } from '../character-card'

export type EditorSectionId = 'basics' | 'soul' | 'teaching' | 'signature'
export type EditorSectionStatus = 'done' | 'error' | 'todo'

export const EDITOR_SECTION_IDS: readonly EditorSectionId[] = [
  'basics',
  'soul',
  'teaching',
  'signature',
]

/**
 * Section tick: an existing validation error always wins; otherwise "done"
 * reflects whether the section has its required or optional fields filled
 * (Basics requires name + emoji; the rest mark content presence).
 */
export function getSectionStatus(
  draft: PersonaDraft,
  section: EditorSectionId,
  hasError: boolean,
): EditorSectionStatus {
  if (hasError) return 'error'
  if (section === 'basics') {
    return draft.name.trim().length > 0 && draft.emoji.trim().length > 0
      ? 'done'
      : 'todo'
  }
  if (section === 'soul') {
    return draft.soul.trim().length > 0 ? 'done' : 'todo'
  }
  if (section === 'teaching') {
    return draft.analogyWorlds.some((world) => world.trim().length > 0)
      ? 'done'
      : 'todo'
  }
  return draft.greeting.trim().length > 0 ||
    draft.catchphrases.some((phrase) => phrase.trim().length > 0)
    ? 'done'
    : 'todo'
}

export function countReadySections(
  statuses: Record<EditorSectionId, EditorSectionStatus>,
): number {
  return EDITOR_SECTION_IDS.filter((id) => statuses[id] === 'done').length
}
