// src/features/progress/RankBanner.tsx — "Level up" paper banner: new rank
// rubber stamp, confetti and tap-to-dismiss (design-system §3, copy-deck rank
// up). Mounted once in the shell (connected to the rank-up store); the
// controlled `rank`/`onDismiss` props power the kitchen-sink preview.
import { useEffect, useRef } from 'react'
import confetti from 'canvas-confetti'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { duration, ease, spring, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'
import { useRankUpStore } from './rank-up'
import type { Rank } from './record'

const CONFETTI_Z = 80 // mirrors the z-confetti token (design-system §2)

function fireRankConfetti(): void {
  try {
    const styles = getComputedStyle(document.documentElement)
    const colors = ['--hl-1', '--hl-2', '--hl-3', '--primary']
      .map((token) => styles.getPropertyValue(token).trim())
      .filter((value) => value.length > 0)
    void confetti({
      particleCount: 60,
      spread: 74,
      startVelocity: 26,
      ticks: 130,
      scalar: 0.7,
      gravity: 1,
      origin: { x: 0.5, y: 0.12 },
      colors: colors.length > 0 ? colors : undefined,
      disableForReducedMotion: true,
      zIndex: CONFETTI_Z,
    })
  } catch {
    // Confetti is a nicety; it must never block the banner.
  }
}

export type RankBannerProps = {
  /** Controlled rank (KitchenSink preview); omitted reads the global store. */
  rank?: Rank | null
  onDismiss?: () => void
  className?: string
}

export function RankBanner({ rank: rankProp, onDismiss, className }: RankBannerProps = {}) {
  const storeRank = useRankUpStore((state) => state.pending)
  const storeDismiss = useRankUpStore((state) => state.dismiss)
  const gamification = useSettings((state) => state.gamification)
  const { reduced } = useMotionPrefs()
  const controlled = rankProp !== undefined
  const rank = controlled ? rankProp : storeRank
  const dismiss = onDismiss ?? storeDismiss
  const firedForRef = useRef<string | null>(null)

  useEffect(() => {
    if (!rank) {
      firedForRef.current = null
      return
    }
    if (firedForRef.current === rank.id) return
    firedForRef.current = rank.id
    if (!reduced) fireRankConfetti()
  }, [rank, reduced])

  useEffect(() => {
    if (!rank) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      dismiss()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [rank, dismiss])

  if (!gamification && !controlled) return null

  const message = rank ? copy.progress.rankUp.replace('{rank}', rank.label) : ''

  return (
    <AnimatePresence>
      {rank ? (
        <motion.div
          key={rank.id}
          data-slot="rank-banner"
          data-rank={rank.id}
          role="status"
          aria-live="assertive"
          className={cn(
            'pointer-events-none fixed inset-x-0 top-0 z-toast px-3 pt-[max(env(safe-area-inset-top),0.75rem)]',
            className,
          )}
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: -24 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: -16 }}
          transition={
            reduced
              ? { duration: duration.fast, ease: ease.out }
              : { duration: duration.slow, ease: ease.out }
          }
        >
          <motion.button
            type="button"
            onClick={dismiss}
            aria-label={`${message} — ${copy.progress.rankUpDismiss}`}
            className="pointer-events-auto mx-auto flex min-h-11 w-full max-w-xl min-w-0 cursor-pointer items-center gap-3 rounded-lg border-2 border-foreground/80 bg-paper px-4 py-3 text-left text-foreground shadow-ink outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <motion.img
              src={`/assets/ranks/${rank.id}.svg`}
              alt=""
              aria-hidden="true"
              className="size-14 shrink-0 object-contain sm:size-16"
              initial={
                reduced
                  ? { opacity: 1 }
                  : { opacity: 0, scale: 1.5, rotate: -12 }
              }
              animate={
                reduced
                  ? { opacity: 1 }
                  : { opacity: 1, scale: 1, rotate: -4 }
              }
              transition={spring.bouncy}
            />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-hand text-xs font-bold tracking-wide text-margin uppercase">
                {copy.progress.rankUpEyebrow}
              </span>
              <span className="min-w-0 font-display text-base leading-snug wrap-break-word sm:text-lg">
                {message}
              </span>
              <span className="font-hand text-xs text-muted-foreground">
                {copy.progress.rankUpDismissHint}
              </span>
            </span>
          </motion.button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

export default RankBanner
