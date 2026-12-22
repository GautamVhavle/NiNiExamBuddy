import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { Mascot } from '@/components/brand/Mascot'
import { ThemeDoodles } from '@/components/experience/ThemeDoodles'
import { presets, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'

export type AuthLoadingProps = {
  /** Screen-reader status announced once; callback passes its own line. */
  status?: string
  className?: string
}

const LINE_INTERVAL_MS = 2600

/**
 * Full-screen paper desk scene while the SDK resolves the session or scope:
 * live decorative NiNi, rotating desk lines and a faint paper progress line.
 */
export function AuthLoading({ status = copy.auth.loading.aria, className }: AuthLoadingProps) {
  const copyTone = useSettings((state) => state.copyTone)
  const { reduced } = useMotionPrefs()
  const lines = copy.auth.experience.loadingLines
  const [lineIndex, setLineIndex] = useState(0)

  useEffect(() => {
    if (copyTone === 'seedha' || reduced || lines.length < 2) return
    const timer = window.setInterval(() => {
      setLineIndex((current) => (current + 1) % lines.length)
    }, LINE_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [copyTone, reduced, lines.length])

  const line =
    copyTone === 'seedha' || reduced
      ? (lines[0] ?? '')
      : (lines[lineIndex % lines.length] ?? lines[0] ?? '')

  return (
    <div
      data-slot="auth-loading"
      role="status"
      aria-live="polite"
      className={cn(
        'relative flex min-h-dvh w-full items-center justify-center overflow-hidden bg-background px-4 py-10 text-foreground',
        className,
      )}
    >
      <ThemeDoodles scene="loading" className="absolute inset-0 opacity-40" />
      <span className="sr-only">{status}</span>
      <div aria-hidden="true" className="relative flex w-full max-w-sm flex-col items-center">
        <div className="relative z-10 flex justify-center">
          <Mascot
            size="xl"
            mood="curious"
            decorative
            className="size-24 border-2 border-foreground/80 shadow-ink sm:size-28"
          />
        </div>
        <div className="-mt-11 w-full rounded-[1.75rem] border-2 border-foreground/80 bg-paper px-5 pt-16 pb-6 text-center shadow-ink sm:px-7">
          <div className="flex min-w-0 flex-col items-center gap-3">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={line}
                variants={presets.fadeSwap}
                initial="initial"
                animate="animate"
                exit="exit"
                className="min-w-0 font-display text-xl leading-tight text-foreground wrap-break-word"
              >
                {line}
              </motion.p>
            </AnimatePresence>
            <p className="min-w-0 font-hand text-sm leading-snug text-muted-foreground wrap-break-word">
              {copy.auth.loading.subtitle}
            </p>
            <div
              data-slot="auth-progress"
              className="h-1.5 w-40 max-w-full overflow-hidden rounded-full bg-rule"
            >
              <div className="h-full w-1/3 rounded-full bg-hl-1/70" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
