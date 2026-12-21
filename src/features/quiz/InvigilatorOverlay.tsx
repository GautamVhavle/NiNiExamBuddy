// src/features/quiz/InvigilatorOverlay.tsx, the exam hall's teacher patrol.
// Purely presentational: warning shows two clear paper notes (a top banner
// below the exam header plus the docked card), watching drops a peeking
// invigilator with scanning pupils, a paper ribbon and a soft scan line, and
// caught presses a PAKDE GAYE! stamp on the desk. The whole layer is
// pointer-events-none, so the teacher never blocks answering. Patrol timings
// and triggers live in CheaterBuddy and are unchanged.
import { AnimatePresence, motion } from 'motion/react'
import { EyeOffIcon, GraduationCapIcon } from 'lucide-react'
import { cn } from 'cn'
import { duration, ease, spring } from '@/lib/motion'
import { copy } from '@/copy'

export type InvigilatorMode = 'warning' | 'watching' | 'caught'

export type PatrolTeacherPeekProps = {
  caught: boolean
  className?: string
}

/** Original peeking-teacher SVG used by the watching and caught states. */
export function PatrolTeacherPeek({ caught, className }: PatrolTeacherPeekProps) {
  return (
    <svg
      viewBox="0 0 210 128"
      role="presentation"
      aria-hidden="true"
      focusable="false"
      className={cn('block h-auto w-full', className)}
    >
      {/* Head peeking down from the top edge of the hall */}
      <path
        d="M31 0 H179 V26 C176 66 148 96 105 96 C62 96 34 66 31 26 Z"
        fill="var(--paper)"
        stroke="var(--foreground)"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path
        d="M31 0 H179 V20 C150 36 128 42 105 42 C82 42 60 36 31 20 Z"
        fill="var(--foreground)"
      />
      {/* Ears */}
      <path
        d="M31 48 C14 47 11 67 31 70"
        fill="var(--paper)"
        stroke="var(--foreground)"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path
        d="M179 48 C196 47 199 67 179 70"
        fill="var(--paper)"
        stroke="var(--foreground)"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      {/* Brows */}
      {caught ? (
        <>
          <path
            d="M50 45 L92 33"
            fill="none"
            stroke="var(--foreground)"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M160 45 L118 33"
            fill="none"
            stroke="var(--foreground)"
            strokeWidth="7"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <path
            d="M50 36 Q72 30 94 40"
            fill="none"
            stroke="var(--foreground)"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M160 36 Q138 30 116 40"
            fill="none"
            stroke="var(--foreground)"
            strokeWidth="7"
            strokeLinecap="round"
          />
        </>
      )}
      {/* Round glasses */}
      <circle
        cx="74"
        cy="62"
        r="21"
        fill="var(--background)"
        stroke="var(--foreground)"
        strokeWidth="6"
      />
      <circle
        cx="136"
        cy="62"
        r="21"
        fill="var(--background)"
        stroke="var(--foreground)"
        strokeWidth="6"
      />
      <path
        d="M95 62 H115"
        fill="none"
        stroke="var(--foreground)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M53 58 L31 52"
        fill="none"
        stroke="var(--foreground)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M157 58 L179 52"
        fill="none"
        stroke="var(--foreground)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M62 52 L70 48"
        fill="none"
        stroke="var(--paper)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M124 52 L132 48"
        fill="none"
        stroke="var(--paper)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {/* Scanning pupils */}
      <g className="invigilator-pupils">
        <circle cx="74" cy="63" r="6" fill="var(--foreground)" />
        <circle cx="136" cy="63" r="6" fill="var(--foreground)" />
        {caught ? null : (
          <>
            <circle cx="72" cy="61" r="2" fill="var(--paper)" />
            <circle cx="134" cy="61" r="2" fill="var(--paper)" />
          </>
        )}
      </g>
      {/* Nose + moustache */}
      <path
        d="M105 60 C101 72 100 79 108 82"
        fill="none"
        stroke="var(--foreground)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M82 95 Q105 87 128 95"
        fill="none"
        stroke="var(--foreground)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      {caught ? (
        <path
          d="M94 108 Q105 101 116 108"
          fill="none"
          stroke="var(--foreground)"
          strokeWidth="5"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M96 105 Q105 109 114 105"
          fill="none"
          stroke="var(--foreground)"
          strokeWidth="5"
          strokeLinecap="round"
        />
      )}
    </svg>
  )
}

export type PatrolWarningNoteProps = {
  warningMs: number
  className?: string
}

/**
 * Top-centre warning paper note: danger stripe and tile on paper (readable,
 * not a red wall), existing warning copy and the draining bar.
 */
export function PatrolWarningNote({ warningMs, className }: PatrolWarningNoteProps) {
  return (
    <div
      data-slot="invigilator-warning-note"
      className={cn(
        'flex w-full max-w-sm min-w-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper text-left text-foreground shadow-ink',
        className,
      )}
    >
      <span aria-hidden="true" className="w-1.5 shrink-0 bg-destructive" />
      <div className="flex min-w-0 flex-1 items-start gap-2.5 px-3 py-2.5">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-destructive text-destructive-foreground shadow-ink"
        >
          <EyeOffIcon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="min-w-0 font-display text-sm leading-tight wrap-break-word sm:text-base">
            {copy.quiz.buddyWarningTitle}
          </p>
          <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word sm:text-sm">
            {copy.quiz.buddyWarningBody}
          </p>
          <div
            aria-hidden="true"
            className="buddy-warning-drain h-1.5 overflow-hidden rounded-full border border-foreground/30 bg-muted"
          >
            <span
              className="block h-full bg-destructive"
              style={{ animationDuration: `${warningMs}ms` }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export type PatrolRibbonProps = {
  caught: boolean
  className?: string
}

/**
 * Watching/caught paper ribbon with a graduation-cap teacher motif tile. The
 * peeking teacher SVG is the main motif; this tag keeps the state readable.
 */
export function PatrolRibbon({ caught, className }: PatrolRibbonProps) {
  return (
    <p
      data-slot="invigilator-ribbon-note"
      className={cn(
        'flex max-w-[calc(100vw-1rem)] min-w-0 items-center gap-1.5 rounded-md border-2 bg-paper px-2.5 py-1 text-center font-hand text-xs leading-snug font-bold text-foreground shadow-ink sm:text-sm',
        caught ? 'border-destructive text-destructive' : 'border-foreground/80',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'flex size-6 shrink-0 items-center justify-center rounded-md border border-foreground/70',
          caught ? 'bg-destructive text-destructive-foreground' : 'bg-hl-1 text-hl-ink',
        )}
      >
        <GraduationCapIcon className="size-3.5" />
      </span>
      <span className="min-w-0 wrap-break-word">
        {caught ? copy.quiz.buddyWatchingCaughtRibbon : copy.quiz.buddyWatchingTitle}
      </span>
    </p>
  )
}

export type PatrolStampProps = {
  reduced: boolean
  className?: string
}

/** `PAKDE GAYE!` stamp press. Motion: spring bouncy; reduced: quick fade. */
export function PatrolStamp({ reduced, className }: PatrolStampProps) {
  return (
    <motion.span
      data-slot="invigilator-stamp"
      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.18, rotate: -11 }}
      animate={{ opacity: 1, scale: 1, rotate: -7 }}
      transition={
        reduced ? { duration: duration.fast, ease: ease.out } : spring.bouncy
      }
      className={cn(
        'invigilator-stamp-ink block rounded-md border-4 border-double border-destructive bg-paper/95 px-4 py-2 font-display text-2xl leading-none tracking-tight text-destructive shadow-ink sm:px-6 sm:py-3 sm:text-4xl',
        className,
      )}
    >
      {copy.quiz.buddyCaughtStamp}
    </motion.span>
  )
}

export type InvigilatorOverlayProps = {
  mode: InvigilatorMode | null
  reduced: boolean
  /** How long the warning lasts; drives the draining bar in the warning banner. */
  warningMs: number
}

export function InvigilatorOverlay({ mode, reduced, warningMs }: InvigilatorOverlayProps) {
  const watchingOrCaught = mode === 'watching' || mode === 'caught'

  return (
    <AnimatePresence>
      {mode ? (
        <motion.div
          key="invigilator-overlay"
          data-slot="invigilator-overlay"
          data-mode={mode}
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: reduced ? duration.fast : duration.base,
            ease: ease.out,
          }}
          className="pointer-events-none fixed inset-0 z-overlay overflow-hidden select-none"
        >
          <div
            aria-hidden="true"
            className={
              mode === 'warning'
                ? 'invigilator-nerves absolute inset-0'
                : mode === 'caught'
                  ? 'invigilator-vignette invigilator-vignette-strong invigilator-vignette-caught absolute inset-0'
                  : 'invigilator-vignette invigilator-vignette-strong absolute inset-0'
            }
          />
          {mode === 'warning' ? (
            <motion.div
              key="invigilator-warning"
              data-slot="invigilator-warning"
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                reduced ? { duration: duration.fast, ease: ease.out } : spring.snappy
              }
              className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+4.5rem)] flex justify-center px-3"
            >
              <PatrolWarningNote warningMs={warningMs} />
            </motion.div>
          ) : null}

          {watchingOrCaught ? (
            <>
              <div className="invigilator-scan" aria-hidden="true" />
              <div className="absolute inset-x-0 top-0 flex flex-col items-center">
                <motion.div
                  key="invigilator-peek"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: '-112%' }}
                  animate={{ opacity: 1, ...(reduced ? {} : { y: '0%' }) }}
                  transition={
                    reduced
                      ? { duration: duration.fast, ease: ease.out }
                      : { duration: duration.slow, ease: ease.out }
                  }
                  className="invigilator-peek"
                >
                  <PatrolTeacherPeek caught={mode === 'caught'} />
                </motion.div>
                <motion.div
                  key="invigilator-ribbon"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: reduced ? duration.fast : duration.base,
                    delay: reduced ? 0 : duration.fast,
                    ease: ease.out,
                  }}
                >
                  <PatrolRibbon caught={mode === 'caught'} />
                </motion.div>
              </div>
            </>
          ) : null}

          {mode === 'caught' ? (
            <div className="invigilator-stamp absolute top-[38%] left-1/2 -translate-x-1/2 -translate-y-1/2">
              <PatrolStamp reduced={reduced} />
            </div>
          ) : null}
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

export default InvigilatorOverlay
