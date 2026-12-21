// Paper-print loading scene shared by the in-chat `QuizSheet` (`QuizLoadingView`)
// and `/quiz` (`ExamWaitingScreen`): a paper sheet with exam tile and A-D OMR
// accents, ruled print rows feeding in once on mount, NiNi `creating` and the
// rotating plain-first quiz generation lines. One polite live region announces
// the current line slowly (mount, then every third rotation), never per swap.
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { GraduationCapIcon } from 'lucide-react'
import { cn } from 'cn'
import { Mascot } from '@/components/brand/Mascot'
import { copy } from '@/copy'
import { duration, ease, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'

const LINE_INTERVAL_MS = 2200
/** Announce on mount and then only every third rotation (about 6.6 s). */
const ANNOUNCE_EVERY = 3
const ANNOUNCE_DELAY_MS = 80
const ROW_STAGGER_SECONDS = 0.035

const PRINT_ROWS = [
  {
    letter: 'A',
    widthClass: 'w-11/12',
    bubbleClass: 'border-foreground/80 bg-hl-1 text-hl-ink',
    inkClass: 'bg-foreground/30',
  },
  {
    letter: 'B',
    widthClass: 'w-4/5',
    bubbleClass: 'border-foreground/40 bg-paper text-muted-foreground',
    inkClass: 'bg-foreground/20',
  },
  {
    letter: 'C',
    widthClass: 'w-10/12',
    bubbleClass: 'border-foreground/40 bg-paper text-muted-foreground',
    inkClass: 'bg-foreground/25',
  },
  {
    letter: 'D',
    widthClass: 'w-7/12',
    bubbleClass: 'border-foreground/80 bg-hl-3 text-hl-ink',
    inkClass: 'bg-foreground/20',
  },
] as const

const LINE_VARIANTS: Variants = {
  initial: { opacity: 0, y: 4 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: duration.base, ease: ease.out },
  },
  exit: { opacity: 0, transition: { duration: duration.fast, ease: ease.out } },
}

const LINE_FADE_VARIANTS: Variants = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: { duration: duration.base, ease: ease.out },
  },
  exit: { opacity: 0, transition: { duration: duration.fast, ease: ease.out } },
}

export type PaperPrintSceneProps = {
  /** Calm Kalam hint under the rotating line (for example `examWaitingHint`). */
  hint?: string
  /** Kitchen-sink static preview: holds the plain first line and skips timers. */
  staticPreview?: boolean
  className?: string
  /** Existing actions (cancel / back) rendered under the status. */
  children?: ReactNode
}

/**
 * "Paper printing" generation scene. Decorative paper art is `aria-hidden`; the
 * visible line is visual only and the single sr-only status region announces
 * the current line politely at slow cadence. Seedha and static previews hold
 * the plain first line. Reduced motion: static paper, fade-only line swaps.
 */
export function PaperPrintScene({
  hint,
  staticPreview = false,
  className,
  children,
}: PaperPrintSceneProps) {
  const { reduced } = useMotionPrefs()
  const copyTone = useSettings((state) => state.copyTone)
  const lines = copy.empty.loading.quizGeneration
  const holdsLine = staticPreview || copyTone === 'seedha' || lines.length < 2
  const [tick, setTick] = useState(0)
  const [announcedIndex, setAnnouncedIndex] = useState(0)
  const [announced, setAnnounced] = useState(false)

  // Announce the opening line once after mount; screen readers ignore live
  // region content that is already present when the region first appears.
  useEffect(() => {
    const timer = window.setTimeout(() => setAnnounced(true), ANNOUNCE_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (holdsLine) return
    let count = 0
    const timer = window.setInterval(() => {
      count += 1
      setTick(count)
      if (count % ANNOUNCE_EVERY === 0) setAnnouncedIndex(count % lines.length)
    }, LINE_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [holdsLine, lines.length])

  const line = holdsLine ? (lines[0] ?? '') : (lines[tick % lines.length] ?? lines[0] ?? '')
  const announcedLine =
    staticPreview || !announced
      ? ''
      : holdsLine
        ? (lines[0] ?? '')
        : (lines[announcedIndex % lines.length] ?? lines[0] ?? '')
  const feedIn = !reduced && !staticPreview
  const lineVariants = reduced ? LINE_FADE_VARIANTS : LINE_VARIANTS

  return (
    <div
      data-slot="paper-print"
      role="group"
      aria-label={copy.quiz.loadingStatus}
      className={cn('w-full max-w-sm min-w-0', className)}
    >
      <div
        data-slot="paper-print-sheet"
        className="relative flex w-full min-w-0 flex-col overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper text-foreground shadow-ink"
      >
        <div
          aria-hidden="true"
          data-slot="paper-print-head"
          className="flex min-w-0 items-center gap-2.5 border-b-2 border-dashed border-rule/80 px-4 py-3"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink">
            <GraduationCapIcon className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="block h-2 w-24 max-w-full rounded-full bg-rule" />
            <span className="block h-2 w-14 max-w-full rounded-full bg-rule/70" />
          </div>
          <span className="block h-6 w-10 shrink-0 rounded-md border-2 border-dashed border-rule/90" />
        </div>

        <div
          aria-hidden="true"
          data-slot="paper-print-lines"
          className="relative px-4 py-1 pl-10"
        >
          <span className="pointer-events-none absolute inset-y-0 left-6 w-0.5 bg-margin" />
          <div className="flex min-w-0 flex-col">
            {PRINT_ROWS.map((row, index) => (
              <motion.div
                key={row.letter}
                initial={feedIn ? { opacity: 0, y: -6 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  feedIn
                    ? {
                        duration: duration.base,
                        ease: ease.out,
                        delay: index * ROW_STAGGER_SECONDS,
                      }
                    : undefined
                }
                className="flex h-7 min-w-0 items-center gap-2 border-b border-rule/90"
              >
                <span
                  className={cn(
                    'flex size-5 shrink-0 items-center justify-center rounded-full border-2 font-mono text-[0.55rem] leading-none font-bold',
                    row.bubbleClass,
                  )}
                >
                  {row.letter}
                </span>
                <span
                  className={cn('h-2 min-w-0 rounded-full', row.widthClass, row.inkClass)}
                />
              </motion.div>
            ))}
          </div>
        </div>

        <div className="flex min-w-0 flex-col items-center gap-3 border-t-2 border-dashed border-rule/80 px-4 py-5 text-center sm:px-5">
          <Mascot mood="creating" size="xl" interactive />
          <div className="flex min-h-16 w-full min-w-0 items-center justify-center">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={line}
                variants={lineVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                aria-hidden={staticPreview ? undefined : true}
                className="shimmer min-w-0 font-display text-lg leading-tight text-foreground wrap-break-word [overflow-wrap:anywhere] sm:text-xl"
              >
                {line || copy.quiz.loadingTitle}
              </motion.p>
            </AnimatePresence>
          </div>
          {hint ? (
            <p className="min-w-0 max-w-full font-hand text-sm leading-snug text-muted-foreground wrap-break-word">
              {hint}
            </p>
          ) : null}
          {children ? (
            <div className="flex w-full min-w-0 flex-wrap items-center justify-center gap-2">
              {children}
            </div>
          ) : null}
        </div>

        {staticPreview ? null : (
          <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
            {announcedLine}
          </p>
        )}
      </div>
    </div>
  )
}
