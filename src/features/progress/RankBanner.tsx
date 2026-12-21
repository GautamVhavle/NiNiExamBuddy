// src/features/progress/RankBanner.tsx, "Level up" paper banner: new rank
// rubber stamp, one celebrate('milestone') burst and tap/Esc/visible Band kar
// dismiss (design-system §3, copy-deck rank up). Mounted once in the shell
// (connected to the rank-up store); the controlled `rank`/`onDismiss` props
// power the kitchen-sink preview.
import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { celebrate } from '@/lib/celebrate'
import { duration, ease, spring, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'
import { useRankUpStore } from './rank-up'
import type { Rank } from './record'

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

  // One milestone burst per rank-up event through the shared helper; the ref
  // keeps re-renders and reduced-motion toggles from firing a second burst.
  useEffect(() => {
    if (!rank) {
      firedForRef.current = null
      return
    }
    if (firedForRef.current === rank.id) return
    firedForRef.current = rank.id
    celebrate('milestone', { reduced, origin: { x: 0.5, y: 0.12 } })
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
  const unlockLine = rank ? copy.progress.rankUnlocks[rank.id] : ''

  return (
    <AnimatePresence>
      {rank ? (
        <motion.div
          key={rank.id}
          data-slot="rank-banner"
          data-rank={rank.id}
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
          <div className="pointer-events-auto mx-auto flex w-full max-w-xl min-w-0 flex-col gap-2 rounded-lg border-2 border-foreground/80 bg-paper px-4 py-3 text-foreground shadow-ink sm:flex-row sm:items-center sm:gap-3">
            <button
              type="button"
              onClick={dismiss}
              aria-label={`${message}, ${copy.progress.rankUpDismiss}`}
              className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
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
                <span className="font-hand text-xs font-bold tracking-wide text-primary uppercase">
                  {copy.progress.rankUpEyebrow}
                </span>
                <span className="min-w-0 font-display text-base leading-snug wrap-break-word sm:text-lg">
                  {message}
                </span>
                <span
                  data-slot="rank-unlock-line"
                  className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word"
                >
                  {unlockLine}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={dismiss}
              aria-label={copy.progress.rankUpDismiss}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center self-end rounded-md border-2 border-foreground/60 bg-paper px-3 font-hand text-xs font-bold text-foreground transition-colors outline-none hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring sm:self-center"
            >
              {copy.common.close}
            </button>
          </div>
          <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
            {message}
          </p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

export default RankBanner
