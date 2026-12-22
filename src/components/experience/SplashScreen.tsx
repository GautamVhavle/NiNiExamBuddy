// First-load splash: a ruled paper desk with live NiNi peeking over the sheet,
// the brand lockup, the tagline, and a looping pencil progress line. The gate
// holds the overlay until the first route paints (or a short cap), keeps the
// app inert behind it, then lets AnimatePresence fade the sheet away.
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from 'cn'
import { Mascot } from '@/components/brand/Mascot'
import { ThemeDoodles } from '@/components/experience/ThemeDoodles'
import { copy } from '@/copy'
import { duration, ease, useMotionPrefs } from '@/lib/motion'

const READY_SELECTOR = [
  '[data-slot="chat-view"]',
  '[data-slot="page-shell"]',
  '[data-slot="onboarding-flow"]',
  '[data-slot="landing"]',
  '[data-slot="login-screen"]',
  '[data-slot="route-error"]',
  '[data-slot="kitchen-sink"]',
  '[data-slot="empty-state"]',
  '[data-slot="auth-loading"]',
  '[data-slot="route-loading"]',
  '[data-slot="not-found-scene"]',
].join(',')

const MIN_VISIBLE_MS = 850
const MAX_VISIBLE_MS = 3200
const MIN_VISIBLE_REDUCED_MS = 500
const MAX_VISIBLE_REDUCED_MS = 2200
const EXIT_MS = 360
const EXIT_REDUCED_MS = 180

type SplashPhase = 'visible' | 'leaving' | 'hidden'

export type SplashScreenProps = {
  className?: string
}

export function SplashScreen({ className }: SplashScreenProps): ReactNode {
  const { reduced } = useMotionPrefs()
  const swipeTransition = reduced
    ? { duration: 0 }
    : { duration: duration.slow, delay: 0.12, ease: ease.out }

  return (
    <motion.div
      data-slot="splash-screen"
      role="status"
      aria-live="polite"
      aria-label={copy.splash.aria}
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: reduced ? 0.12 : 0.22, ease: ease.out } }}
      className={cn(
        'fixed inset-0 z-confetti flex min-h-dvh w-full items-center justify-center overflow-hidden overscroll-contain bg-background px-4 py-10 text-foreground',
        className,
      )}
    >
      <ThemeDoodles scene="loading" className="absolute inset-0 opacity-40" />
      <div aria-hidden="true" className="relative w-full max-w-sm">
        <motion.div
          data-slot="splash-sheet"
          initial={reduced ? false : { opacity: 0, y: 10, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: duration.slow, ease: ease.out }}
          className="relative flex min-w-0 flex-col items-center rounded-[1.75rem] border-2 border-foreground/80 bg-paper px-5 pt-16 pb-6 text-center shadow-ink sm:px-7"
        >
          <span
            data-slot="splash-tape"
            className="absolute -top-2.5 left-1/2 z-10 h-5 w-28 -translate-x-1/2 -rotate-2 rounded-[2px] border border-foreground/25 bg-hl-3/85"
          />
          <div
            aria-hidden="true"
            data-slot="splash-rules"
            className="pointer-events-none absolute inset-x-5 inset-y-4 opacity-55 [background-image:repeating-linear-gradient(to_bottom,transparent_0,transparent_26px,var(--rule)_27px)] [mask-image:linear-gradient(to_bottom,transparent,black_16%,black_84%,transparent)]"
          />
          <div
            data-slot="splash-mascot"
            className="absolute -top-11 left-1/2 z-20 -translate-x-1/2 rounded-full border-2 border-foreground/80 bg-paper p-0.5 shadow-ink"
          >
            <Mascot size="xl" mood="curious" decorative className="size-16 sm:size-20" />
          </div>

          <div className="relative flex min-w-0 flex-col items-center gap-2">
            <p className="flex min-w-0 flex-wrap items-baseline justify-center gap-x-2 gap-y-0">
              <span className="font-display text-3xl leading-none text-foreground">
                {copy.splash.brandLead}
              </span>
              <span className="font-sans text-lg leading-none font-extrabold tracking-tight text-foreground">
                {copy.splash.brandTail}
              </span>
            </p>
            <div className="relative flex min-w-0 flex-col items-center">
              <p className="min-w-0 font-hand text-base leading-snug font-bold text-foreground wrap-break-word sm:text-lg">
                {copy.splash.tagline}
              </p>
              <svg
                viewBox="0 0 220 10"
                preserveAspectRatio="none"
                className="mt-0.5 h-2.5 w-48 max-w-full overflow-visible text-hl-1"
                fill="none"
              >
                <motion.path
                  d="M3 6 C 42 1, 84 9, 126 4 S 188 3, 217 6"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  initial={{ pathLength: reduced ? 1 : 0 }}
                  animate={{ pathLength: 1, transition: swipeTransition }}
                />
              </svg>
            </div>
            <div
              data-slot="splash-progress"
              className="mt-2 h-1 w-40 max-w-full overflow-hidden rounded-full bg-rule"
            >
              <div className="splash-pencil h-full w-1/3 rounded-full bg-hl-1" />
            </div>
            <p className="mt-1 min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {copy.splash.line}
            </p>
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}

export type SplashGateProps = {
  children: ReactNode
}

/**
 * Shows the splash on first load only. Children stay mounted behind it from the
 * first frame so route chunks and auth resolve under the paper sheet; the app
 * is inert and hidden from assistive tech until the overlay finishes leaving.
 */
export function SplashGate({ children }: SplashGateProps): ReactNode {
  const { reduced } = useMotionPrefs()
  const [phase, setPhase] = useState<SplashPhase>('visible')

  useEffect(() => {
    if (phase !== 'visible') return
    const start = performance.now()
    const minVisible = reduced ? MIN_VISIBLE_REDUCED_MS : MIN_VISIBLE_MS
    const maxVisible = reduced ? MAX_VISIBLE_REDUCED_MS : MAX_VISIBLE_MS
    let raf = 0
    let finished = false

    const finish = () => {
      if (finished) return
      finished = true
      setPhase('leaving')
    }

    const tick = () => {
      if (finished) return
      const elapsed = performance.now() - start
      if (elapsed >= minVisible && document.querySelector(READY_SELECTOR)) {
        finish()
        return
      }
      if (elapsed >= maxVisible) {
        finish()
        return
      }
      raf = window.requestAnimationFrame(tick)
    }

    raf = window.requestAnimationFrame(tick)
    return () => {
      finished = true
      window.cancelAnimationFrame(raf)
    }
  }, [phase, reduced])

  useEffect(() => {
    if (phase !== 'leaving') return
    const exitMs = reduced ? EXIT_REDUCED_MS : EXIT_MS
    const timer = window.setTimeout(() => setPhase('hidden'), exitMs + 220)
    return () => window.clearTimeout(timer)
  }, [phase, reduced])

  const active = phase !== 'hidden'

  return (
    <>
      <div
        className="contents"
        aria-hidden={active ? true : undefined}
        inert={active ? true : undefined}
      >
        {children}
      </div>
      <AnimatePresence onExitComplete={() => setPhase('hidden')}>
        {phase === 'visible' ? <SplashScreen key="splash" /> : null}
      </AnimatePresence>
    </>
  )
}
