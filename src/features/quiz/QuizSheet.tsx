// src/features/quiz/QuizSheet.tsx — full quiz flow overlay: phone → bottom
// Drawer (full height), desktop → right Sheet (480 px). Handles generating,
// error, active QuizQuestionCard and the QuizReportCard transition. Closing
// mid-quiz (X, Esc, overlay, swipe) asks to confirm via ConfirmDialog.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { motion } from 'motion/react'
import { RefreshCwIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import type { Quiz } from '@shared/types'
import { Mascot } from '@/components/brand/Mascot'
import type { MascotMood } from '@/components/brand/Mascot'
import { Button } from '@/components/ui/button'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { copy } from '@/copy'
import { ConfirmDialog } from '@/features/settings/ConfirmDialog'
import { useIsMobile } from '@/hooks/use-mobile'
import { spring, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'
import { QuizQuestionCard } from './QuizQuestionCard'
import { QuizReportCard, formatQuizScore } from './QuizReportCard'
import { useQuizRun } from './useQuizRun'
import type { QuizRunSummary } from './useQuizRun'

export type QuizSheetPhase = 'loading' | 'error' | 'ready'

export type QuizLoadingViewProps = {
  onCancel?: () => void
  className?: string
}

/** Mascot `thinking` + rotating quiz-generation lines (docs/copy-deck Loading lines). */
export function QuizLoadingView({ onCancel, className }: QuizLoadingViewProps) {
  const copyTone = useSettings((state) => state.copyTone)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const timer = window.setInterval(() => setTick((value) => value + 1), 2200)
    return () => window.clearInterval(timer)
  }, [])

  const lines = copy.empty.loading.quizGeneration
  const line = copyTone === 'seedha' ? lines[0] : (lines[tick % lines.length] ?? lines[0])

  return (
    <div
      data-slot="quiz-loading"
      className={cn(
        'flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 py-10 text-center',
        className,
      )}
    >
      <Mascot mood="thinking" size="xl" decorative />
      <p
        role="status"
        aria-live="polite"
        className="shimmer min-w-0 max-w-xs text-base font-medium text-foreground wrap-break-word"
      >
        {line}
      </p>
      {onCancel ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 px-4"
          onClick={onCancel}
        >
          {copy.quiz.cancelLoading}
        </Button>
      ) : null}
    </div>
  )
}

type QuizPanelHeaderProps = {
  title: string
  subtitle?: string
  scoreLabel?: string
  scoreAria?: string
  mascotMood: MascotMood
  onClose: () => void
}

function QuizPanelHeader({
  title,
  subtitle,
  scoreLabel,
  scoreAria,
  mascotMood,
  onClose,
}: QuizPanelHeaderProps) {
  const { reduced } = useMotionPrefs()

  return (
    <div
      data-slot="quiz-sheet-header"
      className="flex shrink-0 items-start gap-2 border-b border-border px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3"
    >
      <Mascot mood={mascotMood} size="lg" decorative />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex min-w-0 items-center gap-2">
          <h2
            className="min-w-0 flex-1 truncate font-display text-base leading-tight text-foreground sm:text-lg"
            title={title}
          >
            {title}
          </h2>
          {scoreLabel ? (
            <motion.span
              key={scoreLabel}
              aria-label={scoreAria}
              initial={reduced ? false : { scale: 1.15 }}
              animate={{ scale: 1 }}
              transition={spring.bouncy}
              className="shrink-0 rounded-full border border-border bg-background px-2 py-0.5 font-mono text-xs text-muted-foreground tabular-nums"
            >
              {scoreLabel}
            </motion.span>
          ) : null}
        </div>
        {subtitle ? (
          <p className="min-w-0 truncate font-hand text-xs text-muted-foreground">
            {subtitle}
          </p>
        ) : null}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon-lg"
        className="size-11 shrink-0"
        aria-label={copy.common.close}
        onClick={onClose}
      >
        <XIcon aria-hidden="true" />
      </Button>
    </div>
  )
}

type QuizRunnerProps = {
  quiz: Quiz
  onCompleted: (summary: QuizRunSummary) => void | Promise<void>
  onDoneChange: (done: boolean) => void
  onAnotherRound: () => void
  onReExplain?: (message: string) => void
  onClose: () => void
}

function QuizRunner({
  quiz,
  onCompleted,
  onDoneChange,
  onAnotherRound,
  onReExplain,
  onClose,
}: QuizRunnerProps) {
  const run = useQuizRun(quiz)
  const reportedRef = useRef(false)

  useEffect(() => {
    onDoneChange(run.done)
  }, [onDoneChange, run.done])

  useEffect(() => {
    if (!run.done || reportedRef.current) return
    reportedRef.current = true
    void Promise.resolve(onCompleted(run.summary)).catch(() => undefined)
  }, [onCompleted, run.done, run.summary])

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
  const subtitle = `${copy.quiz.difficulties[quiz.difficulty]} · ${copy.quiz.countValue.replace('{count}', String(run.total))}`
  const handleReExplain = useCallback(() => {
    if (!onReExplain || run.missedConcepts.length === 0) return
    onReExplain(
      copy.quiz.reExplainPrompt.replace('{concepts}', run.missedConcepts.join(', ')),
    )
  }, [onReExplain, run.missedConcepts])

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      <QuizPanelHeader
        title={quiz.title}
        subtitle={subtitle}
        scoreLabel={scoreLabel}
        scoreAria={scoreAria}
        mascotMood={mood}
        onClose={onClose}
      />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {run.done ? (
          <div className="min-w-0 px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
            <QuizReportCard
              quiz={quiz}
              score={run.score}
              total={run.total}
              percent={run.percent}
              results={run.results}
              missedConcepts={run.missedConcepts}
              onReExplain={onReExplain ? handleReExplain : undefined}
              onAnotherRound={onAnotherRound}
            />
            <Button
              type="button"
              variant="ghost"
              className="mt-3 min-h-11 w-full"
              onClick={onClose}
            >
              {copy.quiz.finishButton}
            </Button>
          </div>
        ) : question && currentRun ? (
          <div className="flex min-h-full min-w-0 flex-col px-4 pt-4 pb-0">
            <QuizQuestionCard
              key={question.id}
              question={question}
              index={run.index}
              total={run.total}
              run={currentRun}
              onPick={run.pick}
              onHint={run.hint}
              onNext={run.next}
              autoFocus
              className="flex-1"
            />
          </div>
        ) : null}
      </div>
    </div>
  )
}

export type QuizSheetProps = {
  open: boolean
  phase: QuizSheetPhase
  quiz: Quiz | null
  errorMessage?: string | null
  /** Closes the flow without touching loading requests (launcher resets state). */
  onClose: () => void
  /** Aborts the in-flight generation (X on loading / cancel button / swipe). */
  onCancelLoading: () => void
  onRetry: () => void
  onAnotherRound: () => void
  onReExplain?: (message: string) => void
  onCompleted: (summary: QuizRunSummary) => void | Promise<void>
}

export function QuizSheet({
  open,
  phase,
  quiz,
  errorMessage,
  onClose,
  onCancelLoading,
  onRetry,
  onAnotherRound,
  onReExplain,
  onCompleted,
}: QuizSheetProps) {
  const isMobile = useIsMobile()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [doneQuizId, setDoneQuizId] = useState<string | null>(null)

  const midQuiz =
    open && phase === 'ready' && quiz !== null && doneQuizId !== quiz.id

  const requestClose = useCallback(() => {
    if (midQuiz) {
      setConfirmOpen(true)
      return
    }
    if (phase === 'loading') {
      onCancelLoading()
      return
    }
    onClose()
  }, [midQuiz, onCancelLoading, onClose, phase])

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!next) requestClose()
    },
    [requestClose],
  )

  const handleDoneChange = useCallback(
    (done: boolean) => {
      if (done && quiz) setDoneQuizId(quiz.id)
    },
    [quiz],
  )

  const panel = (
    <div
      data-slot="quiz-sheet"
      className="flex h-full min-h-0 min-w-0 flex-col bg-popover text-popover-foreground"
    >
      {phase === 'loading' ? (
        <>
          <QuizPanelHeader
            title={copy.quiz.loadingTitle}
            mascotMood="thinking"
            onClose={requestClose}
          />
          <QuizLoadingView onCancel={onCancelLoading} />
        </>
      ) : phase === 'error' ? (
        <>
          <QuizPanelHeader
            title={copy.quiz.generateErrorTitle}
            mascotMood="shocked"
            onClose={requestClose}
          />
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 py-10 text-center">
            <Mascot mood="shocked" size="xl" decorative />
            <p
              role="alert"
              className="min-w-0 max-w-xs text-sm leading-relaxed text-muted-foreground wrap-break-word"
            >
              {errorMessage ?? copy.quiz.errorFallback}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" className="min-h-11 px-4" onClick={onRetry}>
                <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
                {copy.errors.retry}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 px-4"
                onClick={onClose}
              >
                {copy.quiz.cancel}
              </Button>
            </div>
          </div>
        </>
      ) : quiz ? (
        <QuizRunner
          key={quiz.id}
          quiz={quiz}
          onCompleted={onCompleted}
          onDoneChange={handleDoneChange}
          onAnotherRound={onAnotherRound}
          onReExplain={onReExplain}
          onClose={requestClose}
        />
      ) : null}
    </div>
  )

  const confirmDialog = (
    <ConfirmDialog
      open={confirmOpen}
      onOpenChange={setConfirmOpen}
      title={copy.quiz.closeConfirmTitle}
      description={copy.quiz.closeConfirm}
      confirmLabel={copy.quiz.closeConfirmYes}
      cancelLabel={copy.quiz.closeConfirmNo}
      onConfirm={() => {
        setConfirmOpen(false)
        onClose()
      }}
    />
  )

  if (isMobile) {
    const contentStyle = { height: '100dvh', maxHeight: '100dvh' } as CSSProperties
    return (
      <>
        <Drawer
          open={open}
          onOpenChange={handleOpenChange}
          showSwipeHandle
          swipeDirection="down"
        >
          <DrawerContent style={contentStyle} className="h-dvh max-h-dvh">
            <DrawerHeader className="sr-only">
              <DrawerTitle>{copy.quiz.launcherTitle}</DrawerTitle>
              <DrawerDescription>{copy.quiz.sheetDescription}</DrawerDescription>
            </DrawerHeader>
            {panel}
          </DrawerContent>
        </Drawer>
        {confirmDialog}
      </>
    )
  }

  return (
    <>
      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="flex h-dvh w-full flex-col gap-0 p-0 data-[side=right]:sm:max-w-[480px]"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>{copy.quiz.launcherTitle}</SheetTitle>
            <SheetDescription>{copy.quiz.sheetDescription}</SheetDescription>
          </SheetHeader>
          {panel}
        </SheetContent>
      </Sheet>
      {confirmDialog}
    </>
  )
}

export default QuizSheet
