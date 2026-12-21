// Shared palette and miniature stacked-card preview for flashcard decks. Used
// by the viewer, the library card and the kitchen sink so every surface paints
// cards from the same four rough-copy tones.
import { cn } from 'cn'
import type { FlashcardCard } from '@shared/types'
import { copy } from '@/copy'
import { FLASHCARD_TONES, flashcardToneAt } from './flashcard-tones'

const PREVIEW_LAYERS = [
  { transform: 'translate(5px, 9px) rotate(3.2deg)', toneOffset: 2, z: 'z-0' },
  { transform: 'translate(-5px, 5px) rotate(-2.6deg)', toneOffset: 1, z: 'z-[1]' },
  { transform: 'translate(0px, 0px) rotate(0.7deg)', toneOffset: 0, z: 'z-[2]' },
] as const

/**
 * Thick stacked-card thumbnail: three fanned cards in deck tones with the
 * first question peeking out of the top card. Purely decorative; the card
 * around it owns the accessible name.
 */
export function FlashcardPreview({
  cards,
  className,
}: {
  cards: readonly FlashcardCard[]
  className?: string
}) {
  const t = copy.studio.flashcards
  const first = cards[0]
  const firstQuestion = first?.question.trim() || t.noCardsPreview
  return (
    <div
      aria-hidden="true"
      data-slot="flashcard-preview"
      className={cn('relative h-28 w-full min-w-0', className)}
    >
      {PREVIEW_LAYERS.map((layer) => {
        const tone = flashcardToneAt(layer.toneOffset)
        const isFront = layer.toneOffset === 0
        return (
          <div
            key={layer.toneOffset}
            className={cn(
              'absolute inset-x-1 top-0.5 flex h-[5.5rem] flex-col justify-between rounded-xl border-2 border-foreground/80 px-2.5 py-1.5 shadow-ink',
              tone.face,
              tone.ink,
              layer.z,
            )}
            style={{ transform: layer.transform }}
          >
            {isFront ? (
              <>
                <span className="inline-flex w-fit items-center rounded-full border border-foreground/70 bg-paper px-1.5 py-0.5 font-hand text-xs leading-none font-bold text-foreground">
                  {t.questionLabel}
                </span>
                <p
                  data-slot="flashcard-preview-question"
                  className="min-w-0 line-clamp-2 text-sm leading-snug font-semibold wrap-break-word"
                >
                  {firstQuestion}
                </p>
              </>
            ) : (
              <span className="mt-auto inline-flex w-fit items-center rounded-full border border-foreground/60 bg-paper/85 px-1.5 py-0.5 font-hand text-[0.68rem] leading-none font-bold text-foreground">
                {t.answerLabel}
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}

/**
 * Slim strip of the four deck tones so a deck card reads as a colourful
 * rough-copy deck at a glance. Decorative; the card owns the accessible name.
 */
export function FlashcardToneStrip({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-slot="flashcard-tone-strip"
      className={cn(
        'flex h-2.5 w-full min-w-0 overflow-hidden rounded-full border-2 border-foreground/80 shadow-ink',
        className,
      )}
    >
      {FLASHCARD_TONES.map((tone, index) => (
        <span
          key={index}
          className={cn(
            'min-w-0 flex-1',
            tone.bar,
            index > 0 && 'border-l-2 border-foreground/80',
          )}
        />
      ))}
    </span>
  )
}

export default FlashcardPreview
