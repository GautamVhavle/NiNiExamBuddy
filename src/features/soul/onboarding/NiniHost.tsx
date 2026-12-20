// NiNi's stage: the live mascot beside a sticky-note speech bubble holding the
// step's question (Figtree 600) and an aside slot (Kalam) for sarcasm, nudges
// and reactions. The question is the QuestionnaireTitle, wired to the step's
// fieldset via aria-labelledby, and types in word by word (skipped when
// reduced motion is on; a tap or any key finishes it instantly).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useAnimationControls } from 'motion/react'
import { cn } from 'cn'
import { Mascot } from '@/components/brand/Mascot'
import type { MascotMood } from '@/components/brand/Mascot'
import type { NiniCatHandle } from '@/components/brand/NiniCat'
import { QuestionnaireTitle } from '@/components/ui/questionnaire'
import { ease, presets } from '@/lib/motion'
import type { CopyTone } from '@/stores/settings'
import type { OnboardingStepId, ToneText } from '../onboarding-steps'

export type NiniAsideTone = 'aside' | 'nudge' | 'reaction'

export type NiniHostProps = {
  stepId: OnboardingStepId
  question: string
  questionId: string
  /** The step's static aside, with a masti and a plain Seedha line. */
  stepAside: ToneText
  /** What the aside slot shows right now: nudge, reaction or null for the step aside. */
  aside: string | null
  asideTone: NiniAsideTone
  /** Active copy tone; picks the Seedha or masti step aside. */
  copyTone: CopyTone
  mood: MascotMood
  reduced: boolean
  /** Play NiNi's trick once the question finishes typing (first visit per step only). */
  playTrick: boolean
  onTrickDone: (stepId: OnboardingStepId) => void
  /** Increments when the roast slider lands on level 5; the bubble wiggles once. */
  wiggle: number
}

const REVEAL_PER_WORD_MS = 35
const REVEAL_MAX_MS = 600

export function NiniHost({
  stepId,
  question,
  questionId,
  stepAside,
  aside,
  asideTone,
  copyTone,
  mood,
  reduced,
  playTrick,
  onTrickDone,
  wiggle,
}: NiniHostProps) {
  const words = useMemo(() => question.split(/\s+/).filter(Boolean), [question])
  const stepAsideText = copyTone === 'seedha' ? stepAside.seedha : stepAside.masti
  const activeAside = aside ?? stepAsideText
  const [visibleWords, setVisibleWords] = useState(() =>
    reduced || words.length <= 1 ? words.length : 0,
  )
  const timerRef = useRef<number | null>(null)
  const niniRef = useRef<NiniCatHandle | null>(null)
  const trickPlayedRef = useRef(false)
  const wiggleControls = useAnimationControls()

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  useEffect(() => {
    if (reduced || words.length <= 1) return
    const total = Math.min(REVEAL_MAX_MS, REVEAL_PER_WORD_MS * words.length)
    const delay = total / words.length
    let count = 0
    const tick = () => {
      count += 1
      setVisibleWords(count)
      if (count < words.length) {
        timerRef.current = window.setTimeout(tick, delay)
      } else {
        timerRef.current = null
      }
    }
    timerRef.current = window.setTimeout(tick, delay)
    return clearTimer
  }, [words, reduced, clearTimer])

  const revealed = visibleWords >= words.length

  const finishTyping = useCallback(() => {
    if (revealed) return
    clearTimer()
    setVisibleWords(words.length)
  }, [clearTimer, revealed, words.length])

  // Any key press finishes the reveal; the key's own action still runs.
  useEffect(() => {
    if (revealed) return
    const onKey = () => finishTyping()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [revealed, finishTyping])

  // First visit to a step: one trick, once the question is fully shown.
  useEffect(() => {
    if (!revealed || reduced || !playTrick || trickPlayedRef.current) return
    trickPlayedRef.current = true
    niniRef.current?.trick()
    onTrickDone(stepId)
  }, [revealed, reduced, playTrick, stepId, onTrickDone])

  // Roast level 5: one half-amplitude wiggle of the bubble.
  useEffect(() => {
    if (wiggle === 0 || reduced) return
    wiggleControls.start({
      x: [0, -3, 3, -2, 2, 0],
      transition: { duration: 0.3, ease: ease.inOut },
    })
  }, [wiggle, reduced, wiggleControls])

  return (
    <div data-slot="nini-host" className="flex shrink-0 items-start gap-2 sm:gap-3">
      <Mascot
        size="xl"
        mood={mood}
        interactive
        niniRef={niniRef}
        className="[@media(max-height:600px)]:size-12 [@media(max-height:420px)]:hidden"
      />
      <motion.div
        variants={presets.slap}
        initial={reduced ? false : 'hidden'}
        animate="visible"
        className="relative min-w-0 flex-1"
      >
        <span
          aria-hidden="true"
          className="absolute top-4 -left-[7px] size-3 rotate-45 border-b-2 border-l-2 border-foreground/80 bg-sticky [@media(max-height:420px)]:hidden"
        />
        <motion.div
          data-slot="nini-bubble"
          data-typing={revealed ? 'complete' : 'typing'}
          animate={wiggleControls}
          onClick={finishTyping}
          className="relative rounded-xl border-2 border-foreground/80 bg-sticky px-3.5 py-2.5 text-foreground shadow-ink sm:px-4 sm:py-3 [@media(max-height:500px)]:py-1.5"
        >
          <QuestionnaireTitle
            id={questionId}
            render={<h2 tabIndex={-1} />}
            className="relative m-0 min-w-0 font-sans text-[length:clamp(1.125rem,4vh,1.5rem)] leading-snug font-semibold tracking-tight text-balance text-foreground outline-none"
          >
            <span aria-hidden="true" className="invisible">
              {question}
            </span>
            <span aria-hidden="true" className="absolute inset-0">
              {words.slice(0, visibleWords).join(' ')}
            </span>
            <span className="sr-only">{question}</span>
          </QuestionnaireTitle>
          <motion.p
            key={activeAside}
            data-slot="nini-aside"
            data-tone={asideTone}
            variants={presets.fadeSwap}
            initial={reduced ? false : 'initial'}
            animate="animate"
            className={cn(
              'mt-1.5 min-w-0 font-hand text-sm leading-snug text-balance [@media(max-height:500px)]:mt-0.5',
              asideTone === 'nudge' ? 'font-bold text-destructive' : 'text-foreground/80',
            )}
          >
            {activeAside}
          </motion.p>
        </motion.div>
      </motion.div>
      <span className="sr-only" aria-live="polite">
        {question} {stepAsideText}
      </span>
    </div>
  )
}
