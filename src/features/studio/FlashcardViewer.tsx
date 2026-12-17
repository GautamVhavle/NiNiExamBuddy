// Full-screen Flashcards window (plan: docs/plans/2026-12-17-flashcards-tool.md).
// Phase 1: a working flip card deck in the same rough-copy window as the
// other studio viewers. Phase 2 layers the thick colorful card design, the
// 3D flip and the study controls on top of this structure.
import { useCallback, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  RotateCwIcon,
  SquareStackIcon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { copy } from '@/copy'
import { Markdown } from '@/features/chat/Markdown'
import type { FlashcardDeckRecord } from '@/lib/db'
import { duration, ease, haptic, useMotionPrefs } from '@/lib/motion'
import { StudioViewerActions } from './StudioViewerActions'
import { useFullscreen } from './use-fullscreen'

export type FlashcardViewerProps = {
  deck: FlashcardDeckRecord
  onOpenChange: (open: boolean) => void
  onUpdated?: (record: FlashcardDeckRecord) => void
  /** Opened from `/studio/flashcard/:id` in its own tab. */
  standalone?: boolean
}

export function FlashcardViewer({ deck, onOpenChange }: FlashcardViewerProps) {
  const { reduced } = useMotionPrefs()
  const fullscreen = useFullscreen()
  const t = copy.studio.flashcardViewer
  const cards = deck.cards
  const total = cards.length

  const [step, setStep] = useState(0)
  const [flipped, setFlipped] = useState(false)

  const card = cards[step]

  const flip = useCallback(() => {
    haptic('tap')
    setFlipped((value) => !value)
  }, [])

  const go = useCallback(
    (delta: number) => {
      setStep((current) => {
        const next = Math.min(total - 1, Math.max(0, current + delta))
        return next
      })
      setFlipped(false)
      haptic('tap')
    },
    [total],
  )

  if (!card || total === 0) return null

  const counter = t.counter
    .replace('{current}', String(step + 1))
    .replace('{total}', String(total))

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        data-slot="flashcard-viewer"
        data-pseudo-fullscreen={fullscreen.pseudo ? '' : undefined}
        className="fixed top-0 left-0 flex h-dvh max-h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-background p-0 data-[pseudo-fullscreen]:z-[999] sm:max-w-none"
      >
        <DialogDescription className="sr-only">{deck.description}</DialogDescription>
        <header className="flex shrink-0 items-center gap-2 border-b-2 border-foreground/80 bg-paper px-2 pt-[max(env(safe-area-inset-top),0.5rem)] pb-2 sm:px-4">
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="size-11 shrink-0"
            aria-label={t.closeAria}
            onClick={() => onOpenChange(false)}
          >
            <XIcon aria-hidden="true" />
          </Button>
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-3 text-hl-ink shadow-ink"
          >
            <SquareStackIcon className="size-5" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <DialogTitle className="min-w-0 truncate font-display text-base leading-tight text-foreground sm:text-lg">
              {deck.title}
            </DialogTitle>
            <p className="min-w-0 truncate font-hand text-[0.68rem] leading-tight text-muted-foreground sm:text-xs">
              {deck.topic && deck.topic !== deck.title ? deck.topic : deck.description}
            </p>
          </div>
          <span className="hidden shrink-0 font-mono text-xs text-muted-foreground sm:inline">
            {counter}
          </span>
          <StudioViewerActions
            kind="flashcard"
            recordId={deck.id}
            recordTitle={deck.title}
            fullscreen={fullscreen}
          />
        </header>

        <div className="mx-auto flex min-h-0 w-full max-w-3xl min-w-0 flex-1 flex-col gap-3 px-4 py-4 sm:px-6">
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <AnimatePresence initial={false} mode="wait">
              <motion.div
                key={`${step}-${flipped ? 'back' : 'front'}`}
                initial={reduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reduced ? undefined : { opacity: 0 }}
                transition={{ duration: duration.fast, ease: ease.out }}
                className="w-full min-w-0"
              >
                <div
                  data-slot="flashcard-face"
                  data-face={flipped ? 'back' : 'front'}
                  className={cn(
                    'flex min-h-[min(58dvh,26rem)] w-full min-w-0 flex-col gap-3 rounded-2xl border-2 border-foreground/80 p-4 shadow-ink sm:p-6',
                    flipped ? 'bg-paper text-foreground' : 'bg-hl-1 text-hl-ink',
                  )}
                >
                  <div className="flex min-w-0 items-center justify-between gap-2">
                    <span className="font-hand text-sm font-bold">
                      {flipped ? t.backKicker : t.frontKicker}
                    </span>
                    <span className="font-mono text-xs">{counter}</span>
                  </div>
                  {flipped ? (
                    <div className="min-w-0 flex-1">
                      <Markdown
                        text={card.answer}
                        accent={0}
                        className="[&_p:first-child]:mt-0 [&_p:last-child]:mb-0"
                      />
                    </div>
                  ) : (
                    <p className="min-w-0 flex-1 font-sans text-2xl leading-snug font-semibold text-balance wrap-break-word">
                      {card.question}
                    </p>
                  )}
                  {card.tag ? (
                    <span className="w-fit shrink-0 rounded-full border border-foreground/60 bg-paper px-2.5 py-1 font-mono text-[0.65rem] font-bold text-foreground">
                      {card.tag}
                    </span>
                  ) : null}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="flex shrink-0 items-center justify-center gap-2 pb-[max(env(safe-area-inset-bottom),0.5rem)]">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 gap-1.5"
              aria-label={t.prevAria}
              disabled={step === 0}
              onClick={() => go(-1)}
            >
              <ChevronLeftIcon aria-hidden="true" />
              {t.prev}
            </Button>
            <Button
              type="button"
              className="min-h-11 flex-1 gap-1.5 sm:max-w-xs"
              aria-pressed={flipped}
              onClick={flip}
            >
              <RotateCwIcon aria-hidden="true" />
              {flipped ? t.showQuestion : t.showAnswer}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 gap-1.5"
              aria-label={t.nextAria}
              disabled={step === total - 1}
              onClick={() => go(1)}
            >
              {t.next}
              <ChevronRightIcon aria-hidden="true" />
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default FlashcardViewer
