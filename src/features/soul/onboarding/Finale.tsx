// The one signature moment of "Pehle intro": the Admit card gets stamped
// ADMITTED. Full ceremony on the page and kitchen sink; the Settings rerun
// dialog gets a short stamp-only version that keeps the share button.
import { useEffect, useMemo, useRef } from 'react'
import { motion } from 'motion/react'
import { Share2Icon } from 'lucide-react'
import { Mascot } from '@/components/brand/Mascot'
import type { NiniCatHandle } from '@/components/brand/NiniCat'
import { ShareCardDialog } from '@/components/experience/ShareCardDialog'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import { celebrate } from '@/lib/celebrate'
import { duration, haptic, spring } from '@/lib/motion'
import { AdmitCard, admitSharePayload } from './AdmitCard'
import type { OnboardingDraft } from '../onboarding-steps'

// Card settles, stamp slams (delay 0.12s + spring.bouncy), one milestone
// burst, then NiNi's trick. Tokens keep the beat deliberate and one-shot.
const CELEBRATE_DELAY_MS = duration.slow * 1000
const TRICK_DELAY_MS = CELEBRATE_DELAY_MS + duration.fast * 1000

export type OnboardingFinaleProps = {
  draft: OnboardingDraft
  reduced: boolean
  /** Settings rerun: stamp only, no confetti or continue button; share stays. */
  short: boolean
  onContinue: () => void
  shareOpen: boolean
  onShareOpenChange: (open: boolean) => void
}

export function OnboardingFinale({
  draft,
  reduced,
  short,
  onContinue,
  shareOpen,
  onShareOpenChange,
}: OnboardingFinaleProps) {
  const niniRef = useRef<NiniCatHandle>(null)
  const feltRef = useRef(false)
  const burstRef = useRef(false)
  const trickRef = useRef(false)
  const name = draft.name.trim() || 'Topper'
  const payload = useMemo(() => admitSharePayload(draft), [draft])
  const shareName = payload.name.length > 0 ? payload.name : name
  const shareText = `${copy.shareCard.titles.admit}: ${shareName} · ${copy.shareCard.admit.header}`

  useEffect(() => {
    if (!feltRef.current) {
      feltRef.current = true
      haptic('success')
    }
    if (short) return
    const burstTimer = window.setTimeout(() => {
      if (burstRef.current) return
      burstRef.current = true
      celebrate('milestone', { reduced })
    }, CELEBRATE_DELAY_MS)
    if (reduced) {
      return () => window.clearTimeout(burstTimer)
    }
    const trickTimer = window.setTimeout(() => {
      if (trickRef.current) return
      trickRef.current = true
      niniRef.current?.trick()
    }, TRICK_DELAY_MS)
    return () => {
      window.clearTimeout(burstTimer)
      window.clearTimeout(trickTimer)
    }
  }, [reduced, short])

  return (
    <>
      <div
        data-slot="onboarding-finale"
        className="relative flex min-h-0 flex-1 flex-col items-center justify-center-safe gap-4 overflow-y-auto overscroll-contain px-4 py-6"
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
          <div
            data-slot="finale-actions"
            className="flex min-w-0 flex-wrap items-center justify-center gap-2"
          >
            {!short ? (
              <Button type="button" className="min-h-11 px-5" onClick={onContinue}>
                {copy.onboarding.finale.cta}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="icon-lg"
              data-slot="finale-share"
              className="size-11 shrink-0"
              aria-label={copy.onboarding.finale.shareAria}
              title={copy.onboarding.finale.share}
              onClick={() => onShareOpenChange(true)}
            >
              <Share2Icon aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
      <ShareCardDialog
        open={shareOpen}
        onOpenChange={onShareOpenChange}
        payload={payload}
        shareText={shareText}
      />
    </>
  )
}
