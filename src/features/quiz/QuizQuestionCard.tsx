// src/features/quiz/QuizQuestionCard.tsx — one quiz question as a paper card
// built on the controlled Questionnaire (docs/ai-elements.md §4.10):
// Shortcuts 1–4, custom validation for retry (invalid + QuestionnaireError),
// Custom Progress via QuestionnaireProgress render. A–D paper options, prompt
// Markdown, hint, sticky Hint/Next action bar, shake on wrong and a confetti
// burst from the correct option (design-system §3; reduced motion respected).
import { useCallback, useEffect, useId, useMemo, useRef } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import confetti from 'canvas-confetti'
import { motion } from 'motion/react'
import { CheckIcon, LightbulbIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import type { QuizOption, QuizQuestion } from '@shared/types'
import { Mascot } from '@/components/brand/Mascot'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import {
  Questionnaire,
  QuestionnaireChoice,
  QuestionnaireChoices,
  QuestionnaireError,
  QuestionnaireItem,
  QuestionnaireProgress,
  QuestionnaireTitle,
} from '@/components/ui/questionnaire'
import { copy, pickLine } from '@/copy'
import { Markdown } from '@/features/chat/Markdown'
import { haptic, presets, useMotionPrefs } from '@/lib/motion'
import type { QuizQuestionRun } from './useQuizRun'

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const
const CONFETTI_Z = 80 // mirrors the z-confetti token (design-system §2)

function fireOptionConfetti(element: HTMLElement | null, reduced: boolean): void {
  if (reduced) return
  try {
    const styles = getComputedStyle(document.documentElement)
    const colors = ['--hl-1', '--hl-2', '--hl-3', '--primary']
      .map((token) => styles.getPropertyValue(token).trim())
      .filter((value) => value.length > 0)
    const rect = element?.getBoundingClientRect()
    const origin =
      rect && window.innerWidth > 0 && window.innerHeight > 0
        ? {
            x: Math.min(0.95, Math.max(0.05, (rect.left + rect.width / 2) / window.innerWidth)),
            y: Math.min(0.95, Math.max(0.05, (rect.top + rect.height / 2) / window.innerHeight)),
          }
        : { x: 0.5, y: 0.55 }
    void confetti({
      particleCount: 28,
      spread: 58,
      startVelocity: 22,
      ticks: 100,
      scalar: 0.62,
      gravity: 0.9,
      origin,
      colors: colors.length > 0 ? colors : undefined,
      disableForReducedMotion: true,
      zIndex: CONFETTI_Z,
    })
  } catch {
    // Confetti is a nicety; it must never block answering.
  }
}

type OptionChoiceProps = {
  option: QuizOption
  index: number
  question: QuizQuestion
  run: QuizQuestionRun
  reduced: boolean
  onPick: (optionId: QuizOption['id']) => void
  registerRef: (element: HTMLDivElement | null) => void
}

function OptionChoice({
  option,
  index,
  question,
  run,
  reduced,
  onPick,
  registerRef,
}: OptionChoiceProps) {
  const isPicked = run.picked === option.id
  const isCorrectRevealed = run.revealed && option.id === question.correctId
  const isWrongPick = isPicked && run.attempts > 0 && !(run.revealed && run.correct)
  const isDimmed = run.revealed && !isCorrectRevealed && !(isPicked && run.correct)
  const letter = OPTION_LETTERS[index] ?? option.id.toUpperCase()
  const optionState = isCorrectRevealed
    ? 'correct'
    : isWrongPick
      ? 'wrong'
      : isDimmed
        ? 'dimmed'
        : isPicked
          ? 'picked'
          : 'idle'

  return (
    <motion.div
      ref={registerRef}
      data-slot="quiz-option"
      data-option-id={option.id}
      data-option-state={optionState}
      variants={presets.shake}
      initial="initial"
      animate={isWrongPick && !reduced ? 'animate' : 'initial'}
      className="min-w-0"
    >
      <QuestionnaireChoice
        value={option.id}
        checked={isPicked}
        disabled={run.revealed}
        onChange={() => onPick(option.id)}
        className={cn(
          'min-h-14 w-full items-center gap-2.5 rounded-md border-2 border-foreground/80 bg-background px-3 py-3 text-start text-base text-foreground shadow-ink transition-colors outline-none select-none',
          'hover:bg-muted/40',
          isWrongPick && 'border-margin bg-hl-2 text-hl-ink hover:bg-hl-2',
          isCorrectRevealed && 'border-success bg-hl-3 text-hl-ink hover:bg-hl-3',
          isDimmed && 'opacity-60',
          '[&_[data-slot=questionnaire-choice-indicator]]:hidden',
          '[&_[data-slot=questionnaire-choice-shortcut]]:size-6 [&_[data-slot=questionnaire-choice-shortcut]]:rounded-md [&_[data-slot=questionnaire-choice-shortcut]]:border-foreground/50 [&_[data-slot=questionnaire-choice-shortcut]]:bg-background [&_[data-slot=questionnaire-choice-shortcut]]:text-foreground',
          'max-sm:[&_[data-slot=questionnaire-choice-shortcut]]:hidden',
        )}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <span
            aria-hidden="true"
            className={cn(
              'flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-foreground/80 bg-paper font-display text-xs text-foreground',
              isCorrectRevealed && 'border-success',
              isWrongPick && 'border-margin',
            )}
          >
            {letter}
          </span>
          <span className="min-w-0 flex-1 text-sm leading-snug wrap-break-word sm:text-base">
            {option.text}
          </span>
          {isCorrectRevealed ? (
            <CheckIcon aria-hidden="true" className="size-5 shrink-0 text-success" />
          ) : null}
          {isWrongPick ? (
            <XIcon aria-hidden="true" className="size-5 shrink-0 text-margin" />
          ) : null}
          {isCorrectRevealed ? (
            <span className="sr-only"> — {copy.quiz.optionCorrect}</span>
          ) : null}
          {isWrongPick ? (
            <span className="sr-only"> — {copy.quiz.optionWrong}</span>
          ) : null}
        </span>
      </QuestionnaireChoice>
    </motion.div>
  )
}

export type QuizQuestionCardProps = {
  question: QuizQuestion
  /** Zero-based question index. */
  index: number
  total: number
  run: QuizQuestionRun
  onPick: (optionId: QuizOption['id']) => void
  onHint: () => void
  onNext: () => void
  /** Focus the first option on mount for keyboard-first desktop (QuizSheet). */
  autoFocus?: boolean
  className?: string
}

export function QuizQuestionCard({
  question,
  index,
  total,
  run,
  onPick,
  onHint,
  onNext,
  autoFocus = false,
  className,
}: QuizQuestionCardProps) {
  const { reduced } = useMotionPrefs()
  const titleId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const nextButtonRef = useRef<HTMLButtonElement>(null)
  const optionRefs = useRef<Partial<Record<QuizOption['id'], HTMLDivElement | null>>>({})
  const isLast = index + 1 >= total

  const items = useMemo(
    () => [
      {
        name: question.id,
        required: true,
        choices: question.options.map((option) => ({
          value: option.id,
          disabled: run.revealed,
        })),
      },
    ],
    [question, run.revealed],
  )

  useEffect(() => {
    if (!autoFocus) return
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    if (!window.matchMedia('(pointer: fine)').matches) return
    const input = rootRef.current?.querySelector<HTMLInputElement>('input[type="radio"]')
    input?.focus({ preventScroll: true })
  }, [autoFocus, question.id])

  // After reveal the chosen radio is disabled (focus would drop to body): move
  // focus to Next so Enter advances without reaching for the mouse.
  useEffect(() => {
    if (!autoFocus || !run.revealed) return
    nextButtonRef.current?.focus({ preventScroll: true })
  }, [autoFocus, question.id, run.revealed])

  const handlePick = useCallback(
    (optionId: QuizOption['id']) => {
      if (run.revealed) return
      const isCorrect = optionId === question.correctId
      if (isCorrect) {
        haptic('success')
        fireOptionConfetti(optionRefs.current[optionId] ?? null, reduced)
      } else {
        haptic('error')
      }
      onPick(optionId)
    },
    [onPick, question.correctId, reduced, run.revealed],
  )

  const handleHint = useCallback(() => {
    if (run.revealed || run.attempts > 0 || run.hinted) return
    haptic('tap')
    onHint()
  }, [onHint, run.attempts, run.hinted, run.revealed])

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
    if (event.key === 'Enter' && run.revealed) {
      const target = event.target as HTMLElement | null
      if (target && target.closest('button')) return
      event.preventDefault()
      onNext()
      return
    }
    if (event.key.toLowerCase() !== 'h') return
    if (run.revealed || run.attempts > 0 || run.hinted) return
    event.preventDefault()
    handleHint()
  }

  const wrongRetry = run.attempts > 0 && !run.revealed
  const wrongTwice = run.revealed && !run.correct
  const isRight = run.revealed && run.correct
  const pickedOption = run.picked
    ? question.options.find((option) => option.id === run.picked)
    : undefined
  const lastWrongId = run.wrongPicks[run.wrongPicks.length - 1]
  const lastWrongOption = lastWrongId
    ? question.options.find((option) => option.id === lastWrongId)
    : undefined
  const whyWrong = wrongRetry
    ? pickedOption?.whyWrong
    : wrongTwice
      ? lastWrongOption?.whyWrong
      : undefined
  const showNudge = !run.revealed && (run.hinted || wrongRetry)
  const progressPercent = total > 0 ? Math.round(((index + 1) / total) * 100) : 0
  const progressLabel = copy.quiz.progressValue
    .replace('{current}', String(index + 1))
    .replace('{total}', String(total))
  const progressAria = copy.quiz.progressAria
    .replace('{current}', String(index + 1))
    .replace('{total}', String(total))

  return (
    <div
      ref={rootRef}
      data-slot="quiz-question-card"
      data-question-id={question.id}
      onKeyDown={handleKeyDown}
      className={cn('flex min-h-full min-w-0 flex-col', className)}
    >
      <Questionnaire
        item={question.id}
        items={items}
        shortcuts="numbers"
        onSubmit={(event) => {
          event.preventDefault()
          if (run.revealed) onNext()
        }}
        className="min-h-full min-w-0 flex-1 gap-0"
      >
        <Card className="flex min-h-full flex-1 flex-col gap-0 overflow-visible rounded-lg border-2 border-foreground/80 bg-paper py-0 text-foreground shadow-ink">
          <QuestionnaireItem
            name={question.id}
            required
            invalid={wrongRetry}
            aria-labelledby={titleId}
            className="min-w-0 flex-1 gap-0"
          >
            <CardHeader className="gap-3 border-b-2 border-dashed border-rule/80 px-4 pt-4 pb-3">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <QuestionnaireProgress
                  aria-label={progressAria}
                  className="min-w-0 flex-1"
                  render={(props) => {
                    const progressProps = props as React.ComponentProps<'div'>
                    return (
                      <div
                        {...progressProps}
                        className={cn(
                          'flex min-w-0 flex-1 items-center gap-2.5 font-normal',
                          progressProps.className,
                        )}
                      >
                        <span className="shrink-0 font-hand text-xs font-bold whitespace-nowrap text-muted-foreground">
                          {progressLabel}
                        </span>
                        <Progress
                          value={progressPercent}
                          aria-hidden="true"
                          className="min-w-0 flex-1"
                        />
                      </div>
                    )
                  }}
                />
                <span className="min-w-0 max-w-[45%] truncate rounded-full border border-rule/70 bg-background/60 px-2 py-0.5 font-hand text-xs text-muted-foreground">
                  {question.concept}
                </span>
              </div>
              <QuestionnaireTitle
                id={titleId}
                render={<div />}
                className="min-w-0 font-sans text-base leading-snug font-semibold text-foreground sm:text-lg"
              >
                <Markdown
                  text={question.prompt}
                  accent={0}
                  className="[&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
                />
              </QuestionnaireTitle>
            </CardHeader>

            <CardContent className="flex min-w-0 flex-1 flex-col gap-3 px-4 py-4">
              <QuestionnaireChoices className="gap-2.5">
                {question.options.map((option, optionIndex) => (
                  <OptionChoice
                    key={option.id}
                    option={option}
                    index={optionIndex}
                    question={question}
                    run={run}
                    reduced={reduced}
                    onPick={handlePick}
                    registerRef={(element) => {
                      optionRefs.current[option.id] = element
                    }}
                  />
                ))}
              </QuestionnaireChoices>

              <div aria-live="polite" aria-atomic="true" className="flex min-w-0 flex-col gap-2">
                {wrongRetry ? (
                  <div className="flex min-w-0 items-start gap-2">
                    <Mascot mood="shocked" size="sm" decorative />
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <QuestionnaireError className="mt-0 font-hand text-sm font-bold text-foreground">
                        {pickLine(copy.quiz.wrongFirstTry, `${question.id}:wrong:${run.attempts}`)}
                      </QuestionnaireError>
                      {whyWrong ? (
                        <p className="min-w-0 rounded-md border border-margin/60 bg-hl-2/40 px-3 py-2 text-sm leading-snug wrap-break-word">
                          {whyWrong}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {isRight ? (
                  <div className="flex min-w-0 items-start gap-2">
                    <Mascot mood="smug" size="sm" decorative />
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <p className="font-hand text-sm font-bold text-foreground">
                        {pickLine(copy.quiz.correct, `${question.id}:correct`)}
                      </p>
                      {run.hinted ? (
                        <p className="font-hand text-xs text-muted-foreground">
                          {copy.quiz.hintTaken}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {wrongTwice ? (
                  <div className="flex min-w-0 items-start gap-2">
                    <Mascot mood="shocked" size="sm" decorative />
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <p className="font-hand text-sm font-bold text-foreground">
                        {copy.quiz.wrongTwice}
                      </p>
                      {whyWrong ? (
                        <p className="min-w-0 rounded-md border border-margin/60 bg-hl-2/40 px-3 py-2 text-sm leading-snug wrap-break-word">
                          {whyWrong}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {run.hinted && !isRight && !wrongTwice ? (
                  <p className="font-hand text-xs text-muted-foreground">
                    {copy.quiz.hintTaken}
                  </p>
                ) : null}

                {showNudge ? (
                  <p className="min-w-0 rounded-md border-2 border-dashed border-foreground/50 bg-hl-1/40 px-3 py-2 font-hand text-sm leading-snug text-foreground wrap-break-word">
                    <span className="font-bold">{copy.quiz.nudgeLabel}: </span>
                    {question.nudge}
                  </p>
                ) : null}

                {run.revealed ? (
                  <div className="min-w-0 rounded-md border border-rule/70 bg-background/60 px-3 py-2">
                    <p className="mb-1 font-hand text-xs font-bold text-muted-foreground">
                      {copy.quiz.explanationLabel}
                    </p>
                    <Markdown text={question.explanation} accent={0} className="text-sm" />
                  </div>
                ) : null}
              </div>

              <p className="hidden font-hand text-xs text-muted-foreground sm:block">
                {copy.quiz.keysHint}
              </p>
            </CardContent>
          </QuestionnaireItem>

          <CardFooter className="sticky bottom-0 z-header mt-auto flex shrink-0 flex-col gap-2 border-t-2 border-rule/80 bg-paper/95 px-4 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center">
              {!run.revealed && run.attempts === 0 && !run.hinted ? (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 gap-1.5"
                  onClick={handleHint}
                >
                  <LightbulbIcon aria-hidden="true" />
                  {copy.quiz.hintButton}
                </Button>
              ) : !run.revealed && run.hinted ? (
                <span className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
                  {copy.quiz.hintTaken}
                </span>
              ) : null}
            </div>
            <Button
              ref={nextButtonRef}
              type="button"
              className="min-h-11 w-full sm:w-auto"
              disabled={!run.revealed}
              onClick={onNext}
            >
              {isLast ? copy.quiz.nextLastButton : copy.quiz.nextButton}
            </Button>
          </CardFooter>
        </Card>
      </Questionnaire>
    </div>
  )
}

export default QuizQuestionCard
