// Full-screen Flashcards window (plan: docs/plans/2026-12-17-flashcards-tool.md).
// Thick, colorful cards fanned like a deck: question on the front, answer on the
// back, a spring 3D flip, step transitions, keyboard shortcuts and a reduced
// motion crossfade.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  LightbulbIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  RotateCwIcon,
  ShuffleIcon,
  SquareStackIcon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import type { FlashcardCard } from '@shared/types'
import { Mascot } from '@/components/brand/Mascot'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { copy } from '@/copy'
import { Markdown } from '@/features/chat/Markdown'
import { celebrate } from '@/lib/celebrate'
import type { FlashcardDeckRecord } from '@/lib/db'
import { duration, ease, haptic, presets, spring, useMotionPrefs } from '@/lib/motion'
import { flashcardToneAt } from './flashcard-tones'
import type { FlashcardTone } from './flashcard-tones'
import { StudioViewerActions } from './StudioViewerActions'
import { useFullscreen } from './use-fullscreen'

export type FlashcardViewerProps = {
  deck: FlashcardDeckRecord
  onOpenChange: (open: boolean) => void
  onUpdated?: (record: FlashcardDeckRecord) => void
  standalone?: boolean
}

const FLIP_SPRING = { type: 'spring', stiffness: 280, damping: 24, mass: 0.9 } as const

const FRONT_SHEEN =
  'linear-gradient(118deg, color-mix(in oklab, var(--paper) 30%, transparent) 0%, transparent 32%, transparent 70%, color-mix(in oklab, var(--foreground) 7%, transparent) 100%)'
const BACK_SHEEN =
  'linear-gradient(118deg, color-mix(in oklab, var(--foreground) 4%, transparent) 0%, transparent 36%, transparent 74%, color-mix(in oklab, var(--foreground) 6%, transparent) 100%)'
const TAPE_STRIPES =
  'repeating-linear-gradient(45deg, color-mix(in oklab, var(--hl-2) 55%, transparent) 0 4px, transparent 4px 9px)'
const SPINE_HATCH =
  'repeating-linear-gradient(135deg, color-mix(in oklab, var(--foreground) 14%, transparent) 0 2px, transparent 2px 8px)'
const DOT_TRANSITION =
  'transition-[transform,scale,background-color,opacity] duration-150 ease-out motion-reduce:transition-none'

type CardStatus = 'known' | 'again'

function counterLabel(current: number, total: number): string {
  return copy.studio.flashcardViewer.counter
    .replace('{current}', String(current))
    .replace('{total}', String(total))
}

function cardLabel(question: string, current: number, total: number, flipped: boolean): string {
  const t = copy.studio.flashcardViewer
  return (flipped ? t.cardAriaFlipped : t.cardAria)
    .replace('{current}', String(current))
    .replace('{total}', String(total))
    .replace('{question}', question)
}

function DeskBackdrop() {
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          backgroundImage:
            'radial-gradient(color-mix(in oklab, var(--rule) 55%, transparent) 1.1px, transparent 1.1px)',
          backgroundSize: '18px 18px',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 60% 45% at 12% 8%, color-mix(in oklab, var(--hl-1) 22%, transparent), transparent 70%), radial-gradient(ellipse 55% 45% at 90% 92%, color-mix(in oklab, var(--hl-2) 18%, transparent), transparent 70%)',
        }}
      />
    </>
  )
}

function CardFront({
  card,
  tone,
  current,
  total,
}: {
  card: FlashcardCard
  tone: FlashcardTone
  current: number
  total: number
}) {
  const t = copy.studio.flashcardViewer
  return (
    <div
      data-slot="flashcard-face"
      data-face="front"
      style={{ backgroundImage: FRONT_SHEEN }}
      className={cn(
        'relative flex h-full w-full min-w-0 flex-col rounded-[1.5rem] border-[3px] border-foreground/85 p-4 shadow-[6px_6px_0_var(--ink-shadow)] sm:p-6 [@media(max-height:520px)]:p-3',
        tone.face,
        tone.ink,
      )}
    >
      <span
        aria-hidden="true"
        data-slot="flashcard-spine"
        className={cn(
          'pointer-events-none absolute inset-y-0 left-0 w-2 rounded-l-[1.25rem] border-r-2 border-foreground/80',
          tone.bar,
        )}
      >
        <span
          className="block h-full w-full rounded-l-[1.25rem]"
          style={{ backgroundImage: SPINE_HATCH }}
        />
      </span>
      <span
        aria-hidden="true"
        data-slot="flashcard-tape"
        className="pointer-events-none absolute -top-2 left-1/2 z-10 h-5 w-24 -translate-x-1/2 -rotate-2 overflow-hidden rounded-[2px] border-2 border-foreground/60 bg-paper"
      >
        <span className="block h-full w-full" style={{ backgroundImage: TAPE_STRIPES }} />
      </span>
      <div className="relative flex shrink-0 items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-foreground/80 bg-paper px-3 py-1 font-hand text-sm leading-none font-bold text-foreground">
          <span
            aria-hidden="true"
            className={cn('size-2 rounded-full border border-foreground/70', tone.bar)}
          />
          {t.frontKicker}
        </span>
        <span className="font-mono text-sm font-bold tabular-nums">
          {counterLabel(current, total)}
        </span>
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain py-3 sm:py-4 [@media(max-height:520px)]:py-1.5">
        <p className="my-auto w-full min-w-0 text-[length:clamp(1.05rem,min(4.6vw,4.2vh),2.1rem)] leading-[1.22] font-bold tracking-[-0.01em] text-balance wrap-break-word">
          {card.question}
        </p>
      </div>
      <div className="relative flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {card.tag ? (
            <span className="max-w-full truncate rounded-full border-2 border-foreground/80 bg-paper px-2.5 py-0.5 font-mono text-[0.65rem] font-bold tracking-wide text-foreground uppercase">
              {card.tag}
            </span>
          ) : null}
          {card.hint ? (
            <span className="inline-flex items-center gap-1 font-hand text-xs font-semibold opacity-85">
              <LightbulbIcon className="size-3.5 shrink-0" aria-hidden="true" />
              {t.hintLabel}
            </span>
          ) : null}
        </div>
        <span className="inline-flex items-center gap-1.5 font-hand text-xs font-bold sm:text-sm">
          <RotateCwIcon className="size-3.5 shrink-0" aria-hidden="true" />
          {t.flipHint}
        </span>
      </div>
    </div>
  )
}

function CardBack({
  card,
  tone,
  current,
  total,
}: {
  card: FlashcardCard
  tone: FlashcardTone
  current: number
  total: number
}) {
  const t = copy.studio.flashcardViewer
  return (
    <div
      data-slot="flashcard-face"
      data-face="back"
      style={{ backgroundImage: BACK_SHEEN }}
      className="relative flex h-full w-full min-w-0 flex-col overflow-hidden rounded-[1.5rem] border-[3px] border-foreground/85 bg-paper text-foreground shadow-[6px_6px_0_var(--ink-shadow)]"
    >
      <div
        aria-hidden="true"
        data-slot="flashcard-spine"
        className={cn(
          'relative h-3.5 w-full shrink-0 overflow-hidden border-b-[3px] border-foreground/85',
          tone.bar,
        )}
      >
        <span className="block h-full w-full" style={{ backgroundImage: SPINE_HATCH }} />
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-2.5 sm:px-6 sm:pt-3">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className={cn(
              'inline-flex shrink-0 items-center rounded-full border-2 border-foreground/80 px-3 py-1 font-hand text-sm leading-none font-bold',
              tone.chip,
            )}
          >
            {t.backKicker}
          </span>
          {card.tag ? (
            <span className="min-w-0 truncate rounded-full border-2 border-foreground/70 bg-sticky px-2.5 py-0.5 font-mono text-[0.65rem] font-bold tracking-wide text-foreground uppercase">
              {card.tag}
            </span>
          ) : null}
        </div>
        <span className="shrink-0 font-mono text-sm font-bold tabular-nums">
          {counterLabel(current, total)}
        </span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-4 py-2 sm:gap-3 sm:px-6 sm:py-4 [@media(max-height:520px)]:gap-2 [@media(max-height:520px)]:py-2">
        <div
          data-slot="flashcard-answer"
          className="min-w-0 text-base leading-relaxed wrap-break-word [@media(max-height:520px)]:text-sm"
        >
          <Markdown
            text={card.answer}
            accent={0}
            className="[&_p]:leading-[1.55] [&_p:first-child]:mt-0 [&_p:last-child]:mb-0"
          />
        </div>
        {card.hint ? (
          <aside className="flex min-w-0 items-start gap-1.5 rounded-xl border-2 border-dashed border-foreground/55 bg-sticky px-2.5 py-1.5 text-xs leading-snug text-foreground sm:gap-2 sm:px-3 sm:py-2 sm:text-sm">
            <LightbulbIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p className="min-w-0 wrap-break-word">
              <span className="font-hand font-bold">{t.hintLabel}: </span>
              {card.hint}
            </p>
          </aside>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center justify-end gap-1.5 px-4 pt-0.5 pb-2.5 font-hand text-xs font-semibold text-muted-foreground sm:px-6 sm:pb-4">
        <RotateCwIcon className="size-3.5 shrink-0" aria-hidden="true" />
        {t.flipBackHint}
      </div>
    </div>
  )
}

function FlipCard({
  card,
  tone,
  current,
  total,
  flipped,
  reduced,
  onFlip,
  buttonRef,
}: {
  card: FlashcardCard
  tone: FlashcardTone
  current: number
  total: number
  flipped: boolean
  reduced: boolean
  onFlip: () => void
  buttonRef: RefObject<HTMLButtonElement | null>
}) {
  const label = cardLabel(card.question, current, total, flipped)
  const front = <CardFront card={card} tone={tone} current={current} total={total} />
  const back = <CardBack card={card} tone={tone} current={current} total={total} />
  const buttonClass =
    'relative block h-full w-full min-w-0 cursor-pointer rounded-[1.5rem] text-left outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background'

  if (reduced) {
    return (
      <button
        ref={buttonRef}
        type="button"
        data-slot="flashcard-card"
        data-flipped={flipped || undefined}
        aria-label={label}
        aria-keyshortcuts="Space Enter"
        onClick={onFlip}
        className={buttonClass}
      >
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={flipped ? 'back' : 'front'}
            variants={presets.fadeSwap}
            initial="initial"
            animate="animate"
            exit="exit"
            className="absolute inset-0"
          >
            {flipped ? back : front}
          </motion.div>
        </AnimatePresence>
      </button>
    )
  }

  return (
    <motion.button
      ref={buttonRef}
      type="button"
      data-slot="flashcard-card"
      data-flipped={flipped || undefined}
      aria-label={label}
      aria-keyshortcuts="Space Enter"
      onClick={onFlip}
      className={buttonClass}
      style={{ transformStyle: 'preserve-3d' }}
      animate={{ rotateY: flipped ? 180 : 0 }}
      transition={FLIP_SPRING}
      whileTap={{ scale: 0.985 }}
    >
      <div
        aria-hidden={flipped || undefined}
        inert={flipped || undefined}
        className="absolute inset-0"
        style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
      >
        {front}
      </div>
      <div
        aria-hidden={flipped ? undefined : true}
        inert={flipped ? undefined : true}
        className="absolute inset-0"
        style={{
          backfaceVisibility: 'hidden',
          WebkitBackfaceVisibility: 'hidden',
          transform: 'rotateY(180deg)',
        }}
      >
        {back}
      </div>
    </motion.button>
  )
}

/**
 * Static card face preview for `/dev/kitchen-sink` (also long-copy stress):
 * paints the same washi tape, tone spine, sheen and readable back as the live
 * flip card without hooks, focus or keyboard bindings.
 */
export function FlashcardCardPreview({
  card,
  face = 'front',
  toneIndex = 0,
  current = 1,
  total = 1,
  className,
}: {
  card: FlashcardCard
  face?: 'front' | 'back'
  toneIndex?: number
  current?: number
  total?: number
  className?: string
}) {
  const tone = flashcardToneAt(toneIndex)
  return (
    <div
      aria-hidden="true"
      data-slot="flashcard-card-preview"
      data-face={face}
      className={cn('relative h-full w-full min-w-0', className)}
    >
      {face === 'back' ? (
        <CardBack card={card} tone={tone} current={current} total={total} />
      ) : (
        <CardFront card={card} tone={tone} current={current} total={total} />
      )}
    </div>
  )
}

/**
 * Visible legend for the progress dots, readable on touch too. The dots keep
 * their own screen-reader status labels; this row explains the shapes and
 * colours at a glance (`Abhi`, `Yaad`, `Dobara`, `Baaki`).
 */
export function FlashcardProgressLegend({ className }: { className?: string }) {
  const t = copy.studio.flashcardViewer
  return (
    <ul
      aria-label={t.legendAria}
      data-slot="flashcard-legend"
      className={cn(
        'flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 font-hand text-[0.68rem] font-bold text-muted-foreground sm:text-xs',
        className,
      )}
    >
      <li className="inline-flex min-w-0 items-center gap-1">
        <span
          aria-hidden="true"
          className={cn(
            'h-2.5 w-5 shrink-0 rounded-full border-2 border-foreground/80',
            flashcardToneAt(0).bar,
          )}
        />
        {t.legendCurrent}
      </li>
      <li className="inline-flex min-w-0 items-center gap-1">
        <span
          aria-hidden="true"
          className="size-2.5 shrink-0 rounded-full border-2 border-foreground/80 bg-hl-3"
        />
        {t.statusKnown}
      </li>
      <li className="inline-flex min-w-0 items-center gap-1">
        <span
          aria-hidden="true"
          className="size-2.5 shrink-0 rounded-full border-2 border-foreground/80 bg-hl-2"
        />
        {t.statusAgain}
      </li>
      <li className="inline-flex min-w-0 items-center gap-1">
        <span
          aria-hidden="true"
          className="size-2.5 shrink-0 rounded-full border-2 border-foreground/50 bg-foreground/20"
        />
        {t.statusUnseen}
      </li>
    </ul>
  )
}

export type FlashcardCompleteCardProps = {
  knownCount: number
  againCount: number
  summary: string
  onRequeue: () => void
  onRestart: () => void
  onClose: () => void
}

/**
 * Completion card: celebrating pixel NiNi, the round summary with scannable
 * known/again stats and the existing re-queue, restart and close actions.
 * Confetti is fired once by the viewer through `celebrate('milestone')`.
 */
export function FlashcardCompleteCard({
  knownCount,
  againCount,
  summary,
  onRequeue,
  onRestart,
  onClose,
}: FlashcardCompleteCardProps) {
  const t = copy.studio.flashcardViewer
  return (
    <section
      data-slot="flashcard-complete"
      className="flex w-full max-w-md min-w-0 flex-col items-center gap-3.5 rounded-[1.5rem] border-[3px] border-foreground/85 bg-paper px-5 py-6 text-center text-foreground shadow-[6px_6px_0_var(--ink-shadow)] sm:gap-4 sm:px-8 sm:py-8 [@media(max-height:520px)]:gap-2 [@media(max-height:520px)]:py-4"
    >
      <Mascot mood="celebrating" size="xl" />
      <div className="flex min-w-0 flex-col gap-1.5">
        <h2 className="min-w-0 font-display text-2xl leading-tight text-foreground text-balance wrap-break-word sm:text-3xl">
          {t.completeTitle}
        </h2>
        <p
          data-slot="flashcard-complete-summary"
          className="min-w-0 font-hand text-base leading-snug text-foreground/90 wrap-break-word sm:text-lg"
        >
          {summary}
        </p>
      </div>
      <div
        role="group"
        aria-label={t.completeStatsAria}
        data-slot="flashcard-complete-stats"
        className={cn(
          'grid w-full min-w-0 gap-2',
          againCount > 0 ? 'grid-cols-2' : 'grid-cols-1',
        )}
      >
        <div
          data-slot="flashcard-stat"
          data-stat="known"
          className="flex min-w-0 items-center justify-center gap-1.5 rounded-xl border-2 border-foreground/80 bg-hl-3 px-2 py-1.5 text-hl-ink shadow-ink"
        >
          <CheckIcon className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 font-display text-lg leading-none tabular-nums">
            {knownCount}
          </span>
          <span className="min-w-0 font-hand text-sm leading-none font-bold">
            {t.statusKnown}
          </span>
        </div>
        {againCount > 0 ? (
          <div
            data-slot="flashcard-stat"
            data-stat="again"
            className="flex min-w-0 items-center justify-center gap-1.5 rounded-xl border-2 border-foreground/80 bg-hl-2 px-2 py-1.5 text-hl-ink shadow-ink"
          >
            <RefreshCwIcon className="size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 font-display text-lg leading-none tabular-nums">
              {againCount}
            </span>
            <span className="min-w-0 font-hand text-sm leading-none font-bold">
              {t.statusAgain}
            </span>
          </div>
        ) : null}
      </div>
      <div className="flex w-full min-w-0 flex-col gap-2 pt-1">
        {againCount > 0 ? (
          <Button
            type="button"
            variant="stamp"
            data-tone="redo"
            data-slot="flashcard-complete-requeue"
            className="min-h-12 w-full justify-center gap-1.5 px-4 text-base"
            onClick={onRequeue}
          >
            <RefreshCwIcon aria-hidden="true" />
            {t.requeue.replace('{n}', String(againCount))}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          data-slot="flashcard-complete-restart"
          className="min-h-12 w-full gap-1.5 border-2 border-foreground/80 bg-background text-foreground shadow-ink hover:bg-sticky"
          onClick={onRestart}
        >
          <RotateCcwIcon aria-hidden="true" />
          {t.restart}
        </Button>
        <Button
          type="button"
          variant="ghost"
          data-slot="flashcard-complete-close"
          className="min-h-11 w-full gap-1.5"
          onClick={onClose}
        >
          {t.close}
        </Button>
      </div>
    </section>
  )
}

export function FlashcardViewer({ deck, onOpenChange }: FlashcardViewerProps) {
  const { reduced } = useMotionPrefs()
  const fullscreen = useFullscreen()
  const t = copy.studio.flashcardViewer
  const cards = deck.cards
  const total = cards.length

  const [order, setOrder] = useState<number[]>(() => cards.map((_, index) => index))
  const [step, setStep] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [direction, setDirection] = useState(1)
  const [statuses, setStatuses] = useState<Record<number, CardStatus>>({})
  const [completed, setCompleted] = useState(false)
  const cardRef = useRef<HTMLButtonElement>(null)
  const celebratedRef = useRef(false)

  const cardIndex = order[step] ?? 0
  const card = cards[cardIndex]
  const roundTotal = order.length

  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true })
  }, [])

  const flip = useCallback(() => {
    haptic('tap')
    setFlipped((value) => !value)
  }, [])

  const go = useCallback(
    (delta: number) => {
      const next = Math.min(order.length - 1, Math.max(0, step + delta))
      if (next === step) return
      setDirection(delta)
      setFlipped(false)
      setStep(next)
      haptic('tap')
    },
    [order.length, step],
  )

  const shuffle = useCallback(() => {
    if (total < 2) return
    setOrder((current) => {
      const next = [...current]
      for (let index = next.length - 1; index > 0; index -= 1) {
        const swap = Math.floor(Math.random() * (index + 1))
        ;[next[index], next[swap]] = [next[swap], next[index]]
      }
      return next
    })
    setCompleted(false)
    setDirection(1)
    setFlipped(false)
    setStep(0)
    haptic('tap')
  }, [total])

  const reset = useCallback(() => {
    setOrder(cards.map((_, index) => index))
    setStatuses({})
    setCompleted(false)
    setDirection(1)
    setFlipped(false)
    setStep(0)
    haptic('tap')
  }, [cards])

  const mark = useCallback(
    (status: CardStatus) => {
      const nextStatuses = { ...statuses, [cardIndex]: status }
      setStatuses(nextStatuses)
      if (step >= order.length - 1) {
        setCompleted(true)
        return
      }
      haptic('tap')
      setDirection(1)
      setFlipped(false)
      setStep(step + 1)
    },
    [cardIndex, order.length, statuses, step],
  )

  const requeue = useCallback(() => {
    const again = order.filter((index) => statuses[index] === 'again')
    if (again.length === 0) return
    setOrder(again)
    setStatuses({})
    setCompleted(false)
    setDirection(1)
    setFlipped(false)
    setStep(0)
    haptic('tap')
  }, [order, statuses])

  useEffect(() => {
    if (!completed) {
      celebratedRef.current = false
      return
    }
    if (celebratedRef.current) return
    celebratedRef.current = true
    haptic('success')
    celebrate('milestone', { reduced, origin: { x: 0.5, y: 0.6 } })
  }, [completed, reduced])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (completed) return
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target
      if (
        target instanceof Element &&
        target.closest('input, textarea, select, [contenteditable="true"]') !== null
      ) {
        return
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        go(-1)
        return
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        go(1)
        return
      }
      if (event.key === 's' || event.key === 'S') {
        event.preventDefault()
        shuffle()
        return
      }
      if (event.key === 'r' || event.key === 'R') {
        event.preventDefault()
        reset()
        return
      }
      if (event.key === ' ' || event.key === 'Enter') {
        // Let focused buttons and links keep their native Space / Enter activation.
        if (
          target instanceof Element &&
          target.closest('button, a, [role="button"]') !== null
        ) {
          return
        }
        event.preventDefault()
        flip()
      }
    }
    // Capture phase: Base UI's dialog focus trap stops keydowns bubbling past the dialog.
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [completed, flip, go, reset, shuffle])

  if (!card || total === 0) return null

  const tone = flashcardToneAt(cardIndex)
  const stackOne = flashcardToneAt(order[step + 1] ?? cardIndex + 1)
  const stackTwo = flashcardToneAt(order[step + 2] ?? cardIndex + 2)
  const knownCount = order.filter((index) => statuses[index] === 'known').length
  const againCount = order.filter((index) => statuses[index] === 'again').length
  const summary =
    againCount === 0
      ? t.completeAllKnown.replace('{known}', String(knownCount))
      : t.completeBody
          .replace('{known}', String(knownCount))
          .replace('{again}', String(againCount))
  const liveText = completed
    ? `${t.completeTitle} ${summary}`
    : t.liveCard
        .replace('{current}', String(step + 1))
        .replace('{total}', String(roundTotal))
        .replace('{question}', card.question)

  const stepVariants = reduced
    ? presets.fadeSwap
    : {
        enter: (dir: number) => ({
          x: dir >= 0 ? 28 : -28,
          opacity: 0,
        }),
        center: {
          x: 0,
          opacity: 1,
          transition: spring.gentle,
        },
        exit: (dir: number) => ({
          x: dir >= 0 ? -20 : 20,
          opacity: 0,
          transition: { duration: duration.fast, ease: ease.out },
        }),
      }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        data-slot="flashcard-viewer"
        data-pseudo-fullscreen={fullscreen.pseudo ? '' : undefined}
        className="fixed top-0 left-0 flex h-dvh max-h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-background p-0 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] sm:max-w-none"
      >
        <DialogDescription className="sr-only">{deck.description}</DialogDescription>
        <p className="sr-only" role="status" aria-live="polite">
          {liveText}
        </p>
        <header className="@container flex shrink-0 items-center gap-2 border-b-2 border-foreground/80 bg-paper px-2 pt-[max(env(safe-area-inset-top),0.5rem)] pb-2 sm:px-4">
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
          <StudioViewerActions
            kind="flashcard"
            recordId={deck.id}
            recordTitle={deck.title}
            fullscreen={fullscreen}
          />
        </header>

        {completed ? (
          <div
            data-slot="flashcard-desk"
            className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background"
          >
            <DeskBackdrop />
            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
              <FlashcardCompleteCard
                knownCount={knownCount}
                againCount={againCount}
                summary={summary}
                onRequeue={requeue}
                onRestart={reset}
                onClose={() => onOpenChange(false)}
              />
            </div>
          </div>
        ) : (
        <div
          data-slot="flashcard-desk"
          className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background"
        >
          <DeskBackdrop />

          <div className="relative mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-4 [@media(max-height:520px)]:gap-1.5 [@media(max-height:520px)]:py-1.5">
            <div className="mx-auto flex w-full max-w-xl shrink-0 flex-col gap-1.5">
              <div className="flex w-full min-w-0 items-center gap-2">
                <ol
                  aria-label={t.progressAria}
                  className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5"
                >
                  {order.map((originalIndex, index) => {
                    const active = index === step
                    const status = statuses[originalIndex]
                    const statusLabel =
                      status === 'known'
                        ? t.statusKnown
                        : status === 'again'
                          ? t.statusAgain
                          : t.statusUnseen
                    return (
                      <li
                        key={originalIndex}
                        className="flex h-3.5 w-3.5 shrink-0 items-center justify-center"
                      >
                        <span
                          aria-hidden="true"
                          data-slot="flashcard-dot"
                          data-active={active || undefined}
                          data-status={status}
                          className={cn(
                            'block size-2.5 rounded-full border-2 border-foreground/80',
                            DOT_TRANSITION,
                            active && 'scale-x-[1.7] scale-y-[1.35]',
                            status === 'known'
                              ? 'bg-hl-3'
                              : status === 'again'
                                ? 'bg-hl-2'
                                : flashcardToneAt(originalIndex).bar,
                            !active && !status && 'opacity-55',
                          )}
                        />
                        <span className="sr-only">
                          {t.progressDotAria
                            .replace('{current}', String(index + 1))
                            .replace('{total}', String(roundTotal))
                            .replace('{status}', statusLabel)}
                        </span>
                      </li>
                    )
                  })}
                </ol>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  className="size-11 shrink-0 border-2 border-foreground/80 bg-paper text-foreground shadow-ink hover:bg-sticky"
                  aria-label={t.shuffleAria}
                  aria-keyshortcuts="S"
                  title={t.shuffle}
                  disabled={total < 2}
                  onClick={shuffle}
                >
                  <ShuffleIcon aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  className="size-11 shrink-0 border-2 border-foreground/80 bg-paper text-foreground shadow-ink hover:bg-sticky"
                  aria-label={t.resetAria}
                  aria-keyshortcuts="R"
                  title={t.reset}
                  onClick={reset}
                >
                  <RotateCcwIcon aria-hidden="true" />
                </Button>
              </div>
              <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <FlashcardProgressLegend />
                <p
                  aria-hidden="true"
                  data-slot="flashcard-key-hint"
                  className="hidden min-w-0 font-hand text-xs text-muted-foreground pointer-fine:flex"
                >
                  {t.studyHint}
                </p>
              </div>
            </div>

            <div className="relative min-h-0 flex-1">
              <div className="absolute inset-0 flex items-center justify-center p-1.5 sm:p-2">
                <div className="relative h-full max-h-[36rem] w-full max-w-xl">
                  <div
                    aria-hidden="true"
                    className={cn(
                      'absolute inset-0 translate-x-1.5 translate-y-2 rotate-[2.4deg] rounded-[1.5rem] border-[3px] border-foreground/80 shadow-[6px_6px_0_var(--ink-shadow)]',
                      stackTwo.face,
                    )}
                  />
                  <div
                    aria-hidden="true"
                    className={cn(
                      'absolute inset-0 -translate-x-1 translate-y-1 -rotate-[1.8deg] rounded-[1.5rem] border-[3px] border-foreground/80 shadow-[6px_6px_0_var(--ink-shadow)]',
                      stackOne.face,
                    )}
                  />

                  <AnimatePresence initial={false} mode="popLayout" custom={direction}>
                    <motion.div
                      key={`${cardIndex}-${step}-${order.join('.')}`}
                      custom={direction}
                      variants={stepVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      className="absolute inset-0"
                      style={reduced ? undefined : { perspective: '1400px' }}
                    >
                      <FlipCard
                        card={card}
                        tone={tone}
                        current={step + 1}
                        total={roundTotal}
                        flipped={flipped}
                        reduced={reduced}
                        onFlip={flip}
                        buttonRef={cardRef}
                      />
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>

            <footer
              data-slot="flashcard-footer"
              className="mx-auto flex w-full max-w-xl shrink-0 flex-col gap-2 pb-[max(env(safe-area-inset-bottom),0.35rem)] [@media(max-height:520px)]:flex-row [@media(max-height:520px)]:items-center"
            >
              <div className="flex items-center gap-2 [@media(max-height:520px)]:shrink-0">
                <Button
                  type="button"
                  variant="stamp"
                  data-tone="ok"
                  data-slot="flashcard-mark"
                  data-mark="known"
                  className="min-h-12 flex-1 justify-center gap-1.5 px-3 [@media(max-height:520px)]:min-h-11 [@media(max-height:520px)]:flex-none"
                  aria-label={t.knownAria}
                  onClick={() => mark('known')}
                >
                  <CheckIcon data-icon="inline-start" aria-hidden="true" />
                  {t.known}
                </Button>
                <Button
                  type="button"
                  variant="stamp"
                  data-tone="fail"
                  data-slot="flashcard-mark"
                  data-mark="again"
                  className="min-h-12 flex-1 justify-center gap-1.5 px-3 [@media(max-height:520px)]:min-h-11 [@media(max-height:520px)]:flex-none"
                  aria-label={t.againAria}
                  onClick={() => mark('again')}
                >
                  <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
                  {t.again}
                </Button>
              </div>
              <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 min-w-11 shrink-0 gap-1 border-2 border-foreground/80 bg-paper px-2.5 text-foreground shadow-ink hover:bg-sticky sm:px-3 [@media(max-height:520px)]:min-h-11"
                  aria-label={t.prevAria}
                  aria-keyshortcuts="ArrowLeft"
                  disabled={step === 0}
                  onClick={() => go(-1)}
                >
                  <ChevronLeftIcon aria-hidden="true" />
                  <span className="hidden sm:inline">{t.prev}</span>
                </Button>
                <Button
                  type="button"
                  className="min-h-12 min-w-0 flex-1 gap-2 border-2 border-foreground/80 bg-primary text-base font-bold text-primary-foreground shadow-[4px_4px_0_var(--ink-shadow)] transition-[color,background-color,border-color,box-shadow,transform] hover:bg-primary active:translate-x-0.5 active:translate-y-0.5 active:shadow-none sm:max-w-xs [@media(max-height:520px)]:min-h-11"
                  aria-pressed={flipped}
                  aria-keyshortcuts="Space"
                  onClick={flip}
                >
                  <RotateCwIcon aria-hidden="true" />
                  <span className="truncate">{flipped ? t.showQuestion : t.showAnswer}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 min-w-11 shrink-0 gap-1 border-2 border-foreground/80 bg-paper px-2.5 text-foreground shadow-ink hover:bg-sticky sm:px-3 [@media(max-height:520px)]:min-h-11"
                  aria-label={t.nextAria}
                  aria-keyshortcuts="ArrowRight"
                  disabled={step === roundTotal - 1}
                  onClick={() => go(1)}
                >
                  <span className="hidden sm:inline">{t.next}</span>
                  <ChevronRightIcon aria-hidden="true" />
                </Button>
              </div>
            </footer>
          </div>
        </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default FlashcardViewer
