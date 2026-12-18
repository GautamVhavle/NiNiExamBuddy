// src/features/quiz/InvigilatorOverlay.tsx, the exam hall's teacher patrol.
// Purely presentational: warning shows a nervous edge glow plus a top alert
// banner, watching drops a peeking invigilator with scanning pupils and a soft
// sweep, and caught stamps the desk. The whole layer is pointer-events-none,
// so the teacher never blocks answering.
import { AnimatePresence, motion } from 'motion/react'
import { EyeOffIcon } from 'lucide-react'
import { ease, spring } from '@/lib/motion'
import { copy } from '@/copy'

export type InvigilatorMode = 'warning' | 'watching' | 'caught'

type TeacherPeekProps = {
  caught: boolean
}

function TeacherPeek({ caught }: TeacherPeekProps) {
  return (
    <svg viewBox="0 0 210 128" role="presentation" aria-hidden="true" className="block h-auto w-full">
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
          transition={{ duration: reduced ? 0.12 : 0.2, ease: ease.out }}
          className="pointer-events-none fixed inset-0 z-overlay overflow-hidden select-none"
        >
          <div
            aria-hidden="true"
            className={
              mode === 'warning'
                ? 'absolute inset-0'
                : mode === 'caught'
                  ? 'invigilator-vignette invigilator-vignette-strong invigilator-vignette-caught absolute inset-0'
                  : 'invigilator-vignette invigilator-vignette-strong absolute inset-0'
            }
          />
          {mode === 'warning' ? (
            <>
              <div className="invigilator-nerves absolute inset-0" />
              <motion.div
                key="invigilator-warning"
                data-slot="invigilator-warning"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={reduced ? { duration: 0.12 } : spring.snappy}
                className="absolute inset-x-0 top-0 flex justify-center px-3 pt-[max(env(safe-area-inset-top),0.6rem)]"
              >
                <div className="flex w-full max-w-sm min-w-0 items-start gap-2.5 rounded-xl border-2 border-margin bg-paper px-3 py-2.5 text-left text-foreground shadow-ink">
                  <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-foreground/80 bg-margin text-destructive-foreground"
                  >
                    <EyeOffIcon className="size-4" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="font-display text-sm leading-tight sm:text-base">
                      {copy.quiz.buddyWarningTitle}
                    </p>
                    <p className="font-hand text-xs leading-snug text-muted-foreground sm:text-sm">
                      {copy.quiz.buddyWarningBody}
                    </p>
                    <div
                      aria-hidden="true"
                      className="buddy-warning-drain h-1.5 overflow-hidden rounded-full border border-foreground/30 bg-muted"
                    >
                      <span
                        className="block h-full bg-margin"
                        style={{ animationDuration: `${warningMs}ms` }}
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            </>
          ) : null}

          {watchingOrCaught ? (
            <>
              <div className="invigilator-scan" />
              <div className="absolute inset-x-0 top-0 flex flex-col items-center">
                <motion.div
                  key="invigilator-peek"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: '-112%' }}
                  animate={{ opacity: 1, ...(reduced ? {} : { y: '0%' }) }}
                  transition={
                    reduced
                      ? { duration: 0.12 }
                      : { duration: 0.3, ease: ease.out }
                  }
                  className="invigilator-peek"
                >
                  <TeacherPeek caught={mode === 'caught'} />
                </motion.div>
                <motion.p
                  key="invigilator-ribbon"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: reduced ? 0.12 : 0.22,
                    delay: reduced ? 0 : 0.14,
                    ease: ease.out,
                  }}
                  className={
                    mode === 'caught'
                      ? 'max-w-[calc(100vw-1rem)] rounded-sm border-2 border-margin bg-hl-2 px-3 py-1 text-center font-hand text-xs font-bold text-hl-ink shadow-ink sm:text-sm'
                      : 'max-w-[calc(100vw-1rem)] rounded-sm border-2 border-foreground/80 bg-paper px-3 py-1 text-center font-hand text-xs font-bold text-foreground shadow-ink sm:text-sm'
                  }
                >
                  {mode === 'caught'
                    ? copy.quiz.buddyWatchingCaughtRibbon
                    : copy.quiz.buddyWatchingTitle}
                </motion.p>
              </div>
            </>
          ) : null}

          {mode === 'caught' ? (
            <div className="invigilator-stamp absolute top-[38%] left-1/2 -translate-x-1/2 -translate-y-1/2">
              <motion.span
                key="invigilator-stamp-ink"
                initial={
                  reduced ? { opacity: 0 } : { opacity: 0, scale: 1.18, rotate: -11 }
                }
                animate={{ opacity: 1, scale: 1, rotate: -7 }}
                transition={
                  reduced
                    ? { duration: 0.12 }
                    : { type: 'spring', stiffness: 420, damping: 18 }
                }
                className="invigilator-stamp-ink block rounded-md border-4 border-double border-margin bg-paper/95 px-4 py-2 font-display text-2xl leading-none tracking-tight text-margin shadow-ink sm:px-6 sm:py-3 sm:text-4xl"
              >
                {copy.quiz.buddyCaughtStamp}
              </motion.span>
            </div>
          ) : null}
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

export default InvigilatorOverlay
