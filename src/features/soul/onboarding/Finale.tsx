// The one signature moment of "Pehle intro": the Admit card gets stamped
// ADMITTED. Full ceremony on the page and kitchen sink; the Settings rerun
// dialog gets a short stamp-only version.
import { useEffect, useRef } from 'react'
import { motion } from 'motion/react'
import { Mascot } from '@/components/brand/Mascot'
import type { NiniCatHandle } from '@/components/brand/NiniCat'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import { fireConfetti, themeConfettiColors } from '@/lib/confetti'
import { haptic, spring } from '@/lib/motion'
import { AdmitCard } from './AdmitCard'
import type { OnboardingDraft } from '../onboarding-steps'

const CONFETTI_Z = 80 // mirrors the z-confetti token (design-system §2)

export type OnboardingFinaleProps = {
  draft: OnboardingDraft
  reduced: boolean
  /** Settings rerun: stamp only, no confetti, no continue button. */
  short: boolean
  onContinue: () => void
}

export function OnboardingFinale({ draft, reduced, short, onContinue }: OnboardingFinaleProps) {
  const niniRef = useRef<NiniCatHandle>(null)
  const name = draft.name.trim() || 'Topper'

  useEffect(() => {
    haptic('success')
    if (reduced || short) return
    try {
      const colors = themeConfettiColors()
      void fireConfetti({
        particleCount: 36,
        spread: 60,
        startVelocity: 24,
        ticks: 120,
        scalar: 0.75,
        gravity: 0.9,
        origin: { x: 0.5, y: 0.6 },
        colors: colors.length > 0 ? colors : undefined,
        zIndex: CONFETTI_Z,
      })
    } catch {
      // Confetti is a nicety; it must never block finishing the intro.
    }
    const timeout = window.setTimeout(() => {
      niniRef.current?.trick()
    }, 260)
    return () => window.clearTimeout(timeout)
  }, [reduced, short])

  return (
    <div
      data-slot="onboarding-finale"
      className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-y-auto overscroll-contain px-4 py-6"
    >
      <motion.div
        initial={reduced ? false : { opacity: 0, y: short ? 0 : 28, scale: short ? 1 : 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={reduced ? { duration: 0.15 } : spring.gentle}
        className="relative w-full max-w-sm"
      >
        <AdmitCard draft={draft} reduced={reduced} />
        <motion.div
          data-slot="admitted-stamp"
          aria-hidden="true"
          initial={reduced ? false : { opacity: 0, scale: 1.5, rotate: -18 }}
          animate={{ opacity: 1, scale: 1, rotate: -8 }}
          transition={reduced ? { duration: 0 } : { ...spring.bouncy, delay: short ? 0 : 0.12 }}
          className="pointer-events-none absolute top-1/3 right-1 rounded-md border-[3px] border-margin bg-paper/85 px-3 py-1 font-display text-2xl leading-none text-margin shadow-ink select-none sm:text-3xl"
        >
          {copy.onboarding.finale.admitted}
        </motion.div>
      </motion.div>

      <div className="flex min-w-0 flex-col items-center gap-2 text-center">
        <Mascot mood="celebrating" size="lg" interactive niniRef={niniRef} />
        <p className="min-w-0 max-w-sm font-hand text-base leading-snug font-bold text-balance text-foreground">
          {copy.onboarding.finale.success.replace('{name}', name)}
        </p>
        {!short ? (
          <Button type="button" className="min-h-11 px-5" onClick={onContinue}>
            {copy.onboarding.finale.cta}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
