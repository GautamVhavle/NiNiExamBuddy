// Rough-copy palette for flashcard decks, shared by the viewer, the preview and
// the kitchen sink so every surface cycles the same four tones.
export type FlashcardTone = {
  /** Accent fill for the front face and chips. */
  face: string
  /** Accent ink that stays readable on `face` in every theme. */
  ink: string
  /** Solid accent strip for the back face spine and progress dots. */
  bar: string
  /** Accent pill (kicker) on the back face. */
  chip: string
}

export const FLASHCARD_TONES: readonly FlashcardTone[] = [
  { face: 'bg-hl-1', ink: 'text-hl-ink', bar: 'bg-hl-1', chip: 'bg-hl-1 text-hl-ink' },
  { face: 'bg-hl-2', ink: 'text-hl-ink', bar: 'bg-hl-2', chip: 'bg-hl-2 text-hl-ink' },
  { face: 'bg-hl-3', ink: 'text-hl-ink', bar: 'bg-hl-3', chip: 'bg-hl-3 text-hl-ink' },
  { face: 'bg-sticky', ink: 'text-foreground', bar: 'bg-sticky', chip: 'bg-sticky text-foreground' },
] as const

export function flashcardToneAt(index: number): FlashcardTone {
  const count = FLASHCARD_TONES.length
  return FLASHCARD_TONES[((index % count) + count) % count]
}
