// src/features/quiz/QuizReportCard.tsx, the rough-copy report card
// (design-system §3/§7): red-pen circled score, pixel-character rank stamp,
// missed concepts, per-question review and the *Galtiyan samjha* / *Ek aur
// round* / *Share* actions.
import { motion } from 'motion/react'
import { Share2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import type { Quiz } from '@shared/types'
import { PixelBuddy } from '@/components/brand/PixelBuddy'
import { Button } from '@/components/ui/button'
import { copy, pickLine } from '@/copy'
import { Markdown } from '@/features/chat/Markdown'
import { duration, ease, presets, useMotionPrefs } from '@/lib/motion'
import type { BuddyMood, PixelCharacterId } from '@/lib/pixel-buddies/types'
import type { QuizQuestionRun, QuizQuestionResult } from './useQuizRun'

export type QuizRankBand = 'backbencher' | 'average' | 'topper' | 'sharma'

export const QUIZ_RANK_BANDS: Record<
  QuizRankBand,
  { label: string; character: PixelCharacterId; mood: BuddyMood }
> = {
  backbencher: {
    label: copy.quiz.reportRanks.backbencher,
    character: 'cloud',
    mood: 'sleeping',
  },
  average: {
    label: copy.quiz.reportRanks.average,
    character: 'chai',
    mood: 'idle',
  },
  topper: {
    label: copy.quiz.reportRanks.topper,
    character: 'tara',
    mood: 'celebrating',
  },
  sharma: {
    label: copy.quiz.reportRanks.sharma,
    character: 'sharma-ji-ka-beta',
    mood: 'celebrating',
  },
}

/** <40% Backbencher Certified · <70% Average Enjoyer · <90% Topper Material · else Sharma Ji Ka Beta Level. */
export function rankBandFor(percent: number): QuizRankBand {
  if (percent < 40) return 'backbencher'
  if (percent < 70) return 'average'
  if (percent < 90) return 'topper'
  return 'sharma'
}

export function formatQuizScore(score: number): string {
  if (!Number.isFinite(score)) return '0'
  const rounded = Math.round(score * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

export function rankLineFor(quizId: string, band: QuizRankBand): string {
  return pickLine(copy.quiz.rankBandLines[band], `${quizId}:rank`)
}

export function buildQuizShareText(input: {
  quiz: Quiz
  score: number
  total: number
  percent: number
  band: QuizRankBand
  missedConcepts: readonly string[]
}): string {
  const lines = [
    copy.quiz.shareHeader.replace('{title}', input.quiz.title),
    copy.quiz.shareScoreLine
      .replace('{score}', formatQuizScore(input.score))
      .replace('{total}', String(input.total))
      .replace('{percent}', String(input.percent))
      .replace('{rank}', QUIZ_RANK_BANDS[input.band].label),
    input.missedConcepts.length > 0
      ? copy.quiz.shareMissedLine.replace('{concepts}', input.missedConcepts.join(', '))
      : copy.quiz.sharePerfectLine,
  ]
  return lines.join('\n')
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fall through to the execCommand fallback (e.g. denied clipboard permission).
  }
  if (typeof document === 'undefined') return false
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.top = '-1000px'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

function reviewStatus(run: QuizQuestionRun): { label: string; className: string } {
  if (run.awarded >= 1) {
    return {
      label: copy.quiz.reviewCorrect,
      className: 'border-foreground/70 bg-hl-3 text-hl-ink',
    }
  }
  if (run.awarded > 0) {
    return {
      label: copy.quiz.reviewPartial,
      className: 'border-foreground/70 bg-hl-1 text-hl-ink',
    }
  }
  return {
    label: copy.quiz.reviewMissed,
    className: 'border-foreground/70 bg-hl-2 text-hl-ink',
  }
}

export type QuizReportCardProps = {
  quiz: Quiz
  score: number
  total: number
  percent: number
  results: readonly QuizQuestionResult[]
  missedConcepts: readonly string[]
  /** Posts the missed-concepts message into the thread; hidden when absent/none missed. */
  onReExplain?: () => void
  onAnotherRound: () => void
  className?: string
}

export function QuizReportCard({
  quiz,
  score,
  total,
  percent,
  results,
  missedConcepts,
  onReExplain,
  onAnotherRound,
  className,
}: QuizReportCardProps) {
  const { reduced } = useMotionPrefs()
  const band = rankBandFor(percent)
  const bandInfo = QUIZ_RANK_BANDS[band]
  const rankLine = rankLineFor(quiz.id, band)
  const scoreText = copy.quiz.scoreLine
    .replace('{score}', formatQuizScore(score))
    .replace('{total}', String(total))
  const scoreAria = copy.quiz.scoreAria
    .replace('{percent}', String(percent))
    .replace('{score}', formatQuizScore(score))
    .replace('{total}', String(total))

  const handleShare = async () => {
    const text = buildQuizShareText({
      quiz,
      score,
      total,
      percent,
      band,
      missedConcepts,
    })
    const ok = await copyText(text)
    if (ok) toast(copy.quiz.shareCopied)
    else toast.error(copy.quiz.shareFailed)
  }

  return (
    <article
      data-slot="quiz-report-card"
      data-band={band}
      className={cn(
        'relative min-w-0 overflow-hidden rounded-lg border-2 border-foreground/80 bg-paper text-foreground shadow-ink',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-5 w-0.5 bg-margin sm:left-6"
      />
      <div className="relative flex min-w-0 flex-col gap-4 py-4 pr-4 pl-9 sm:pl-11">
        <header className="flex min-w-0 flex-col gap-0.5">
          <p className="font-hand text-xs font-bold tracking-wide text-margin uppercase">
            {copy.quiz.reportTitle}
          </p>
          <h3 className="min-w-0 font-display text-lg leading-tight wrap-break-word [overflow-wrap:anywhere]">
            {quiz.title}
          </h3>
          <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
            {quiz.topic} · {copy.quiz.difficulties[quiz.difficulty]}
          </p>
        </header>

        <div className="flex min-w-0 flex-wrap items-center justify-between gap-4">
          <div
            className="relative inline-flex size-36 shrink-0 items-center justify-center"
            role="img"
            aria-label={scoreAria}
          >
            <svg
              viewBox="0 0 160 120"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 size-full overflow-visible text-margin"
            >
              <motion.path
                d="M78 12 C122 8 150 30 148 60 C146 92 112 110 72 108 C34 106 8 84 10 54 C12 26 42 10 82 14 C106 17 128 26 142 42"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={reduced ? false : { pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.95 }}
                transition={{ duration: duration.slow, ease: ease.out }}
              />
              <motion.path
                d="M96 102 C64 110 28 104 16 84 C6 66 20 46 44 36"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                initial={reduced ? false : { pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.7 }}
                transition={{ duration: duration.base, ease: ease.out, delay: duration.instant }}
              />
            </svg>
            <div className="relative flex shrink-0 flex-col items-center">
              <span className="font-display text-4xl leading-none text-foreground">
                {percent}%
              </span>
              <span className="mt-0.5 font-hand text-xs text-muted-foreground">
                {scoreText}
              </span>
            </div>
          </div>

          <div className="flex min-w-0 flex-1 flex-col items-start gap-2 sm:items-end">
            <motion.div
              variants={presets.stampPress}
              initial={reduced ? false : 'initial'}
              animate="animate"
              className="flex min-w-0 flex-wrap items-center gap-2"
            >
              <span
                data-slot="quiz-band-stamp"
                className="inline-flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-double border-margin bg-paper shadow-ink sm:size-28"
              >
                <PixelBuddy
                  body={bandInfo.character}
                  mood={bandInfo.mood}
                  fluid
                  track
                  decorative
                />
              </span>
              <span className="inline-block -rotate-3 rounded-full border-2 border-foreground/80 bg-hl-3 px-3 py-1 text-center font-hand text-sm font-bold text-hl-ink shadow-ink">
                {bandInfo.label}
              </span>
            </motion.div>
            <p className="min-w-0 font-hand text-sm leading-snug wrap-break-word sm:text-right">
              {rankLine}
            </p>
          </div>
        </div>

        <section className="flex min-w-0 flex-col gap-2">
          <h4 className="font-hand text-sm font-bold text-foreground">
            {copy.quiz.missedHeading}
          </h4>
          {missedConcepts.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {missedConcepts.map((concept) => (
                <li
                  key={concept}
                  className="max-w-full rounded-md border-2 border-foreground/70 bg-hl-2 px-2 py-0.5 font-hand text-xs font-bold wrap-break-word text-hl-ink"
                >
                  {concept}
                </li>
              ))}
            </ul>
          ) : (
            <p className="font-hand text-sm text-muted-foreground">{copy.quiz.noMissed}</p>
          )}
        </section>

        <section className="flex min-w-0 flex-col gap-2">
          <h4 className="font-hand text-sm font-bold text-foreground">
            {copy.quiz.reviewHeading}
          </h4>
          <ul className="flex min-w-0 flex-col gap-2">
            {results.map(({ question, run, missed }) => {
              const status = reviewStatus(run)
              const correctOption = question.options.find(
                (option) => option.id === question.correctId,
              )
              return (
                <li
                  key={question.id}
                  data-slot="quiz-review-item"
                  className="flex min-w-0 flex-col gap-1 rounded-md border border-rule/70 bg-background/60 px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={cn(
                        'shrink-0 rounded-md border-2 px-1.5 py-0.5 font-hand text-xs font-bold',
                        status.className,
                      )}
                    >
                      {status.label}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-hand text-sm font-bold">
                      {question.concept}
                    </span>
                    <span className="shrink-0 font-mono text-xs text-muted-foreground">
                      {formatQuizScore(run.awarded)} / 1
                    </span>
                  </div>
                  <Markdown
                    text={question.prompt}
                    accent={0}
                    className="text-xs text-muted-foreground [--typeset-size:0.75rem] [--typeset-leading:1.45] [&_p]:my-0"
                  />
                  {missed && correctOption ? (
                    <p className="min-w-0 text-xs leading-snug wrap-break-word">
                      <span className="font-bold">{copy.quiz.correctAnswerLabel}: </span>
                      {correctOption.text}
                    </p>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </section>

        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap">
          {onReExplain && missedConcepts.length > 0 ? (
            <Button
              type="button"
              className="min-h-11 w-full sm:flex-1"
              onClick={onReExplain}
            >
              {copy.quiz.galtiyanSamjha}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full sm:flex-1"
            onClick={onAnotherRound}
          >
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
      </div>
    </article>
  )
}

export default QuizReportCard
