// Paper-page boot scene for lazy route loads (src/app/router.tsx `RouteLoading`)
// and the first-run welcome check (WelcomeRoute): ThemeDoodles behind a paper
// sheet with a quiet header rule, three skeleton lines and a live tiny NiNi
// beside the rotating plain-first route lines (docs/design-system.md §3, §7).
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from 'cn'
import { Mascot } from '@/components/brand/Mascot'
import { ThemeDoodles } from '@/components/experience/ThemeDoodles'
import { Skeleton } from '@/components/ui/skeleton'
import { copy } from '@/copy'
import { presets, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'

const LINE_INTERVAL_MS = 2600

export type RouteLoadingSceneProps = {
  /** Screen-reader status name; defaults to `copy.empty.loading.routeAria`. */
  label?: string
  className?: string
}

export function RouteLoadingScene({
  label = copy.empty.loading.routeAria,
  className,
}: RouteLoadingSceneProps): ReactNode {
  const { reduced } = useMotionPrefs()
  const copyTone = useSettings((state) => state.copyTone)
  const lines = copy.empty.loading.routeLines
  const [lineIndex, setLineIndex] = useState(0)

  useEffect(() => {
    if (reduced || copyTone === 'seedha' || lines.length < 2) return
    const timer = window.setInterval(() => {
      setLineIndex((current) => (current + 1) % lines.length)
    }, LINE_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [reduced, copyTone, lines.length])

  const line =
    reduced || copyTone === 'seedha'
      ? (lines[0] ?? '')
      : (lines[lineIndex % lines.length] ?? lines[0] ?? '')

  return (
    <div
      data-slot="route-loading"
      role="status"
      aria-live="polite"
      aria-label={label}
      className={cn(
        'relative flex min-h-dvh w-full items-center justify-center overflow-hidden bg-background px-4 py-10 text-foreground',
        className,
      )}
    >
      <ThemeDoodles scene="loading" className="absolute inset-0 opacity-40" />
      <div
        aria-hidden="true"
        className="relative w-full max-w-md rounded-[1.75rem] border-2 border-foreground/80 bg-paper px-5 py-5 shadow-ink sm:px-6 sm:py-6"
      >
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex min-w-0 flex-col gap-2.5">
            <Skeleton className="h-2.5 w-24 rounded-full" />
            <div className="h-px w-full bg-rule" />
          </div>
          <div className="flex min-w-0 flex-col gap-2.5">
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/5" />
          </div>
          <div className="flex min-w-0 items-center gap-2.5 border-t border-rule/70 pt-3">
            <Mascot size="sm" mood="curious" decorative className="shrink-0" />
            <div className="flex min-w-0 flex-1 items-center">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={line}
                  variants={presets.fadeSwap}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="min-w-0 font-hand text-sm leading-snug text-muted-foreground wrap-break-word [overflow-wrap:anywhere]"
                >
                  {line}
                </motion.span>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
