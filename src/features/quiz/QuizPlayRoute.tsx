// src/features/quiz/QuizPlayRoute.tsx, the full-screen exam centre tab.
// Lives outside the app shell: /quiz?draft=<id>. The opener tab writes a local
// draft; this tab waits for it, generates the paper, then runs the exam with
// hall-ticket chrome, OMR progress, chits, Cheater Buddy, teacher visits, and
// passed/failed result screens.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeftIcon,
  Clock3Icon,
  GraduationCapIcon,
  RefreshCwIcon,
  XIcon,
} from 'lucide-react'
import { nanoid } from 'nanoid'
import { cn } from 'cn'
import type { NiniUIMessage, Quiz } from '@shared/types'
import { Mascot } from '@/components/brand/Mascot'
import type { MascotMood } from '@/components/brand/Mascot'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/features/settings/ConfirmDialog'
import { copy } from '@/copy'
import { usePageTitle } from '@/hooks/use-page-title'
import { errorMessage, requestQuiz } from '@/lib/api'
import { duration, ease, spring, useMotionPrefs } from '@/lib/motion'
import { upsertMessage } from '@/lib/repos/messages'
import { useSoul } from '@/lib/repos/soul'
import { updateThread } from '@/lib/repos/threads'
import { CheaterBuddy } from './CheaterBuddy'
import { broadcastQuizComplete, completeQuizAttempt } from './complete-run'
import {
  pruneQuizDrafts,
  readQuizDraftSlot,
  removeQuizDraft,
} from './draft'
import type { QuizLaunchDraft } from './draft'
import { PaperPrintScene } from './PaperPrintScene'
import { QuizErrorNote } from './QuizErrorNote'
import { QuizQuestionCard } from './QuizQuestionCard'
import { QuizReportCard, formatQuizScore } from './QuizReportCard'
import { QuizScoreChip } from './QuizScoreChip'
import { broadcastQuizStatus } from './quiz-status'
import { QuizResultScreen } from './QuizResultScreen'
import { useQuizRun } from './useQuizRun'
import type { QuizRunSummary } from './useQuizRun'

type LoadPhase = 'waiting' | 'loading' | 'error' | 'ready'

function formatElapsed(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export type ExamTimerChipProps = {
  elapsedLabel: string
  timeAria: string
  /** Calm warning tint for low time; never flashes, shakes or floods red. */
  low?: boolean
  className?: string
}

/**
 * Calm exam timer chip: clock icon, tabular numerals and a polite accessible
 * name that never announces each tick. `role="timer"` plus `aria-live="off"`
 * keeps the per-second value out of live regions.
 */
export function ExamTimerChip({
  elapsedLabel,
  timeAria,
  low = false,
  className,
}: ExamTimerChipProps) {
  return (
    <span
      data-slot="exam-timer"
      data-timer-state={low ? 'low' : 'calm'}
      role="timer"
      aria-live="off"
      aria-label={timeAria}
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full border bg-paper px-2 py-1 font-mono text-xs leading-none text-foreground tabular-nums transition-colors duration-150 ease-out motion-reduce:transition-none',
        low ? 'border-warning/70 bg-warning/10' : 'border-foreground/40',
        className,
      )}
    >
      <Clock3Icon
        aria-hidden="true"
        className={cn('size-3.5', low ? 'text-warning' : 'text-muted-foreground')}
      />
      {elapsedLabel}
    </span>
  )
}

export type ExamOmrRun = { revealed: boolean; correct: boolean }

export type ExamOmrStripProps = {
  questions: readonly { id: string }[]
  runs: Record<string, ExamOmrRun>
  currentIndex: number
  /** Compact row for the phone ticket strip. */
  compact?: boolean
  className?: string
}

/**
 * OMR sheet strip shared by the hall ticket and the phone ticket: bubbles pop
 * their highlighter fill when an answer is recorded, the current question keeps
 * a ring, and `data-omr-state` exposes current / correct / wrong / pending.
 */
export function ExamOmrStrip({
  questions,
  runs,
  currentIndex,
  compact = false,
  className,
}: ExamOmrStripProps) {
  const { reduced } = useMotionPrefs()
  const total = questions.length

  return (
    <ol
      data-slot="exam-omr-strip"
      aria-label={copy.quiz.omrTitle}
      className={cn(
        compact
          ? 'flex min-w-0 flex-wrap items-center gap-2'
          : 'grid grid-cols-5 gap-2',
        className,
      )}
    >
      {questions.map((question, index) => {
        const run = runs[question.id]
        const answered = run?.revealed === true
        const correct = run?.correct === true
        const current = index === currentIndex
        const state = current
          ? 'current'
          : answered
            ? correct
              ? 'correct'
              : 'wrong'
            : 'pending'
        const legacyState = current ? 'current' : answered ? 'answered' : 'pending'
        const statusLabel = current
          ? copy.quiz.omrCurrent
          : answered
            ? copy.quiz.omrAnswered
            : copy.quiz.omrPending
        return (
          <li key={question.id} className={cn(compact ? 'flex' : 'flex justify-center')}>
            <span
              data-slot="omr-bubble"
              data-state={legacyState}
              data-omr-state={state}
              data-omr-answer={answered ? (correct ? 'correct' : 'wrong') : 'pending'}
              data-omr-answered={answered ? 'true' : 'false'}
              data-omr-current={current ? 'true' : undefined}
              aria-label={copy.quiz.omrAria
                .replace('{current}', String(index + 1))
                .replace('{total}', String(total))}
              title={statusLabel}
              className={cn(
                'relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 font-mono leading-none font-bold tabular-nums transition-[background-color,border-color,color] duration-150 ease-out motion-reduce:transition-none',
                compact ? 'size-6 text-[0.6rem]' : 'size-8 text-xs',
                current
                  ? compact
                    ? 'border-foreground ring-2 ring-foreground ring-offset-1 ring-offset-paper'
                    : 'border-foreground ring-2 ring-foreground ring-offset-2 ring-offset-paper'
                  : answered
                    ? correct
                      ? 'border-success'
                      : 'border-margin'
                    : 'border-foreground/40 bg-background text-muted-foreground',
                current && !answered && 'bg-hl-1 text-hl-ink',
                current && answered && (correct ? 'border-success' : 'border-margin'),
                answered && 'text-hl-ink',
              )}
            >
              {answered ? (
                <motion.span
                  aria-hidden="true"
                  data-slot="omr-fill"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.55 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={
                    reduced
                      ? { duration: duration.fast, ease: ease.out }
                      : spring.snappy
                  }
                  className={cn(
                    'absolute inset-0.5 rounded-full',
                    correct ? 'bg-hl-3' : 'bg-hl-2',
                  )}
                />
              ) : null}
              <span className="relative">{index + 1}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function ExamShell({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      data-slot="quiz-exam"
      className={cn(
        'exam-hall-bg relative flex h-dvh min-h-0 w-full min-w-0 flex-col overflow-hidden bg-background text-foreground',
        className,
      )}
    >
      {children}
    </div>
  )
}

/**
 * Shared exam-centre paper header for waiting, loading, error and ready states.
 * Same structure and paddings everywhere, with a 44 px right slot reserved when
 * there are no score/timer/close chips, so state changes never jump the header.
 */
function ExamCentreBar({
  title,
  subtitle,
  tileTone = 'hl-1',
  children,
}: {
  title: string
  subtitle?: string
  tileTone?: 'hl-1' | 'hl-2'
  children?: ReactNode
}) {
  return (
    <header className="z-header shrink-0 border-b-2 border-foreground/80 bg-paper/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-6xl min-w-0 items-center gap-2.5 px-3 py-2.5 sm:px-5">
        <span
          aria-hidden="true"
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 text-hl-ink shadow-ink',
            tileTone === 'hl-2' ? 'bg-hl-2' : 'bg-hl-1',
          )}
        >
          <GraduationCapIcon className="size-5" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="font-hand text-[0.65rem] leading-none font-bold tracking-wide text-margin uppercase">
            {copy.quiz.examCentre}
          </p>
          <h1
            className="min-w-0 truncate font-display text-sm leading-tight text-foreground sm:text-base"
            title={title}
          >
            {title}
          </h1>
          {subtitle ? (
            <p className="hidden min-w-0 truncate font-hand text-[0.68rem] leading-tight text-muted-foreground sm:block">
              {subtitle}
            </p>
          ) : null}
        </div>
        {children ?? <span aria-hidden="true" className="size-11 shrink-0" />}
      </div>
    </header>
  )
}

export type ExamWaitingScreenProps = {
  draftId: string
  onCancel: () => void
  /** Kitchen-sink static preview: holds the plain first line and skips timers. */
  staticPreview?: boolean
  /** Frame height override for previews (the real route is `h-dvh`). */
  className?: string
}

/** `/quiz` waiting + generation screen: exam header, paper print scene, back action. */
export function ExamWaitingScreen({
  draftId,
  onCancel,
  staticPreview = false,
  className,
}: ExamWaitingScreenProps) {
  return (
    <ExamShell className={className}>
      <ExamCentreBar title={copy.quiz.loadingTitle} subtitle={copy.quiz.examCentreSub} />
      <main
        data-slot="quiz-waiting"
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4 sm:p-6"
      >
        <PaperPrintScene
          className="m-auto"
          hint={copy.quiz.examWaitingHint}
          staticPreview={staticPreview}
        >
          {draftId ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full px-4 sm:w-auto"
              onClick={onCancel}
            >
              {copy.quiz.backToApp}
            </Button>
          ) : null}
        </PaperPrintScene>
      </main>
    </ExamShell>
  )
}

export type ExamErrorScreenProps = {
  message: string
  canRetry: boolean
  onRetry: () => void
  onBack: () => void
  /** Frame height override for previews (the real route is `h-dvh`). */
  className?: string
}

/** `/quiz` error presentation: exam header + calm paper note with retry/back. */
export function ExamErrorScreen({
  message,
  canRetry,
  onRetry,
  onBack,
  className,
}: ExamErrorScreenProps) {
  return (
    <ExamShell className={className}>
      <ExamCentreBar
        title={copy.quiz.generateErrorTitle}
        subtitle={copy.quiz.examCentreSub}
        tileTone="hl-2"
      />
      <main
        data-slot="quiz-error"
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4 sm:p-6"
      >
        <QuizErrorNote message={message} className="m-auto">
          {canRetry ? (
            <Button
              type="button"
              className="min-h-11 w-full px-4 sm:w-auto"
              onClick={onRetry}
            >
              <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
              {copy.errors.retry}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full px-4 sm:w-auto"
            onClick={onBack}
          >
            {copy.quiz.backToApp}
          </Button>
        </QuizErrorNote>
      </main>
    </ExamShell>
  )
}

type ExamHeaderProps = {
  title: string
  subtitle: string
  elapsedLabel: string
  timeAria: string
  score?: number
  total?: number
  scoreAria?: string
  onClose: () => void
}

function ExamHeader({
  title,
  subtitle,
  elapsedLabel,
  timeAria,
  score,
  total,
  scoreAria,
  onClose,
}: ExamHeaderProps) {
  return (
    <ExamCentreBar title={title} subtitle={subtitle}>
      <div className="flex shrink-0 items-center gap-1.5">
        {score !== undefined && total !== undefined && scoreAria ? (
          <QuizScoreChip
            score={score}
            total={total}
            ariaLabel={scoreAria}
            className="border-foreground/50 px-2 py-1 text-foreground"
          />
        ) : null}
        <ExamTimerChip elapsedLabel={elapsedLabel} timeAria={timeAria} />
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          className="size-11 shrink-0"
          aria-label={copy.quiz.closeExam}
          onClick={onClose}
        >
          <XIcon aria-hidden="true" />
        </Button>
      </div>
    </ExamCentreBar>
  )
}

function HallTicket({
  quiz,
  candidateName,
  elapsed,
  runs,
  currentIndex,
  total,
  scoreLabel,
  chitsEnabled,
}: {
  quiz: Quiz
  candidateName: string
  elapsed: number
  runs: Record<string, { revealed: boolean; correct: boolean }>
  currentIndex: number
  total: number
  scoreLabel: string
  chitsEnabled: boolean
}) {
  return (
    <aside
      data-slot="quiz-hall-ticket"
      className="hidden min-w-0 flex-col gap-3 rounded-xl border-2 border-foreground/80 bg-paper p-4 text-foreground shadow-ink lg:sticky lg:top-4 lg:flex"
    >
      <div className="flex min-w-0 items-center gap-2 border-b-2 border-dashed border-rule/80 pb-3">
        <Mascot mood="smug" size="sm" decorative />
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="font-hand text-[0.68rem] font-bold tracking-wide text-margin uppercase">
            {copy.quiz.hallTicket}
          </p>
          <p className="min-w-0 font-display text-sm leading-tight wrap-break-word">
            {copy.quiz.examCentre}
          </p>
        </div>
      </div>

      <dl className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
        <dt className="font-hand text-xs text-muted-foreground">{copy.quiz.candidate}</dt>
        <dd className="min-w-0 truncate text-right font-display text-sm">
          {candidateName || 'Topper'}
        </dd>
        <dt className="font-hand text-xs text-muted-foreground">{copy.quiz.rollNo}</dt>
        <dd className="min-w-0 truncate text-right font-mono text-xs tabular-nums">
          {quiz.id.slice(0, 8).toUpperCase()}
        </dd>
        <dt className="font-hand text-xs text-muted-foreground">{copy.quiz.subject}</dt>
        <dd className="min-w-0 truncate text-right font-hand text-sm">{quiz.topic}</dd>
        <dt className="font-hand text-xs text-muted-foreground">{copy.quiz.paper}</dt>
        <dd className="min-w-0 truncate text-right font-hand text-sm">
          {copy.quiz.difficulties[quiz.difficulty]}
        </dd>
        <dt className="font-hand text-xs text-muted-foreground">{copy.quiz.questionsLabel}</dt>
        <dd className="text-right font-mono text-xs tabular-nums">{total}</dd>
        <dt className="font-hand text-xs text-muted-foreground">{copy.quiz.timeLabel}</dt>
        <dd className="text-right font-mono text-xs tabular-nums">
          {formatElapsed(elapsed)}
        </dd>
        <dt className="font-hand text-xs text-muted-foreground">{copy.quiz.scoreLabel}</dt>
        <dd className="text-right font-mono text-xs tabular-nums">{scoreLabel}</dd>
      </dl>

      <div className="flex min-w-0 flex-col gap-2 border-t-2 border-dashed border-rule/80 pt-3">
        <p className="font-hand text-xs font-bold text-muted-foreground">
          {copy.quiz.omrTitle}
        </p>
        <ExamOmrStrip
          questions={quiz.questions}
          runs={runs}
          currentIndex={currentIndex}
        />
      </div>

      <div className="flex min-w-0 flex-col gap-1.5 border-t-2 border-dashed border-rule/80 pt-3">
        <p className="font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
          {copy.quiz.examInstructions}
        </p>
        <p className="font-hand text-[0.68rem] leading-snug text-muted-foreground">
          {chitsEnabled ? copy.quiz.chitsHint : copy.quiz.chitsOff}
        </p>
      </div>
    </aside>
  )
}

type ExamSessionProps = {
  draft: QuizLaunchDraft
  quiz: Quiz
  onAnotherRound: () => void
}

function ExamSession({ draft, quiz, onAnotherRound }: ExamSessionProps) {
  const navigate = useNavigate()
  const soul = useSoul()
  const run = useQuizRun(quiz)
  const [elapsed, setElapsed] = useState(0)
  const [resultView, setResultView] = useState<'result' | 'report'>('result')
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false)
  const [chitsOpen, setChitsOpen] = useState(false)
  const reportedRef = useRef(false)
  const candidateName = soul?.name?.trim() ?? ''
  const passed = run.percent >= draft.ui.passPercent

  // One tick per second; `ExamTimerChip` is a role="timer" with aria-live off so
  // the elapsed label updates without per-second live announcements.
  useEffect(() => {
    if (run.done) return
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [run.done])

  useEffect(() => {
    if (!run.done || reportedRef.current) return
    reportedRef.current = true
    const summary: QuizRunSummary = run.summary
    void completeQuizAttempt({
      summary,
      threadId: draft.request.threadId,
      focusConcepts: draft.request.focusConcepts,
    })
      .then((marker) => broadcastQuizComplete(draft.request.threadId, marker))
      .catch(() => undefined)
  }, [draft.request.focusConcepts, draft.request.threadId, run.done, run.summary])

  const leaveExam = useCallback(() => {
    try {
      window.close()
    } catch {
      // ignore
    }
    window.setTimeout(() => {
      if (!window.closed) navigate('/chat', { replace: true })
    }, 120)
  }, [navigate])

  const handleClose = useCallback(() => {
    if (run.done) {
      leaveExam()
      return
    }
    setConfirmLeaveOpen(true)
  }, [leaveExam, run.done])

  const handleReExplain = useCallback(() => {
    if (run.missedConcepts.length === 0) return
    const text = copy.quiz.reExplainPrompt.replace(
      '{concepts}',
      run.missedConcepts.join(', '),
    )
    const message: NiniUIMessage = {
      id: nanoid(),
      role: 'user',
      parts: [{ type: 'text', text }],
      metadata: { createdAt: Date.now(), intent: 're-explain' },
    }
    void (async () => {
      try {
        await upsertMessage(draft.request.threadId, message)
        await updateThread(draft.request.threadId, { updatedAt: Date.now() })
      } catch {
        // Even if the local write fails, opening the chat is still useful.
      }
      navigate(`/c/${draft.request.threadId}`)
    })()
  }, [draft.request.threadId, navigate, run.missedConcepts])

  const question = run.current
  const currentRun = question
    ? (run.state.runs[question.id] ?? {
        attempts: 0,
        hinted: false,
        revealed: false,
        correct: false,
        picked: null,
        wrongPicks: [],
        awarded: 0,
      })
    : null
  const mood: MascotMood = run.done
    ? 'smug'
    : currentRun?.revealed && currentRun.correct
      ? 'smug'
      : currentRun && currentRun.attempts > 0
        ? 'shocked'
        : 'thinking'
  const scoreLabel = `${formatQuizScore(run.score)} / ${run.total}`
  const scoreAria = copy.quiz.scoreChipAria
    .replace('{score}', formatQuizScore(run.score))
    .replace('{total}', String(run.total))
  const timeAria = copy.quiz.timeAria.replace('{time}', formatElapsed(elapsed))
  const subtitle = `${copy.quiz.difficulties[quiz.difficulty]} · ${copy.quiz.countValue.replace('{count}', String(run.total))}`
  const progressLabel = copy.quiz.progressValue
    .replace('{current}', String(run.index + 1))
    .replace('{total}', String(run.total))

  return (
    <ExamShell>
      <ExamHeader
        title={quiz.title}
        subtitle={subtitle}
        elapsedLabel={formatElapsed(elapsed)}
        timeAria={timeAria}
        {...(run.done ? {} : { score: run.score, total: run.total, scoreAria })}
        onClose={handleClose}
      />

      <AnimatePresence mode="wait" initial={false}>
        {run.done ? (
          <motion.main
            key="result"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="relative z-base min-h-0 flex-1 overflow-y-auto overscroll-contain"
          >
            {resultView === 'result' ? (
              <QuizResultScreen
                quiz={quiz}
                score={run.score}
                total={run.total}
                percent={run.percent}
                results={run.results}
                missedConcepts={run.missedConcepts}
                passed={passed}
                candidateName={candidateName}
                onViewReport={() => setResultView('report')}
                onAnotherRound={onAnotherRound}
                {...(run.missedConcepts.length > 0 ? { onReExplain: handleReExplain } : {})}
              />
            ) : (
              <div className="mx-auto flex w-full min-w-0 max-w-2xl flex-col gap-3 px-4 py-5 sm:px-6 sm:py-8">
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11 self-start px-2"
                  onClick={() => setResultView('result')}
                >
                  <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
                  {copy.quiz.backToResult}
                </Button>
                <QuizReportCard
                  quiz={quiz}
                  score={run.score}
                  total={run.total}
                  percent={run.percent}
                  results={run.results}
                  missedConcepts={run.missedConcepts}
                  candidateName={candidateName}
                  onReExplain={
                    run.missedConcepts.length > 0 ? handleReExplain : undefined
                  }
                  onAnotherRound={onAnotherRound}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 w-full"
                  onClick={leaveExam}
                >
                  {copy.quiz.backToApp}
                </Button>
              </div>
            )}
          </motion.main>
        ) : (
          <motion.main
            key="paper"
            data-slot="quiz-main"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="relative z-base min-h-0 flex-1 overflow-x-clip overflow-y-auto overscroll-contain"
          >
            <div className="mx-auto flex min-h-full w-full min-w-0 max-w-6xl flex-col gap-4 px-3 pt-4 pb-24 sm:px-5 sm:pt-5 lg:grid lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start lg:gap-6">
              <HallTicket
                quiz={quiz}
                candidateName={candidateName}
                elapsed={elapsed}
                runs={run.state.runs}
                currentIndex={run.index}
                total={run.total}
                scoreLabel={scoreLabel}
                chitsEnabled={draft.ui.chitsEnabled}
              />

              <div className="mx-auto flex min-h-0 w-full max-w-3xl min-w-0 flex-col gap-3 lg:mx-0">
                <div
                  data-slot="quiz-mobile-ticket"
                  className="flex min-w-0 flex-col gap-2 rounded-lg border-2 border-foreground/80 bg-paper px-3 py-2 text-foreground shadow-ink lg:hidden"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <Mascot mood={mood} size="sm" decorative />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="min-w-0 truncate font-hand text-xs font-bold">
                        {candidateName || 'Topper'} · {quiz.topic}
                      </span>
                      <span className="min-w-0 font-hand text-[0.68rem] text-muted-foreground wrap-break-word">
                        {progressLabel} · {copy.quiz.difficulties[quiz.difficulty]}
                      </span>
                    </div>
                    <span className="shrink-0 rounded-full border border-foreground/50 bg-background px-2 py-0.5 font-mono text-[0.68rem] tabular-nums">
                      {scoreLabel}
                    </span>
                  </div>
                  <ExamOmrStrip
                    questions={quiz.questions}
                    runs={run.state.runs}
                    currentIndex={run.index}
                    compact
                  />
                </div>

                {question && currentRun ? (
                  <QuizQuestionCard
                    question={question}
                    index={run.index}
                    total={run.total}
                    run={currentRun}
                    onPick={run.pick}
                    onHint={run.hint}
                    onNext={run.next}
                    autoFocus
                    chitsEnabled={draft.ui.chitsEnabled}
                    stickyFooter={false}
                    onChitsDialogOpenChange={setChitsOpen}
                    className="min-h-0"
                  />
                ) : null}
              </div>
            </div>
          </motion.main>
        )}
      </AnimatePresence>

      {!run.done && question && currentRun ? (
        <CheaterBuddy
          key={question.id}
          question={question}
          revealed={currentRun.revealed}
          paused={chitsOpen || confirmLeaveOpen}
          onDirectAnswer={run.hint}
        />
      ) : null}

      <ConfirmDialog
        open={confirmLeaveOpen}
        onOpenChange={setConfirmLeaveOpen}
        title={copy.quiz.leavingTitle}
        description={copy.quiz.leavingBody}
        confirmLabel={copy.quiz.leavingYes}
        cancelLabel={copy.quiz.leavingNo}
        icon="alert"
        onConfirm={() => {
          setConfirmLeaveOpen(false)
          leaveExam()
        }}
      />
    </ExamShell>
  )
}

export default function QuizPlayRoute() {
  usePageTitle(copy.a11y.routeNames.quiz)
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const draftId = searchParams.get('draft') ?? ''
  const openerId = searchParams.get('opener') ?? ''
  const [phase, setPhase] = useState<LoadPhase>(draftId ? 'waiting' : 'error')
  const [draft, setDraft] = useState<QuizLaunchDraft | null>(null)
  const [quiz, setQuiz] = useState<Quiz | null>(null)
  const [error, setError] = useState<string | null>(
    draftId ? null : copy.quiz.draftMissing,
  )
  const abortRef = useRef<AbortController | null>(null)
  const draftRef = useRef<QuizLaunchDraft | null>(null)
  const startedInitialRef = useRef<string | null>(null)
  const mountedRef = useRef(false)
  const phaseRef = useRef<LoadPhase>(phase)

  useEffect(() => {
    phaseRef.current = phase
  }, [phase])

  // Abort an in-flight generation only on a real unmount. Deferring by a tick
  // keeps React StrictMode's dev mount → cleanup → remount from cancelling a
  // valid request or firing it twice.
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      const controller = abortRef.current
      window.setTimeout(() => {
        if (!mountedRef.current) controller?.abort()
      }, 0)
    }
  }, [])

  // If the learner closes this tab while the paper is still preparing, let the
  // opener tab know instead of leaving its status toast spinning forever.
  useEffect(() => {
    if (!draftId) return
    const onPageHide = () => {
      if (phaseRef.current !== 'waiting' && phaseRef.current !== 'loading') return
      broadcastQuizStatus({
        draftId,
        openerId,
        phase: 'error',
        message: copy.quiz.tabClosedMessage,
      })
    }
    window.addEventListener('pagehide', onPageHide)
    return () => window.removeEventListener('pagehide', onPageHide)
  }, [draftId, openerId])

  const generate = useCallback(
    async (target: QuizLaunchDraft) => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setPhase('loading')
      setError(null)
      setQuiz(null)
      broadcastQuizStatus({ draftId: target.id, openerId, phase: 'generating' })
      try {
        const generated = await requestQuiz(target.request, controller.signal)
        if (controller.signal.aborted) return
        setQuiz(generated)
        setPhase('ready')
        removeQuizDraft(target.id)
        broadcastQuizStatus({
          draftId: target.id,
          openerId,
          phase: 'ready',
          title: generated.title,
        })
      } catch (caught) {
        if (controller.signal.aborted) return
        const message = errorMessage(caught)
        setError(message)
        setPhase('error')
        broadcastQuizStatus({ draftId: target.id, openerId, phase: 'error', message })
      }
    },
    [draftId, openerId],
  )

  useEffect(() => {
    if (!draftId) return
    pruneQuizDrafts()
    let cancelled = false
    let timer: number | undefined
    const startedAt = Date.now()
    const check = () => {
      if (cancelled) return
      const slot = readQuizDraftSlot(draftId)
      if (slot?.status === 'error') {
        setError(slot.message)
        setPhase('error')
        broadcastQuizStatus({
          draftId,
          openerId,
          phase: 'error',
          message: slot.message,
        })
        return
      }
      if (slot?.status === 'ready') {
        draftRef.current = slot.draft
        setDraft(slot.draft)
        if (startedInitialRef.current !== draftId) {
          startedInitialRef.current = draftId
          void generate(slot.draft)
        }
        return
      }
      if (Date.now() - startedAt > 30_000) {
        const message = copy.quiz.draftTimeout
        setError(message)
        setPhase('error')
        broadcastQuizStatus({ draftId, openerId, phase: 'error', message })
        return
      }
      timer = window.setTimeout(check, 120)
    }
    const onStorage = (event: StorageEvent) => {
      if (!event.key || !event.key.endsWith(draftId)) return
      if (timer !== undefined) {
        window.clearTimeout(timer)
        timer = undefined
      }
      check()
    }
    check()
    window.addEventListener('storage', onStorage)
    return () => {
      cancelled = true
      if (timer !== undefined) window.clearTimeout(timer)
      window.removeEventListener('storage', onStorage)
    }
  }, [draftId, openerId, generate])

  const goBack = useCallback(() => {
    try {
      window.close()
    } catch {
      // ignore
    }
    window.setTimeout(() => {
      if (!window.closed) navigate('/chat', { replace: true })
    }, 120)
  }, [navigate])

  if (phase === 'waiting' || phase === 'loading') {
    return <ExamWaitingScreen draftId={draftId} onCancel={goBack} />
  }

  if (phase === 'error' || !quiz || !draft) {
    return (
      <ExamErrorScreen
        message={error ?? copy.errors.generic}
        canRetry={draft !== null}
        onRetry={() => {
          if (draft) void generate(draft)
        }}
        onBack={goBack}
      />
    )
  }

  return (
    <ExamSession
      key={quiz.id}
      draft={draft}
      quiz={quiz}
      onAnotherRound={() => {
        if (draftRef.current) void generate(draftRef.current)
      }}
    />
  )
}
