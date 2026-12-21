// src/features/quiz/QuizResultScreen.tsx, the two end screens for the exam tab:
// a passed result (green stamp, one milestone confetti burst, accomplished
// feeling) and a failed result (red stamp, kind motivational copy, no
// confetti). The sheet reads like a physical result card with a paper dog-ear
// and ruled header; the PASS/FAIL stamp presses in and the score settles.
import { useEffect, useMemo, useRef, useState } from 'react'
import { animate, motion } from 'motion/react'
import {
  ArrowRightIcon,
  RefreshCwIcon,
  Share2Icon,
  SparklesIcon,
  BookOpenCheckIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import type { Quiz } from '@shared/types'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import { celebrate } from '@/lib/celebrate'
import { spring, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'
import { buildQuizShareText, formatQuizScore, rankBandFor, QUIZ_RANK_BANDS } from './QuizReportCard'
import type { QuizQuestionResult } from './useQuizRun'

const RULED_HEADER_IMAGE =
  'repeating-linear-gradient(to bottom, transparent 0, transparent calc(1.5rem - 1px), var(--rule) calc(1.5rem - 1px), var(--rule) 1.5rem)'

function pickRandom<T>(items: readonly T[]): T | undefined {
  if (items.length === 0) return undefined
  return items[Math.floor(Math.random() * items.length)]
}

export type QuizResultScreenProps = {
  quiz: Quiz
  score: number
  total: number
  percent: number
  results: readonly QuizQuestionResult[]
  missedConcepts: readonly string[]
  passed: boolean
  candidateName: string
  onViewReport: () => void
  onAnotherRound: () => void
  onReExplain?: () => void
  className?: string
}

export function QuizResultScreen({
  quiz,
  score,
  total,
  percent,
  missedConcepts,
  passed,
  candidateName,
  onViewReport,
  onAnotherRound,
  onReExplain,
  className,
}: QuizResultScreenProps) {
  const { reduced } = useMotionPrefs()
  const paperStyle = useSettings((state) => state.paperStyle)
  const [displayPercent, setDisplayPercent] = useState(0)
  const celebratedRef = useRef(false)
  const [title] = useState(() =>
    (passed ? pickRandom(copy.quiz.passTitles) : pickRandom(copy.quiz.failTitles)) ?? '',
  )
  const [line] = useState(() =>
    (passed ? pickRandom(copy.quiz.passLines) : pickRandom(copy.quiz.failLines)) ?? '',
  )
  const remark = useMemo(
    () => pickRandom(passed ? copy.quiz.passRemarks : copy.quiz.failRemarks) ?? '',
    [passed],
  )
  const band = rankBandFor(percent)
  const scoreAria = copy.quiz.scoreAria
    .replace('{percent}', String(percent))
    .replace('{score}', formatQuizScore(score))
    .replace('{total}', String(total))

  // Score settles with a quick count-up; reduced motion snaps to the value.
  useEffect(() => {
    if (reduced) return
    const controls = animate(0, percent, {
      ...spring.snappy,
      onUpdate: (value) => {
        setDisplayPercent(Math.max(0, Math.min(percent, Math.round(value))))
      },
      onComplete: () => setDisplayPercent(percent),
    })
    return () => controls.stop()
  }, [percent, reduced])

  const shownPercent = reduced ? percent : displayPercent

  // One milestone burst for passed results only, at most once per mount.
  useEffect(() => {
    if (!passed || reduced || celebratedRef.current) return
    celebratedRef.current = true
    celebrate('milestone', { reduced, origin: { x: 0.5, y: 0.35 } })
  }, [passed, reduced])

  const handleShare = async () => {
    const shared = buildQuizShareText({
      quiz,
      score,
      total,
      percent,
      band,
      missedConcepts,
    })
    const text = `${shared}\n${line}`
    try {
      await navigator.clipboard.writeText(text)
      toast(copy.quiz.resultShareCopied)
    } catch {
      toast.error(copy.quiz.resultShareFailed)
    }
  }

  return (
    <div
      data-slot="quiz-result-screen"
      data-result={passed ? 'passed' : 'failed'}
      className={cn(
        'mx-auto flex w-full min-w-0 max-w-2xl flex-col items-center px-4 py-6 sm:px-6 sm:py-10',
        className,
      )}
    >
      <motion.article
        initial={reduced ? false : { opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={reduced ? { duration: 0.15 } : spring.gentle}
        className={cn(
          'relative w-full min-w-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper text-foreground shadow-ink',
        )}
      >
        <div
          aria-hidden="true"
          className={cn(
            'h-2.5 w-full border-b-2 border-foreground/80',
            passed ? 'bg-hl-3' : 'bg-hl-2',
          )}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 z-base size-5 sm:size-6"
        >
          <svg viewBox="0 0 32 32" className="size-full">
            <polygon points="0,0 32,0 32,32" className="fill-paper" />
            <polygon points="0,0 32,32 0,32" className="fill-secondary" />
            <path
              d="M0 0 L32 32"
              className="stroke-foreground/50"
              strokeWidth="2"
              fill="none"
            />
          </svg>
        </span>
        <div className="flex min-w-0 flex-col gap-4 px-4 py-5 sm:px-6 sm:py-6">
          <header
            className="-mx-4 -mt-5 flex min-w-0 flex-wrap items-start justify-between gap-3 border-b-2 border-dashed border-rule/80 bg-paper px-4 pt-5 pb-4 sm:-mx-6 sm:-mt-6 sm:px-6 sm:pt-6"
            style={
              paperStyle === 'plain' ? undefined : { backgroundImage: RULED_HEADER_IMAGE }
            }
          >
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-hand text-xs font-bold tracking-wide text-margin uppercase">
                {copy.quiz.resultEyebrow}
              </p>
              <h1 className="min-w-0 font-display text-2xl leading-tight wrap-break-word sm:text-3xl">
                {title}
              </h1>
              <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
                {copy.quiz.examCentre} · {quiz.title}
              </p>
            </div>

            <motion.div
              initial={
                reduced ? false : { scale: 1.35, rotate: passed ? -14 : 10, opacity: 0 }
              }
              animate={{ scale: 1, rotate: passed ? -7 : 5, opacity: 1 }}
              transition={reduced ? { duration: 0 } : { ...spring.bouncy, delay: 0.08 }}
              className="shrink-0"
            >
              <span
                data-slot="quiz-result-stamp"
                className={cn(
                  'inline-flex -rotate-2 flex-col items-center rounded-lg border-4 px-3 py-1.5 font-display text-xl leading-none shadow-ink sm:text-2xl',
                  passed
                    ? 'border-success bg-hl-3 text-hl-ink'
                    : 'border-margin bg-hl-2 text-hl-ink',
                )}
              >
                {passed ? copy.quiz.passStamp : copy.quiz.failStamp}
                <span className="mt-1 font-hand text-[0.62rem] font-bold tracking-normal">
                  {passed ? copy.quiz.passStatus : copy.quiz.failStatus}
                </span>
              </span>
            </motion.div>
          </header>

          <motion.div
            data-slot="quiz-result-score"
            initial={reduced ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={reduced ? { duration: 0 } : { ...spring.gentle, delay: 0.06 }}
            className="flex min-w-0 flex-wrap items-center justify-between gap-4 rounded-lg border-2 border-dashed border-rule/80 bg-background/60 px-4 py-3"
            role="img"
            aria-label={scoreAria}
          >
            <div className="flex min-w-0 items-end gap-2">
              <span className="font-display text-5xl leading-none text-foreground tabular-nums sm:text-6xl">
                {shownPercent}%
              </span>
              <span className="pb-1 font-hand text-sm text-muted-foreground">
                {copy.quiz.scoredOf
                  .replace('{score}', formatQuizScore(score))
                  .replace('{total}', String(total))}
              </span>
            </div>
            <div className="flex min-w-0 flex-col items-end gap-0.5">
              <span className="font-hand text-xs text-muted-foreground">
                {copy.quiz.candidate}
              </span>
              <span className="max-w-full truncate font-display text-base text-foreground">
                {candidateName || copy.quiz.candidateFallback}
              </span>
              <span className="font-hand text-xs text-muted-foreground">
                {QUIZ_RANK_BANDS[band].label}
              </span>
            </div>
          </motion.div>

          <p
            data-slot="quiz-result-line"
            className={cn(
              'min-w-0 rounded-lg border-2 px-4 py-3 font-hand text-base leading-snug wrap-break-word',
              passed
                ? 'border-success/50 bg-hl-3/60 text-foreground'
                : 'border-margin/40 bg-hl-1/60 text-foreground',
            )}
          >
            {line}
          </p>

          {missedConcepts.length > 0 ? (
            <div className="flex min-w-0 flex-col gap-1.5">
              <p className="font-hand text-xs font-bold text-muted-foreground">
                {copy.quiz.reviewHeading}
              </p>
              <ul className="flex flex-wrap gap-2">
                {missedConcepts.map((concept) => (
                  <li
                    key={concept}
                    className="max-w-full rounded-md border-2 border-foreground/70 bg-hl-2 px-2 py-0.5 font-hand text-xs font-bold text-hl-ink wrap-break-word"
                  >
                    {concept}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex min-w-0 flex-col gap-1 rounded-lg border border-rule/70 bg-background/60 px-3 py-2">
            <p className="font-hand text-xs font-bold text-muted-foreground">
              {copy.quiz.invigilatorRemark}
            </p>
            <p className="min-w-0 font-hand text-sm leading-snug wrap-break-word">
              {remark}
            </p>
          </div>

          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap">
            {onReExplain && missedConcepts.length > 0 ? (
              <Button
                type="button"
                className="min-h-11 w-full sm:flex-1"
                onClick={onReExplain}
              >
                <BookOpenCheckIcon data-icon="inline-start" aria-hidden="true" />
                {copy.quiz.galtiyanSamjha}
              </Button>
            ) : null}
            <Button
              type="button"
              variant={passed ? 'default' : 'outline'}
              className="min-h-11 w-full sm:flex-1"
              onClick={onViewReport}
            >
              {copy.quiz.reportButton}
              <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full sm:flex-1"
              onClick={onAnotherRound}
            >
              <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
              {copy.quiz.ekAurRound}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full sm:flex-1"
              onClick={() => {
                void handleShare()
              }}
            >
              <Share2Icon data-icon="inline-start" aria-hidden="true" />
              {copy.quiz.share}
            </Button>
          </div>

          {passed ? (
            <p className="flex items-center justify-center gap-1.5 font-hand text-xs text-muted-foreground">
              <SparklesIcon aria-hidden="true" className="size-3.5" />
              {copy.quiz.examCentreSub}
            </p>
          ) : null}
        </div>
      </motion.article>
    </div>
  )
}

export default QuizResultScreen
