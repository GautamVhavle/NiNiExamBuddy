// src/features/quiz/QuizQuestionCard.tsx, one quiz question as a paper card
// built on the controlled Questionnaire (docs/ai-elements.md §4.10):
// Shortcuts 1-4, custom validation for retry (invalid + QuestionnaireError),
// Custom Progress via QuestionnaireProgress render. A-D paper options, prompt
// Markdown, hint, sticky Hint/Next action bar, shake on wrong, a teacher
// remark note for whyWrong, one celebrate('win') burst from the correct option
// and the rotating praise line in the explanation area (design-system §3;
// reduced motion respected, never confetti on wrong).
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { Variants } from 'motion/react'
import {
  CheckIcon,
  LightbulbIcon,
  LightbulbOffIcon,
  PenLineIcon,
  RotateCcwIcon,
  TicketIcon,
  XIcon,
} from 'lucide-react'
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
import { celebrate } from '@/lib/celebrate'
import { duration, ease, haptic, presets, spring, useMotionPrefs } from '@/lib/motion'
import { ChitsDialog, optionLetter } from './ChitsDialog'
import type { ChitKind, ChitUsage } from './ChitsDialog'
import type { QuizQuestionRun } from './useQuizRun'

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const
/** Question transitions: short slide along the answer direction (Task 5.3). */
const QUESTION_ENTER_PX = 24
const QUESTION_EXIT_PX = 16
const DEFAULT_BURST_ORIGIN = { x: 0.5, y: 0.55 }

/** Viewport-fraction origin for the single win burst, centred on the option. */
function optionBurstOrigin(element: HTMLElement | null): { x: number; y: number } {
  const rect = element?.getBoundingClientRect()
  if (
    !rect ||
    typeof window === 'undefined' ||
    window.innerWidth <= 0 ||
    window.innerHeight <= 0
  ) {
    return DEFAULT_BURST_ORIGIN
  }
  return {
    x: Math.min(0.95, Math.max(0.05, (rect.left + rect.width / 2) / window.innerWidth)),
    y: Math.min(0.95, Math.max(0.05, (rect.top + rect.height / 2) / window.innerHeight)),
  }
}

/** whyWrong explanation card as a paper teacher remark note (red margin rule). */
function TeacherRemark({ text }: { text: string }) {
  return (
    <div
      data-slot="quiz-why-wrong"
      data-kind="teacher-remark"
      className="min-w-0 rounded-sm border-2 border-margin/50 border-l-4 border-l-margin bg-paper px-3 py-2 shadow-soft"
    >
      <p className="mb-1 flex min-w-0 items-center gap-1.5 font-hand text-[0.68rem] leading-none font-bold tracking-wide text-margin">
        <PenLineIcon aria-hidden="true" className="size-3.5 shrink-0" />
        {copy.quiz.remarkLabel}
      </p>
      <Markdown
        text={text}
        accent={0}
        className="text-sm [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
      />
    </div>
  )
}

type OptionChoiceProps = {
  option: QuizOption
  index: number
  question: QuizQuestion
  run: QuizQuestionRun
  reduced: boolean
  eliminated: boolean
  onPick: (optionId: QuizOption['id']) => void
  registerRef: (element: HTMLDivElement | null) => void
}

function OptionChoice({
  option,
  index,
  question,
  run,
  reduced,
  eliminated,
  onPick,
  registerRef,
}: OptionChoiceProps) {
  const isPicked = run.picked === option.id
  const isCorrectRevealed = run.revealed && option.id === question.correctId
  const isWrongPick = isPicked && run.attempts > 0 && !(run.revealed && run.correct)
  const isDimmed = (run.revealed && !isCorrectRevealed && !(isPicked && run.correct)) || eliminated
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

  const hasSelectedHighlight = isPicked && !isCorrectRevealed && !isWrongPick

  return (
    <motion.div
      ref={registerRef}
      data-slot="quiz-option"
      data-option-id={option.id}
      data-option-state={optionState}
      data-selected={isPicked ? 'true' : undefined}
      data-eliminated={eliminated ? 'true' : undefined}
      variants={presets.shake}
      initial="initial"
      animate={isWrongPick && !reduced ? 'animate' : 'initial'}
      className="min-w-0 touch-manipulation"
    >
      <QuestionnaireChoice
        value={option.id}
        checked={isPicked}
        disabled={run.revealed || eliminated}
        data-motion-still="true"
        onChange={() => {
          if (!eliminated && !run.revealed) onPick(option.id)
        }}
        className={cn(
          'min-h-14 w-full touch-manipulation items-center gap-2.5 rounded-md border-2 border-foreground/80 bg-background px-3 py-3 text-start text-base text-foreground shadow-ink transition-[background-color,border-color,color,box-shadow,translate] duration-150 ease-out outline-none select-none hover:bg-background data-invalid:border-foreground/80',
          'pointer-fine:hover:translate-x-[2px] pointer-fine:hover:translate-y-[2px] pointer-fine:hover:bg-muted/40 pointer-fine:hover:shadow-none',
          'active:translate-x-[3px] active:translate-y-[3px] active:shadow-none',
          'has-[>input:active]:translate-x-[3px] has-[>input:active]:translate-y-[3px] has-[>input:active]:shadow-none',
          'pointer-fine:hover:has-[>input:active]:translate-x-[3px] pointer-fine:hover:has-[>input:active]:translate-y-[3px]',
          hasSelectedHighlight &&
            'border-primary bg-hl-1 text-hl-ink hover:bg-hl-1 data-checked:border-primary data-checked:bg-hl-1 data-invalid:border-primary',
          isWrongPick &&
            'border-margin bg-hl-2 text-hl-ink hover:bg-hl-2 data-checked:border-margin data-checked:bg-hl-2 data-invalid:border-margin pointer-fine:hover:bg-hl-2',
          isCorrectRevealed &&
            'border-success bg-hl-3 text-hl-ink hover:bg-hl-3 data-checked:border-success data-checked:bg-hl-3 data-invalid:border-success pointer-fine:hover:bg-hl-3',
          isDimmed && 'opacity-55',
          eliminated && 'border-dashed line-through',
          '[&_[data-slot=questionnaire-choice-indicator]]:hidden',
          '[&_[data-slot=questionnaire-choice-shortcut]]:hidden [&_[data-slot=questionnaire-choice-shortcut]]:size-6 [&_[data-slot=questionnaire-choice-shortcut]]:rounded-md [&_[data-slot=questionnaire-choice-shortcut]]:border-foreground/50 [&_[data-slot=questionnaire-choice-shortcut]]:bg-background [&_[data-slot=questionnaire-choice-shortcut]]:text-foreground',
          'pointer-fine:[&_[data-slot=questionnaire-choice-shortcut]]:inline-flex',
          'has-[>input:focus-visible]:border-ring has-[>input:focus-visible]:ring-3 has-[>input:focus-visible]:ring-ring/50',
        )}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <span
            aria-hidden="true"
            data-slot="quiz-option-letter"
            className={cn(
              'flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-foreground/80 bg-paper font-display text-xs text-foreground',
              hasSelectedHighlight && 'border-primary bg-hl-1 text-hl-ink',
              isCorrectRevealed && 'border-success bg-hl-3 text-hl-ink',
              isWrongPick && 'border-margin bg-hl-2 text-hl-ink',
            )}
          >
            {letter}
          </span>
          <span className="min-w-0 flex-1 text-sm leading-snug wrap-break-word sm:text-base">
            {option.text}
          </span>
          {isCorrectRevealed ? (
            <motion.span
              aria-hidden="true"
              data-slot="quiz-option-check"
              className="flex shrink-0"
              initial={reduced ? { opacity: 0 } : { scale: 0.4, opacity: 0, rotate: -20 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={reduced ? { duration: duration.instant } : spring.snappy}
            >
              <CheckIcon className="size-5 text-success" />
            </motion.span>
          ) : null}
          {isWrongPick ? (
            <motion.span
              aria-hidden="true"
              data-slot="quiz-option-wrong"
              className="flex shrink-0"
              initial={reduced ? { opacity: 0 } : { scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={
                reduced ? { duration: duration.instant } : { duration: duration.fast, ease: ease.out }
              }
            >
              <XIcon className="size-5 text-margin" />
            </motion.span>
          ) : null}
          {isCorrectRevealed ? (
            <span className="sr-only">, {copy.quiz.optionCorrect}</span>
          ) : null}
          {isWrongPick ? (
            <span className="sr-only">, {copy.quiz.optionWrong}</span>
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
  /** Show the paper chits tray (exam centre). */
  chitsEnabled?: boolean
  /** Sticky action bar in the overlay sheet; the exam paper flows above the dock. */
  stickyFooter?: boolean
  /** Keep the parent's teacher patrol paused while the chits dialog is open. */
  onChitsDialogOpenChange?: (open: boolean) => void
  className?: string
}

function QuizQuestionCardBody({
  question,
  index,
  total,
  run,
  onPick,
  onHint,
  onNext,
  autoFocus = false,
  chitsEnabled = false,
  stickyFooter = true,
  onChitsDialogOpenChange,
}: QuizQuestionCardProps) {
  const { reduced } = useMotionPrefs()
  const titleId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLDivElement>(null)
  const nextButtonRef = useRef<HTMLButtonElement>(null)
  const optionRefs = useRef<Partial<Record<QuizOption['id'], HTMLDivElement | null>>>({})
  /** One win burst + success haptic per question, even on a double tap. */
  const burstQuestionRef = useRef<string | null>(null)
  const hintFiredRef = useRef(false)
  const pickedChitsRef = useRef<Set<ChitKind>>(new Set())
  const [chitsOpen, setChitsOpen] = useState(false)
  const [usedChits, setUsedChits] = useState<ChitUsage>({ idea: false, fifty: false, answer: false })
  const [eliminated, setEliminated] = useState<QuizOption['id'][]>([])
  const isLast = index + 1 >= total

  const items = useMemo(
    () => [
      {
        name: question.id,
        required: true,
        choices: question.options.map((option) => ({
          value: option.id,
          disabled: run.revealed || eliminated.includes(option.id),
        })),
      },
    ],
    [question, run.revealed, eliminated],
  )

  // First question focuses the first option for keyboard-first desktop; after
  // advancing, focus lands on the question heading (1-4 shortcuts keep working
  // from there) without stealing focus during option selection.
  useEffect(() => {
    if (!autoFocus) return
    if (index > 0) {
      headingRef.current?.focus()
      return
    }
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    if (!window.matchMedia('(pointer: fine)').matches) return
    const input = rootRef.current?.querySelector<HTMLInputElement>('input[type="radio"]')
    input?.focus({ preventScroll: true })
  }, [autoFocus, index, question.id])

  // After reveal the chosen radio is disabled (focus would drop to body): move
  // focus to Next so Enter advances without reaching for the mouse.
  useEffect(() => {
    if (!autoFocus || !run.revealed) return
    nextButtonRef.current?.focus({ preventScroll: true })
  }, [autoFocus, question.id, run.revealed])

  useEffect(() => () => onChitsDialogOpenChange?.(false), [onChitsDialogOpenChange])

  const handlePick = useCallback(
    (optionId: QuizOption['id']) => {
      if (run.revealed || eliminated.includes(optionId)) return
      const isCorrect = optionId === question.correctId
      if (isCorrect) {
        if (burstQuestionRef.current !== question.id) {
          burstQuestionRef.current = question.id
          haptic('success')
          celebrate('win', {
            reduced,
            origin: optionBurstOrigin(optionRefs.current[optionId] ?? null),
          })
        }
      } else {
        haptic('error')
      }
      onPick(optionId)
    },
    [onPick, question.id, question.correctId, reduced, run.revealed, eliminated],
  )

  const handleHint = useCallback(() => {
    if (run.revealed || run.attempts > 0 || run.hinted || hintFiredRef.current) return
    hintFiredRef.current = true
    haptic('tap')
    onHint()
  }, [onHint, run.attempts, run.hinted, run.revealed])
  const handleUseChit = useCallback(
    (kind: ChitKind) => {
      if (run.revealed || usedChits[kind] || pickedChitsRef.current.has(kind)) return
      pickedChitsRef.current.add(kind)
      haptic('tap')
      if (kind === 'fifty') {
        const wrongIds = question.options
          .filter((option) => option.id !== question.correctId)
          .map((option) => option.id)
        const picks = wrongIds.filter((id) => !eliminated.includes(id)).slice(0, 2)
        setEliminated((current) => {
          const next = new Set<QuizOption['id']>(current)
          for (const id of picks) next.add(id)
          return [...next]
        })
      }
      setUsedChits((current) => ({ ...current, [kind]: true }))
      if (!run.hinted) onHint()
    },
    [eliminated, onHint, question.correctId, question.options, run.hinted, run.revealed, usedChits],
  )

  const handleOpenChits = useCallback(() => {
    if (run.revealed) return
    haptic('tap')
    setChitsOpen(true)
    onChitsDialogOpenChange?.(true)
  }, [onChitsDialogOpenChange, run.revealed])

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
  const whyWrongNote = wrongRetry
    ? pickedOption?.whyWrong
    : wrongTwice
      ? lastWrongOption?.whyWrong
      : undefined
  const whyWrong =
    wrongRetry || wrongTwice ? whyWrongNote || copy.quiz.whyWrongFallback : undefined
  const showNudge = !run.revealed && (run.hinted || wrongRetry || usedChits.idea)
  const progressPercent = total > 0 ? Math.round(((index + 1) / total) * 100) : 0
  const progressLabel = copy.quiz.progressValue
    .replace('{current}', String(index + 1))
    .replace('{total}', String(total))
  const progressAria = copy.quiz.progressAria
    .replace('{current}', String(index + 1))
    .replace('{total}', String(total))

  const hintState = run.hinted ? 'used' : run.attempts > 0 ? 'auto' : 'available'
  const leadAction =
    !run.revealed && chitsEnabled ? (
      <Button
        type="button"
        variant="outline"
        className="min-h-11 flex-1 gap-1.5 sm:flex-none"
        data-slot="quiz-chits-button"
        onClick={handleOpenChits}
      >
        <TicketIcon aria-hidden="true" />
        {copy.quiz.chitsButton}
      </Button>
    ) : !run.revealed && hintState === 'available' ? (
      <Button
        type="button"
        variant="outline"
        className="min-h-11 flex-1 gap-1.5 sm:flex-none"
        data-slot="quiz-hint-button"
        data-hint-state="available"
        onClick={handleHint}
      >
        <LightbulbIcon aria-hidden="true" />
        {copy.quiz.hintButton}
      </Button>
    ) : !run.revealed ? (
      <Button
        type="button"
        variant="outline"
        className="min-h-11 flex-1 gap-1.5 border-dashed text-muted-foreground sm:flex-none"
        data-slot="quiz-hint-button"
        data-hint-state={hintState}
        disabled
      >
        {hintState === 'used' ? (
          <CheckIcon aria-hidden="true" />
        ) : (
          <LightbulbOffIcon aria-hidden="true" />
        )}
        {hintState === 'used' ? copy.quiz.hintUsedLabel : copy.quiz.hintAutoLabel}
      </Button>
    ) : null

  return (
    <div
      ref={rootRef}
      data-slot="quiz-question-card"
      data-question-id={question.id}
      onKeyDown={handleKeyDown}
      className="flex min-h-full min-w-0 flex-1 touch-manipulation flex-col"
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
              <QuestionnaireProgress
                aria-label={progressAria}
                aria-valuetext={progressLabel}
                className="min-w-0 flex-1"
                render={(props) => {
                  const progressProps = props as React.ComponentProps<'div'>
                  return (
                    <div
                      {...progressProps}
                      className={cn(
                        progressProps.className,
                        'flex w-full min-w-0 flex-1 flex-col gap-2 font-normal',
                      )}
                    >
                      <div className="@container min-w-0">
                        <div className="flex min-w-0 flex-col gap-1.5 @min-[360px]:flex-row @min-[360px]:flex-wrap @min-[360px]:items-center @min-[360px]:justify-between @min-[360px]:gap-x-2">
                          <span
                            data-slot="quiz-question-counter"
                            className="shrink-0 font-hand text-xs font-bold whitespace-nowrap text-foreground tabular-nums"
                          >
                            {progressLabel}
                          </span>
                          <span
                            data-slot="quiz-concept-tag"
                            title={question.concept}
                            className="min-w-0 max-w-full self-start rounded-full border border-rule/70 bg-background/60 px-2 py-0.5 font-hand text-xs leading-snug text-muted-foreground wrap-break-word @min-[360px]:max-w-[55%] @min-[360px]:self-auto"
                          >
                            {question.concept}
                          </span>
                        </div>
                      </div>
                      <Progress
                        value={progressPercent}
                        aria-hidden="true"
                        className="w-full min-w-0 flex-nowrap gap-0 [&_[data-slot=progress-track]]:h-2.5 [&_[data-slot=progress-track]]:border-2 [&_[data-slot=progress-track]]:border-foreground/80 [&_[data-slot=progress-track]]:bg-background [&_[data-slot=progress-indicator]]:rounded-full [&_[data-slot=progress-indicator]]:bg-hl-1"
                      />
                    </div>
                  )
                }}
              />
              <div
                ref={headingRef}
                tabIndex={-1}
                data-slot="quiz-question-heading"
                className="min-w-0 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
              >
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
              </div>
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
                    eliminated={eliminated.includes(option.id)}
                    onPick={handlePick}
                    registerRef={(element) => {
                      optionRefs.current[option.id] = element
                    }}
                  />
                ))}
              </QuestionnaireChoices>

              <div aria-live="polite" aria-atomic="true" className="flex min-w-0 flex-col gap-2">
                {wrongRetry ? (
                  <div
                    data-slot="quiz-wrong-first-try"
                    className="flex min-w-0 items-start gap-2"
                  >
                    <Mascot mood="shocked" size="sm" decorative />
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        <span
                          data-slot="quiz-try-again"
                          className="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-foreground/80 bg-hl-1 px-2 py-0.5 font-hand text-xs leading-none font-bold text-hl-ink"
                        >
                          <RotateCcwIcon aria-hidden="true" className="size-3.5" />
                          {copy.quiz.tryAgainLabel}
                        </span>
                        <QuestionnaireError className="mt-0 min-w-0 flex-1 font-hand text-sm font-bold text-foreground wrap-break-word">
                          {pickLine(copy.quiz.wrongFirstTry, `${question.id}:wrong:${run.attempts}`)}
                        </QuestionnaireError>
                      </div>
                      {whyWrong ? <TeacherRemark text={whyWrong} /> : null}
                    </div>
                  </div>
                ) : null}

                {wrongTwice ? (
                  <div
                    data-slot="quiz-wrong-twice"
                    className="flex min-w-0 items-start gap-2"
                  >
                    <Mascot mood="shocked" size="sm" decorative />
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <p className="font-hand text-sm font-bold text-foreground wrap-break-word">
                        {copy.quiz.wrongTwice}
                      </p>
                      {whyWrong ? <TeacherRemark text={whyWrong} /> : null}
                    </div>
                  </div>
                ) : null}

                {run.hinted && !isRight && !wrongTwice ? (
                  <p className="font-hand text-xs text-muted-foreground wrap-break-word">
                    {chitsEnabled ? copy.quiz.chitTaken : copy.quiz.hintTaken}
                  </p>
                ) : null}

                {usedChits.answer && !run.revealed ? (
                  <p className="min-w-0 rounded-md border-2 border-dashed border-foreground/50 bg-hl-2/40 px-3 py-2 font-hand text-sm leading-snug text-foreground wrap-break-word">
                    {copy.quiz.chitsAnswerRevealed
                      .replace('{letter}', optionLetter(question, question.correctId))
                      .replace(
                        '{answer}',
                        question.options.find((option) => option.id === question.correctId)?.text ?? '',
                      )}
                  </p>
                ) : null}

                {showNudge ? (
                  <p className="min-w-0 rounded-md border-2 border-dashed border-foreground/50 bg-hl-1/30 px-3 py-2 font-hand text-sm leading-snug text-foreground wrap-break-word">
                    <span className="font-bold">{copy.quiz.nudgeLabel}: </span>
                    {question.nudge}
                  </p>
                ) : null}

                {run.revealed ? (
                  <div
                    data-slot="quiz-explanation"
                    data-answer={isRight ? 'correct' : 'wrong'}
                    className="min-w-0 rounded-md border border-rule/80 bg-background/60 px-3 py-2"
                  >
                    <div className="mb-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      {isRight ? <Mascot mood="smug" size="sm" decorative /> : null}
                      <p className="font-hand text-xs font-bold text-muted-foreground">
                        {copy.quiz.explanationLabel}
                      </p>
                      {isRight ? (
                        <p
                          data-slot="quiz-praise"
                          className="min-w-0 flex-1 font-hand text-sm leading-snug font-bold text-foreground wrap-break-word"
                        >
                          {pickLine(copy.quiz.correct, `${question.id}:correct`)}
                        </p>
                      ) : null}
                    </div>
                    <Markdown
                      text={question.explanation}
                      accent={0}
                      className="text-sm [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
                    />
                    {isRight && run.hinted ? (
                      <p className="mt-1 font-hand text-xs text-muted-foreground wrap-break-word">
                        {chitsEnabled ? copy.quiz.chitTaken : copy.quiz.hintTaken}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <p
                data-slot="quiz-keys-hint"
                className="hidden font-hand text-xs leading-snug text-muted-foreground wrap-break-word pointer-fine:block"
              >
                {copy.quiz.keysHint}
              </p>
              <p
                data-slot="quiz-touch-hint"
                className="font-hand text-xs leading-snug text-muted-foreground wrap-break-word pointer-fine:hidden"
              >
                {copy.quiz.touchHint}
              </p>
            </CardContent>
          </QuestionnaireItem>

          <CardFooter
            className={cn(
              'mt-auto flex shrink-0 items-center justify-between gap-2 border-t-2 border-rule/80 bg-paper/95 px-4 py-3',
              stickyFooter && 'sticky bottom-0 z-header',
            )}
          >
            {leadAction ? (
              <div className="flex min-w-0 flex-1 items-center">{leadAction}</div>
            ) : null}
            <Button
              ref={nextButtonRef}
              type="button"
              className={cn(
                'min-h-11 shrink-0',
                leadAction
                  ? 'flex-1 sm:flex-none sm:min-w-28'
                  : 'w-full sm:ml-auto sm:w-auto sm:min-w-32',
              )}
              disabled={!run.revealed}
              onClick={onNext}
            >
              {isLast ? copy.quiz.nextLastButton : copy.quiz.nextButton}
            </Button>
          </CardFooter>
        </Card>
      </Questionnaire>
      {chitsEnabled ? (
        <ChitsDialog
          open={chitsOpen}
          onOpenChange={(open) => {
            setChitsOpen(open)
            onChitsDialogOpenChange?.(open)
          }}
          question={question}
          used={usedChits}
          eliminated={eliminated}
          onUse={handleUseChit}
        />
      ) : null}
    </div>
  )
}

/**
 * Shared question stage: slides/fades the paper card along the answer direction
 * when the question changes (`AnimatePresence popLayout`, reduced: opacity fade
 * only) and keeps the card body keyed so local hint/chit state resets per
 * question. Used by both the in-chat `QuizSheet` and the `/quiz` exam centre.
 */
export function QuizQuestionCard(props: QuizQuestionCardProps) {
  const { reduced } = useMotionPrefs()
  const [previousIndex, setPreviousIndex] = useState(props.index)
  const [direction, setDirection] = useState(1)

  // Track the answer direction when the question index changes (React's
  // adjust-state-during-render pattern) so next and prev slide opposite ways.
  if (props.index !== previousIndex) {
    setDirection(props.index < previousIndex ? -1 : 1)
    setPreviousIndex(props.index)
  }

  const questionVariants: Variants = {
    enter: (dir: number) =>
      reduced ? { opacity: 0 } : { opacity: 0, x: dir * QUESTION_ENTER_PX },
    center: {
      opacity: 1,
      x: 0,
      transition: reduced
        ? { duration: duration.fast, ease: ease.out }
        : spring.gentle,
    },
    exit: (dir: number) => ({
      opacity: 0,
      x: reduced ? 0 : dir * -QUESTION_EXIT_PX,
      transition: { duration: duration.fast, ease: ease.out },
    }),
  }

  return (
    <div
      data-slot="quiz-question-stage"
      data-question-id={props.question.id}
      className={cn('relative flex min-w-0 flex-col', props.className)}
    >
      <AnimatePresence mode="popLayout" initial={false} custom={direction}>
        <motion.div
          key={props.question.id}
          custom={direction}
          variants={questionVariants}
          initial="enter"
          animate="center"
          exit="exit"
          className="flex min-h-full min-w-0 flex-1 flex-col"
        >
          <QuizQuestionCardBody {...props} />
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

export default QuizQuestionCard
