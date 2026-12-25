// "Pehle intro" as an admission interview with NiNi: full-screen, outside the
// app shell on `/welcome`; also rendered in a Dialog (Settings › Tu) and in the
// kitchen sink via `variant`. Layout only: the state machine lives in
// `use-onboarding-draft`, the voice in `NiniHost`, progress in `AdmitCard`.
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { ArrowLeftIcon, ArrowRightIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'
import { BUILT_IN_PERSONAS } from '@shared/personas'
import type { PersonaConfig, Soul } from '@shared/types'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import {
  Questionnaire,
  QuestionnaireItem,
  QuestionnaireProgress,
} from '@/components/ui/questionnaire'
import { Spinner } from '@/components/ui/spinner'
import { Toggle } from '@/components/ui/toggle'
import { copy, pickLine } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'
import { duration, ease, spring, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'
import type { MascotMood } from '@/components/brand/Mascot'
import type { OnboardingStepId } from '../onboarding-steps'
import { AdmitCard, AdmitRibbon } from './AdmitCard'
import { OnboardingFinale } from './Finale'
import { NiniHost } from './NiniHost'
import type { NiniAsideTone } from './NiniHost'
import { ResumeHint } from './ResumeHint'
import { BuddyStep } from './steps/BuddyStep'
import { GoalStep } from './steps/GoalStep'
import { InterestsStep } from './steps/InterestsStep'
import { NameStep } from './steps/NameStep'
import { ScaryStep } from './steps/ScaryStep'
import { StageStep } from './steps/StageStep'
import { StrongStep } from './steps/StrongStep'
import { StyleStep } from './steps/StyleStep'
import { VibeStep } from './steps/VibeStep'
import { StepErrorText } from './steps/shared'
import { reactionMood, useReaction } from './reactions'
import { useOnboardingDraft } from './use-onboarding-draft'

export type OnboardingVariant = 'page' | 'dialog' | 'embedded'

export type OnboardingFlowProps<Result = void> = {
  /** Resume defaults (Settings › Tu "Intro dobara de"). */
  initial?: Soul
  /** Focus the first field on mount (desktop keyboard-first). Off inside a Dialog so its focus trap owns initial focus. */
  autoFocusFirst?: boolean
  /** `page`: full-screen `/welcome`. `dialog`: Settings overlay. `embedded`: kitchen sink box. */
  variant?: OnboardingVariant
  /** Characters offered in the buddy step; defaults to the six built-ins. */
  personas?: readonly PersonaConfig[]
  onDone: (soul: Soul, personaId: string) => Result | Promise<Result>
  /** Called after the ADMITTED ceremony; navigate or close the dialog here. */
  onFinished?: (result: Result) => void
  onSkip: () => void
  /**
   * Opt-in skip affordance for embedded samples only. Defaults to false:
   * onboarding is mandatory on `/welcome`, so the "Baad mein" escape hatch
   * and its confirmation dialogs are not rendered.
   */
  allowSkip?: boolean
}

const STEP_MOOD: Record<OnboardingStepId, MascotMood> = {
  name: 'curious',
  stage: 'thinking',
  scary: 'shocked',
  strong: 'smug',
  interests: 'curious',
  style: 'thinking',
  vibe: 'smug',
  goal: 'thinking',
  buddy: 'celebrating',
}

// Step panels slide within the 360 ms enter budget and exit at about 60% of
// it; reduced motion swaps to a short opacity fade.
const STEP_VARIANTS: Variants = {
  enter: (direction: number) => ({ x: 28 * direction, opacity: 0 }),
  center: {
    x: 0,
    opacity: 1,
    transition: { duration: duration.slow, ease: ease.out },
  },
  exit: (direction: number) => ({
    x: -20 * direction,
    opacity: 0,
    transition: { duration: duration.base, ease: ease.out },
  }),
}

const REDUCED_STEP_VARIANTS: Variants = {
  enter: { opacity: 0 },
  center: { opacity: 1, transition: { duration: duration.fast, ease: ease.out } },
  exit: { opacity: 0, transition: { duration: duration.fast, ease: ease.out } },
}

/** Intro top-bar chip: binds to the existing `settings.copyTone`, no new key. */
function SeedhaToggle({ disabled }: { disabled?: boolean }) {
  const copyTone = useSettings((state) => state.copyTone)
  const setSettings = useSettings((state) => state.set)

  const handlePressedChange = (pressed: boolean) => {
    const next = pressed ? 'seedha' : 'masti'
    if (next === copyTone) return
    setSettings({ copyTone: next })
    toast(
      pickLine(
        next === 'seedha'
          ? copy.onboarding.experience.seedhaOn
          : copy.onboarding.experience.seedhaOff,
        `onboarding-seedha:${next}`,
      ),
    )
  }

  return (
    <Toggle
      type="button"
      data-slot="seedha-toggle"
      pressed={copyTone === 'seedha'}
      onPressedChange={handlePressedChange}
      disabled={disabled}
      aria-label={copy.onboarding.experience.seedhaAria}
      className={cn(
        'h-auto min-h-11 min-w-0 shrink-0 rounded-md border-2 border-foreground/80 px-2.5 font-hand text-sm font-bold whitespace-nowrap text-foreground shadow-ink',
        'hover:bg-muted/50 aria-pressed:border-primary aria-pressed:bg-hl-1 aria-pressed:text-hl-ink',
        'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring',
        'motion-reduce:transition-none',
      )}
    >
      {copy.onboarding.experience.seedha}
    </Toggle>
  )
}

export function OnboardingFlow<Result = void>({
  initial,
  autoFocusFirst = true,
  variant = 'page',
  personas = BUILT_IN_PERSONAS,
  onDone,
  onFinished,
  onSkip,
  allowSkip = false,
}: OnboardingFlowProps<Result>) {
  const { reduced } = useMotionPrefs()
  const copyTone = useSettings((state) => state.copyTone)
  const isMobile = useIsMobile()
  const page = variant === 'page'
  const short = variant === 'dialog'
  const ceremonyMs = short ? (reduced ? 500 : 800) : reduced ? 600 : 1400
  const [shareOpen, setShareOpen] = useState(false)
  const shareOpenRef = useRef(false)
  const pendingFinishRef = useRef<{ result: Result } | null>(null)
  const finishTimerRef = useRef<number | null>(null)
  const onFinishedRef = useRef(onFinished)

  useEffect(() => {
    onFinishedRef.current = onFinished
  })

  // Keep the ceremony mounted while ShareCardDialog is open; finish right
  // after the share dialog closes (focus returns before navigation/close).
  const finishAfterShare = useCallback((result: Result) => {
    if (shareOpenRef.current) {
      pendingFinishRef.current = { result }
      return
    }
    onFinishedRef.current?.(result)
  }, [])

  const handleShareOpenChange = useCallback((open: boolean) => {
    shareOpenRef.current = open
    setShareOpen(open)
    if (open) {
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current)
        finishTimerRef.current = null
      }
      return
    }
    if (finishTimerRef.current !== null || !pendingFinishRef.current) return
    finishTimerRef.current = window.setTimeout(() => {
      finishTimerRef.current = null
      if (shareOpenRef.current) return
      const pending = pendingFinishRef.current
      pendingFinishRef.current = null
      if (pending) onFinishedRef.current?.(pending.result)
    }, duration.fast * 1000)
  }, [])

  useEffect(
    () => () => {
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current)
        finishTimerRef.current = null
      }
    },
    [],
  )

  const api = useOnboardingDraft<Result>({
    initial,
    resume: page,
    ceremonyMs,
    onDone,
    onFinished: finishAfterShare,
    onSkip,
  })
  const {
    step,
    stepIndex,
    total,
    direction,
    draft,
    error,
    phase,
    pick,
    restored,
    update,
    toggle,
    addCustom,
    next,
    back,
    scheduleNext,
    goTo,
    releaseTransition,
    skip,
    continueNow,
  } = api

  const baseId = useId()
  const titleId = `${baseId}-${step.id}`
  const rootRef = useRef<HTMLDivElement>(null)
  const skipBtnRef = useRef<HTMLButtonElement>(null)
  const cancelBtnRef = useRef<HTMLButtonElement>(null)
  const ribbonBtnRef = useRef<HTMLButtonElement>(null)
  const confirmedSkipRef = useRef(false)
  const pendingJumpRef = useRef(false)
  const [skipOpen, setSkipOpen] = useState(false)
  const [cardOpen, setCardOpen] = useState(false)
  const [nudging, setNudging] = useState(false)
  const [wiggle, setWiggle] = useState(0)
  const [visited, setVisited] = useState<ReadonlySet<OnboardingStepId>>(() => new Set())
  const [showResumeHint, setShowResumeHint] = useState(restored)
  const roastRef = useRef(draft.roastLevel)

  // A restored draft gets one small sticky hint above the host, then it hides.
  useEffect(() => {
    if (!restored) return
    const timeout = window.setTimeout(() => setShowResumeHint(false), 4000)
    return () => window.clearTimeout(timeout)
  }, [restored])

  const isLast = stepIndex >= total - 1
  const editing = phase === 'editing'
  const busy = !editing
  const showFinale = phase === 'celebrating' || phase === 'done'

  const singleChoice =
    step.kind === 'stage' || step.kind === 'style' || step.kind === 'vibe' || step.kind === 'buddy'

  const questionnaireItems = useMemo(() => {
    const values =
      step.kind === 'stage'
        ? step.options.map((option) => option.value)
        : step.kind === 'style'
          ? step.options.map((option) => option.value)
          : step.kind === 'vibe'
            ? step.hinglishOptions.map((option) => option.value)
            : step.kind === 'buddy'
              ? BUILT_IN_PERSONAS.map((persona) => persona.id)
              : null
    return [
      {
        name: step.id,
        required: false,
        ...(values ? { choices: values.map((value) => ({ value })) } : {}),
      },
    ]
  }, [step])

  // A new validation error flashes NiNi as shocked for a moment.
  useEffect(() => {
    if (!error || error.field === 'general') {
      setNudging(false)
      return
    }
    setNudging(true)
    const timeout = window.setTimeout(() => setNudging(false), 1200)
    return () => window.clearTimeout(timeout)
  }, [error])

  const handleTrickDone = useCallback((id: OnboardingStepId) => {
    setVisited((previous) => {
      if (previous.has(id)) return previous
      const next = new Set(previous)
      next.add(id)
      return next
    })
  }, [])
  const playTrick = !visited.has(step.id)

  // Roast slider landing on level 5 wiggles NiNi's bubble once.
  useEffect(() => {
    if (
      pick?.stepId === 'vibe' &&
      pick.value === 'roast' &&
      draft.roastLevel === 5 &&
      roastRef.current !== 5
    ) {
      setWiggle((value) => value + 1)
    }
    roastRef.current = draft.roastLevel
  }, [pick, draft.roastLevel])

  const reaction = useReaction(step.id, draft, pick)
  const reactionPick = pick?.stepId === step.id ? (pick.value === '' ? null : pick.value) : null
  const baseMood = STEP_MOOD[step.id]
  const mood: MascotMood =
    phase === 'saving'
      ? 'creating'
      : error?.field === 'general'
        ? 'sad'
        : nudging
          ? 'shocked'
          : error
            ? baseMood
            : reaction && pick?.stepId === step.id
              ? reactionMood(step.id, draft, reactionPick, baseMood)
              : baseMood
  const errorNudge = error ? (copyTone === 'seedha' ? error.nudge.seedha : error.nudge.masti) : null
  const asideTone: NiniAsideTone = error ? 'nudge' : reaction ? 'reaction' : 'aside'
  const aside = errorNudge ?? reaction ?? null

  const progressValue = copy.onboarding.progressValue
    .replace('{current}', String(stepIndex + 1))
    .replace('{total}', String(total))
  const progressFraction = (stepIndex + 1) / total
  const stepLabel = copy.onboarding.stepLabel
    .replace('{current}', String(stepIndex + 1))
    .replace('{total}', String(total))
  const goalEmpty = step.id === 'goal' && !draft.examGoal.trim() && !draft.examDate
  const nextLabel = isLast
    ? copy.onboarding.finish
    : goalEmpty
      ? copy.onboarding.skipGoal
      : copy.onboarding.next

  // Move focus into the new step: first control on desktop, heading on touch.
  const focusStep = useCallback(() => {
    const fine = typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches
    if (fine) {
      const zone = rootRef.current?.querySelector<HTMLElement>(
        `[data-slot="answer-zone"][data-step-id="${step.id}"]`,
      )
      const target = zone?.querySelector<HTMLElement>(
        'input:not([type="hidden"]):not([disabled]), button:not([disabled])',
      )
      target?.focus({ preventScroll: true })
      return
    }
    document.getElementById(titleId)?.focus({ preventScroll: true })
  }, [step.id, titleId])

  const mountedOnceRef = useRef(false)
  useEffect(() => {
    if (!mountedOnceRef.current) {
      mountedOnceRef.current = true
      return
    }
    if (!editing) return
    const raf = window.requestAnimationFrame(() => focusStep())
    return () => window.cancelAnimationFrame(raf)
  }, [stepIndex, editing, focusStep])

  useEffect(() => {
    if (!autoFocusFirst) return
    if (typeof window === 'undefined' || !window.matchMedia?.('(pointer: fine)').matches) return
    focusStep()
    // Only on mount; later steps use the effect above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const openSkip = useCallback(() => {
    if (!allowSkip || phase !== 'editing') return
    confirmedSkipRef.current = false
    setSkipOpen(true)
  }, [allowSkip, phase])

  const closeSkip = useCallback(() => {
    setSkipOpen(false)
  }, [])

  const confirmSkip = useCallback(() => {
    confirmedSkipRef.current = true
    setSkipOpen(false)
    skip()
  }, [skip])

  const handleSkipFinalFocus = useCallback(
    () => (confirmedSkipRef.current ? false : skipBtnRef.current),
    [],
  )

  const jumpFromCard = useCallback(
    (index: number) => {
      if (index === stepIndex || phase !== 'editing') {
        setCardOpen(false)
        return
      }
      pendingJumpRef.current = true
      setCardOpen(false)
      goTo(index)
    },
    [goTo, phase, stepIndex],
  )

  const handleCardFinalFocus = useCallback(
    () => (pendingJumpRef.current ? false : ribbonBtnRef.current),
    [],
  )

  const stepProps = { draft, error, reduced, update, toggle, addCustom, next, scheduleNext }

  const renderStep = () => {
    switch (step.kind) {
      case 'name':
        return <NameStep step={step} {...stepProps} />
      case 'stage':
        return <StageStep step={step} {...stepProps} />
      case 'scary':
        return <ScaryStep step={step} {...stepProps} />
      case 'strong':
        return <StrongStep step={step} {...stepProps} />
      case 'interests':
        return <InterestsStep step={step} {...stepProps} />
      case 'style':
        return <StyleStep step={step} {...stepProps} />
      case 'vibe':
        return <VibeStep step={step} {...stepProps} />
      case 'goal':
        return <GoalStep step={step} {...stepProps} />
      case 'buddy':
        return <BuddyStep step={step} {...stepProps} personas={personas} />
    }
  }

  const skipConfirmDrawer = (
    <Drawer
      open={skipOpen}
      onOpenChange={(open) => {
        if (open) setSkipOpen(true)
        else closeSkip()
      }}
      showSwipeHandle
    >
      <DrawerContent finalFocus={handleSkipFinalFocus} initialFocus={cancelBtnRef}>
        <DrawerHeader className="min-w-0 gap-1.5 text-left">
          <DrawerTitle className="min-w-0 font-display text-lg">
            {copy.onboarding.skipConfirm.title}
          </DrawerTitle>
          <DrawerDescription className="min-w-0 text-sm wrap-break-word">
            {copy.onboarding.skipConfirm.body}
          </DrawerDescription>
        </DrawerHeader>
        <div className="flex flex-col gap-2 px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
          <Button ref={cancelBtnRef} type="button" className="min-h-11 w-full" onClick={closeSkip}>
            {copy.onboarding.skipConfirm.cancel}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full"
            onClick={confirmSkip}
          >
            {copy.onboarding.skipConfirm.confirm}
          </Button>
        </div>
      </DrawerContent>
    </Drawer>
  )

  const skipConfirmDialog = (
    <Dialog
      open={skipOpen}
      onOpenChange={(open) => {
        if (open) setSkipOpen(true)
        else closeSkip()
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-md"
        initialFocus={cancelBtnRef}
        finalFocus={handleSkipFinalFocus}
      >
        <DialogHeader className="min-w-0 gap-1.5">
          <DialogTitle className="min-w-0 font-display text-lg">
            {copy.onboarding.skipConfirm.title}
          </DialogTitle>
          <DialogDescription className="min-w-0 text-sm wrap-break-word">
            {copy.onboarding.skipConfirm.body}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" className="min-h-11" onClick={confirmSkip}>
            {copy.onboarding.skipConfirm.confirm}
          </Button>
          <Button ref={cancelBtnRef} type="button" className="min-h-11" onClick={closeSkip}>
            {copy.onboarding.skipConfirm.cancel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )

  return (
    <div
      ref={rootRef}
      data-slot="onboarding-flow"
      data-variant={variant}
      onKeyDown={(event) => {
        if (
          event.key !== 'Escape' ||
          !page ||
          !allowSkip ||
          skipOpen ||
          cardOpen ||
          phase !== 'editing'
        ) {
          return
        }
        event.preventDefault()
        // Keep the same Escape press from reaching the confirm dialog's own
        // dismiss listener (it mounts synchronously before the event finishes).
        event.stopPropagation()
        openSkip()
      }}
      className="relative flex h-full min-h-0 w-full min-w-0 flex-1 flex-col bg-background text-foreground"
    >
      {showFinale ? (
        <OnboardingFinale
          draft={draft}
          reduced={reduced}
          short={short}
          onContinue={continueNow}
          shareOpen={shareOpen}
          onShareOpenChange={handleShareOpenChange}
        />
      ) : (
        <Questionnaire
          item={step.id}
          items={questionnaireItems}
          shortcuts={singleChoice ? 'numbers' : undefined}
          onSubmit={(event) => {
            event.preventDefault()
            next()
          }}
          className="min-h-0 min-w-0 flex-1 gap-0"
        >
          <QuestionnaireItem
            name={step.id}
            multiple={
              step.kind === 'scary' || step.kind === 'strong' || step.kind === 'interests'
            }
            invalid={Boolean(error)}
            aria-labelledby={titleId}
            className="flex min-h-0 flex-1 flex-col gap-0"
          >
            <header className="shrink-0 px-4 pt-[max(env(safe-area-inset-top),0.5rem)] pb-2 sm:px-6">
              <div className="mx-auto grid w-full max-w-6xl min-w-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8">
              <div className="mx-auto flex w-full max-w-[560px] min-w-0 items-center gap-2 sm:gap-3 lg:mx-0">
                {stepIndex > 0 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    className="size-11 shrink-0"
                    aria-label={copy.onboarding.backAria}
                    disabled={busy}
                    onClick={back}
                  >
                    <ArrowLeftIcon aria-hidden="true" />
                  </Button>
                ) : (
                  <span aria-hidden="true" className="size-11 shrink-0" />
                )}

                <QuestionnaireProgress
                  aria-label={copy.onboarding.progressAria}
                  aria-valuemin={1}
                  aria-valuemax={total}
                  aria-valuenow={stepIndex + 1}
                  aria-valuetext={progressValue}
                  className="min-w-0 flex-1"
                >
                  <span aria-hidden="true" className="relative block h-2.5 w-full">
                    <span className="absolute inset-0 overflow-hidden rounded-full border border-foreground/35 bg-paper">
                      <motion.span
                        data-slot="onboarding-progress-fill"
                        className="absolute inset-0 origin-left rounded-full bg-hl-2"
                        initial={false}
                        animate={{ scaleX: progressFraction }}
                        transition={reduced ? { duration: 0 } : spring.gentle}
                      />
                      <motion.span
                        data-slot="onboarding-progress-tip"
                        className="pointer-events-none absolute inset-y-0 -left-1 w-full"
                        initial={false}
                        animate={{ x: `${progressFraction * 100}%` }}
                        transition={reduced ? { duration: 0 } : spring.gentle}
                      >
                        <span className="absolute top-1/2 left-0 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-foreground bg-hl-2" />
                      </motion.span>
                    </span>
                  </span>
                </QuestionnaireProgress>

                <span
                  aria-hidden="true"
                  className="hidden shrink-0 font-mono text-xs text-muted-foreground sm:inline"
                >
                  {stepLabel}
                </span>

                <SeedhaToggle disabled={busy} />

                {page && allowSkip ? (
                  <Button
                    ref={skipBtnRef}
                    type="button"
                    variant="ghost"
                    className="min-h-11 shrink-0 px-2.5 text-sm"
                    disabled={busy}
                    onClick={openSkip}
                  >
                    {copy.onboarding.skip}
                  </Button>
                ) : null}
              </div>
              </div>
            </header>

            <div className="mx-auto flex min-h-0 w-full max-w-6xl min-w-0 flex-1 flex-col px-4 sm:px-6">
              <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8">
                <div className="relative mx-auto flex min-h-0 w-full max-w-[600px] min-w-0 flex-col lg:mx-0 lg:max-w-none">
                  <ResumeHint visible={showResumeHint} reduced={reduced} />
                  <AnimatePresence
                    mode="popLayout"
                    initial={false}
                    custom={direction}
                    onExitComplete={releaseTransition}
                  >
                    <motion.div
                      key={step.id}
                      data-slot="step-panel"
                      data-step-id={step.id}
                      custom={direction}
                      variants={reduced ? REDUCED_STEP_VARIANTS : STEP_VARIANTS}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 [@media(max-height:500px)]:gap-1.5"
                    >
                      <NiniHost
                        stepId={step.id}
                        question={step.question}
                        questionId={titleId}
                        stepAside={step.aside}
                        aside={aside}
                        asideTone={asideTone}
                        copyTone={copyTone}
                        mood={mood}
                        reduced={reduced}
                        playTrick={playTrick}
                        onTrickDone={handleTrickDone}
                        wiggle={wiggle}
                      />

                      <AdmitRibbon
                        draft={draft}
                        activeStepIndex={stepIndex}
                        onOpen={() => setCardOpen(true)}
                        reduced={reduced}
                        buttonRef={ribbonBtnRef}
                      />

                      <div
                        data-slot="answer-zone"
                        data-step-id={step.id}
                        className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-1"
                      >
                        <div className="mx-auto w-full max-w-[560px] min-w-0 lg:mx-0">
                          {renderStep()}
                        </div>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>

                <aside className="hidden min-w-0 lg:block">
                  <AdmitCard
                    draft={draft}
                    activeStepId={step.id}
                    onJump={goTo}
                    reduced={reduced}
                    className="sticky top-6"
                  />
                </aside>
              </div>
            </div>

            <footer className="shrink-0 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:px-6">
              <div className="mx-auto w-full max-w-6xl min-w-0">
                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8">
                  <div className="mx-auto flex w-full max-w-[560px] min-w-0 flex-col gap-1.5 lg:mx-0">
                    <StepErrorText
                      error={error?.field === 'general' ? error : null}
                      className="px-1"
                    />
                    <div className="flex min-w-0 items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="hidden min-h-11 sm:inline-flex"
                        disabled={stepIndex === 0 || busy}
                        onClick={back}
                      >
                        <ArrowLeftIcon aria-hidden="true" data-icon="inline-start" />
                        {copy.common.back}
                      </Button>
                      <Button
                        type="button"
                        className="min-h-11 flex-1 px-5 sm:ml-auto sm:flex-none sm:min-w-32"
                        disabled={busy}
                        onClick={next}
                      >
                        {phase === 'saving' ? <Spinner aria-hidden="true" /> : null}
                        {phase === 'saving' ? copy.onboarding.finale.saving : nextLabel}
                        {!busy && !isLast ? (
                          <ArrowRightIcon aria-hidden="true" data-icon="inline-end" />
                        ) : null}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </footer>
          </QuestionnaireItem>
        </Questionnaire>
      )}

      {page && allowSkip ? (isMobile ? skipConfirmDrawer : skipConfirmDialog) : null}

      <Drawer
        open={cardOpen}
        onOpenChange={setCardOpen}
        onOpenChangeComplete={(open) => {
          if (!open) pendingJumpRef.current = false
        }}
        showSwipeHandle
      >
        <DrawerContent finalFocus={handleCardFinalFocus}>
          <DrawerHeader className="min-w-0 text-left">
            <div className="flex min-w-0 items-center justify-between gap-2">
              <DrawerTitle className="min-w-0 font-display text-lg">
                {copy.onboarding.admitCard.drawerTitle}
              </DrawerTitle>
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="size-11 shrink-0"
                aria-label={copy.common.close}
                onClick={() => setCardOpen(false)}
              >
                <XIcon aria-hidden="true" />
              </Button>
            </div>
          </DrawerHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)]">
            <AdmitCard
              draft={draft}
              activeStepId={step.id}
              onJump={jumpFromCard}
              reduced={reduced}
            />
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  )
}
