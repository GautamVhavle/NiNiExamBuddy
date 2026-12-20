import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CheckIcon, LightbulbIcon, RotateCcwIcon, RotateCwIcon } from 'lucide-react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { haptic, useMotionPrefs } from '@/lib/motion'

const CARD_TONES = [
  'bg-ld-lemon text-ld-ink',
  'bg-ld-pink text-ld-ink',
  'bg-ld-mint text-ld-ink',
] as const

const BACK_TONES = [
  'bg-ld-lemon/55 text-ld-ink',
  'bg-ld-pink/55 text-ld-ink',
  'bg-ld-mint/55 text-ld-ink',
] as const

const DOT_TONES = ['bg-ld-lemon', 'bg-ld-pink', 'bg-ld-mint'] as const

export function FlashcardsDemo() {
  const f = copy.landing.demo.flashcards
  const { reduced } = useMotionPrefs()
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [known, setKnown] = useState<Set<number>>(() => new Set())
  const [notice, setNotice] = useState<string | null>(null)
  const card = f.cards[index] ?? f.cards[0]
  const tone = CARD_TONES[index % CARD_TONES.length] ?? CARD_TONES[0]
  const backTone = BACK_TONES[index % BACK_TONES.length] ?? BACK_TONES[0]

  if (!card) return null

  const flip = () => {
    setFlipped((value) => !value)
    setNotice(null)
    haptic('tap')
  }

  const nextCard = () => {
    setIndex((value) => (value + 1) % f.cards.length)
    setFlipped(false)
  }

  const markKnown = () => {
    setKnown((previous) => {
      const next = new Set(previous)
      next.add(index)
      return next
    })
    setNotice(f.knownDone)
    haptic('success')
    window.setTimeout(nextCard, reduced ? 0 : 380)
  }

  const markAgain = () => {
    setKnown((previous) => {
      const next = new Set(previous)
      next.delete(index)
      return next
    })
    setFlipped(false)
    setNotice(f.againDone)
    haptic('tap')
  }

  return (
    <div data-slot="landing-demo-flashcards" className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-semibold tracking-wide text-ld-muted uppercase">
            {f.badge} · {f.deckMeta}
          </p>
          <h3 className="mt-0.5 font-sans text-lg leading-tight font-bold tracking-tight sm:text-xl">
            {f.title}
          </h3>
        </div>
        <motion.span
          key={index}
          animate={reduced ? undefined : { scale: [1, 1.1, 1] }}
          transition={{ duration: 0.24 }}
          className="ld-stamp bg-ld-lemon"
        >
          {index + 1} / {f.cards.length}
        </motion.span>
      </div>

      <div className="ld-flip-scene relative mx-auto flex w-full max-w-[420px] flex-1 items-center">
        <div
          role="button"
          tabIndex={0}
          aria-label={`${flipped ? f.backKicker : f.frontKicker}: ${flipped ? card.answer : card.question}`}
          aria-pressed={flipped}
          onClick={flip}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              flip()
            }
          }}
          className="ld-flip-card relative h-[250px] w-full cursor-pointer outline-none sm:h-[268px]"
          data-flipped={flipped ? 'true' : 'false'}
        >
          <div
            data-slot="flashcard-face"
            data-face="front"
            aria-hidden={flipped}
            className={cn(
              'ld-flip-face absolute inset-0 flex min-w-0 flex-col rounded-[1.5rem] border-[3px] border-ld-ink p-4 shadow-[6px_6px_0_var(--ld-ink)] sm:p-5',
              tone,
            )}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-2 left-1/2 z-10 h-5 w-20 -translate-x-1/2 -rotate-2 border-2 border-ld-ink/60 bg-white"
            />
            <div className="flex shrink-0 items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ld-ink bg-white px-3 py-1 font-hand text-sm leading-none font-bold text-ld-ink">
                <span
                  aria-hidden="true"
                  className={cn('size-2 rounded-full border border-ld-ink', DOT_TONES[index % DOT_TONES.length])}
                />
                {f.frontKicker}
              </span>
              <span className="font-mono text-sm font-bold tabular-nums text-ld-ink/70">
                {index + 1} / {f.cards.length}
              </span>
            </div>
            <p className="my-auto w-full min-w-0 py-3 text-[clamp(1.05rem,3.6vw,1.5rem)] leading-[1.22] font-bold tracking-[-0.01em] text-balance wrap-break-word">
              {card.question}
            </p>
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
              <span className="rounded-full border-2 border-ld-ink bg-white px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wide text-ld-ink uppercase">
                {card.tag}
              </span>
              <span className="inline-flex items-center gap-1 font-hand text-xs font-bold text-ld-ink/80">
                <LightbulbIcon aria-hidden="true" className="size-3.5" />
                {f.hintLabel}: {card.hint}
              </span>
            </div>
          </div>

          <div
            data-slot="flashcard-face"
            data-face="back"
            aria-hidden={!flipped}
            className={cn(
              'ld-flip-face ld-flip-back absolute inset-0 flex min-w-0 flex-col rounded-[1.5rem] border-[3px] border-ld-ink p-4 shadow-[6px_6px_0_var(--ld-ink)] sm:p-5',
              backTone,
            )}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-2 left-1/2 z-10 h-5 w-20 -translate-x-1/2 -rotate-2 border-2 border-ld-ink/60 bg-white"
            />
            <div className="flex shrink-0 items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ld-ink bg-white px-3 py-1 font-hand text-sm leading-none font-bold text-ld-ink">
                <CheckIcon aria-hidden="true" className="size-3.5" strokeWidth={3} />
                {f.backKicker}
              </span>
              <span className="font-mono text-sm font-bold tabular-nums text-ld-ink/70">
                {index + 1} / {f.cards.length}
              </span>
            </div>
            <p className="my-auto w-full min-w-0 py-3 text-[clamp(0.98rem,2.8vw,1.18rem)] leading-[1.4] font-semibold wrap-break-word">
              {card.answer}
            </p>
            <div className="flex shrink-0 items-center justify-between gap-2">
              <span className="rounded-full border-2 border-ld-ink bg-white px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wide text-ld-ink uppercase">
                {card.tag}
              </span>
              <span className="inline-flex items-center gap-1 font-hand text-xs font-bold text-ld-ink/80">
                <RotateCwIcon aria-hidden="true" className="size-3.5" />
                {f.flipBack}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={flip}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 border-ld-ink bg-white px-3.5 font-hand text-sm font-bold text-ld-ink shadow-[2px_2px_0_var(--ld-ink)] transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-ld-lemon active:translate-y-0 active:shadow-none"
        >
          <RotateCwIcon aria-hidden="true" className="size-3.5" />
          {flipped ? f.flipBack : f.flip}
        </button>
        <button
          type="button"
          onClick={markAgain}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 border-ld-ink bg-ld-pink px-3.5 font-hand text-sm font-bold text-ld-ink shadow-[2px_2px_0_var(--ld-ink)] transition-[transform] duration-150 hover:-translate-y-0.5 active:translate-y-0 active:shadow-none"
        >
          <RotateCcwIcon aria-hidden="true" className="size-3.5" />
          {f.again}
        </button>
        <button
          type="button"
          onClick={markKnown}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 border-ld-ink bg-ld-mint px-3.5 font-hand text-sm font-bold text-ld-ink shadow-[2px_2px_0_var(--ld-ink)] transition-[transform] duration-150 hover:-translate-y-0.5 active:translate-y-0 active:shadow-none"
        >
          <CheckIcon aria-hidden="true" className="size-3.5" strokeWidth={3} />
          {f.known}
        </button>
      </div>

      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {f.cards.map((item, dotIndex) => (
            <span
              key={item.question}
              className={cn(
                'h-2 rounded-full transition-[width,background-color] duration-200',
                dotIndex === index ? 'w-6' : 'w-2',
                known.has(dotIndex) ? 'bg-ld-mint' : dotIndex === index ? 'bg-ld-ink' : 'bg-ld-ink/15',
              )}
            />
          ))}
        </div>
        <div aria-live="polite" className="min-h-4 text-right">
          <AnimatePresence mode="wait">
            {notice ? (
              <motion.p
                key={notice}
                initial={reduced ? false : { opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -3 }}
                transition={{ duration: reduced ? 0 : 0.14 }}
                className="font-hand text-xs leading-snug font-bold text-ld-muted"
              >
                {notice}
              </motion.p>
            ) : (
              <p key="hint" className="font-hand text-xs leading-snug font-bold text-ld-muted">
                {f.flipHint}
              </p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
