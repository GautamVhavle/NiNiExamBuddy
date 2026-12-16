// src/features/soul/OnboardingFlow.tsx, "Pehle intro" (docs/ai-elements.md §4.10,
// docs/design-system.md §7 First run). Built on the controlled Questionnaire
// with animated items, Card composition, explicit Baad mein skip and Resume
// defaults from `initial` (reused by Settings › Tu "Intro dobara de").
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { ArrowLeftIcon, ArrowRightIcon, LockIcon, PlusIcon } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { LIMITS } from '@shared/limits'
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '@shared/personas'
import type { Soul } from '@shared/types'
import { RuledSheet } from '@/components/brand/RuledSheet'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { Mascot } from '@/components/brand/Mascot'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from '@/components/ui/field'
import { Message, MessageAvatar, MessageContent } from '@/components/ui/message'
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireError,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireProgress,
  QuestionnaireSkip,
  QuestionnaireTitle,
} from '@/components/ui/questionnaire'
import { Slider } from '@/components/ui/slider'
import { Spinner } from '@/components/ui/spinner'
import { copy } from '@/copy'
import { fireConfetti, themeConfettiColors } from '@/lib/confetti'
import { haptic, presets, spring, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'
import {
  ADDRESS_OPTIONS,
  buildSoulFromDraft,
  clampRoastLevel,
  createOnboardingDraft,
  HINGLISH_OPTIONS,
  ONBOARDING_STEP_COUNT,
  ONBOARDING_STEPS,
  STAGE_OPTIONS,
  STYLE_OPTIONS,
  subjectsForStage,
} from './onboarding-steps'
import type { ListKey, OnboardingDraft, OnboardingStep } from './onboarding-steps'

export type OnboardingFlowProps = {
  /** Resume defaults (Settings › Tu "Intro dobara de"). */
  initial?: Soul
  /** Focus the first field on mount (desktop keyboard-first). Off inside a Dialog so its focus trap owns initial focus. */
  autoFocusFirst?: boolean
  onDone: (soul: Soul, personaId: string) => void | Promise<void>
  onSkip: () => void
}

const CHIP_CHOICE_CLASS = cn(
  'min-h-11 items-center rounded-md border-2 border-foreground/80 bg-background px-3 py-2 text-sm font-medium text-foreground shadow-ink',
  'hover:bg-muted/50 data-checked:border-primary data-checked:bg-hl-1 data-checked:text-hl-ink',
  'dark:data-checked:border-primary dark:data-checked:bg-hl-1 dark:data-checked:text-hl-ink',
  '[&_[data-slot=questionnaire-choice-indicator]]:hidden',
)

const CARD_CHOICE_CLASS = cn(
  'min-h-11 items-start rounded-lg border-2 border-foreground/80 bg-card p-3 text-left text-foreground shadow-ink',
  'hover:bg-muted/40 data-checked:border-primary data-checked:bg-hl-1/40',
  '[&_[data-slot=questionnaire-choice-indicator]]:hidden',
)

const INPUT_CLASS = 'min-h-11 sm:min-h-11'

const POP_ITEM: Variants = {
  hidden: { opacity: 0, scale: 0.9 },
  visible: (index: number) => ({
    opacity: 1,
    scale: 1,
    transition: { ...spring.snappy, delay: Math.min(index, 5) * 0.03 },
  }),
}

const CONFETTI_Z = 80 // mirrors the z-confetti token (design-system §2)

function fireFinishConfetti(): void {
  try {
    const colors = themeConfettiColors()
    void fireConfetti({
      particleCount: 32,
      spread: 55,
      startVelocity: 22,
      ticks: 110,
      scalar: 0.7,
      gravity: 0.9,
      origin: { x: 0.5, y: 0.68 },
      colors: colors.length > 0 ? colors : undefined,
      zIndex: CONFETTI_Z,
    })
  } catch {
    // Confetti is a nicety; it must never block finishing the intro.
  }
}


function customInputTooLong(): string {
  return copy.onboarding.errors.customTooLong.replace(
    '{max}',
    String(LIMITS.soul.examGoal),
  )
}

function CustomAddRow({
  value,
  placeholder,
  ariaLabel,
  addLabel,
  onChange,
  onAdd,
}: {
  value: string
  placeholder: string
  ariaLabel: string
  addLabel: string
  onChange: (value: string) => void
  onAdd: () => void
}) {
  return (
    <div className="flex min-w-0 items-stretch gap-2">
      <QuestionnaireInput
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          event.stopPropagation()
          onAdd()
        }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        maxLength={LIMITS.soul.examGoal}
        className={cn(INPUT_CLASS, 'min-w-0 flex-1')}
      />
      <Button
        type="button"
        variant="outline"
        className="min-h-11 shrink-0 gap-1 px-3"
        onClick={onAdd}
      >
        <PlusIcon aria-hidden="true" data-icon="inline-start" />
        {addLabel}
      </Button>
    </div>
  )
}

function Chip({
  value,
  checked,
  onChange,
  children,
  className,
}: {
  value: string
  checked: boolean
  onChange: () => void
  children: ReactNode
  className?: string
}) {
  return (
    <QuestionnaireChoice
      value={value}
      checked={checked}
      onChange={onChange}
      className={cn(CHIP_CHOICE_CLASS, className)}
    >
      {children}
    </QuestionnaireChoice>
  )
}

function PopIn({
  index,
  reduced,
  children,
  className,
}: {
  index: number
  reduced: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <motion.div
      variants={POP_ITEM}
      custom={index}
      initial={reduced ? false : 'hidden'}
      animate="visible"
      className={cn('min-w-0', className)}
    >
      {children}
    </motion.div>
  )
}

function echoForStep(step: OnboardingStep, draft: OnboardingDraft): string {
  switch (step.kind) {
    case 'name':
      return draft.name.trim()
    case 'address':
      return draft.addressAs
        ? (ADDRESS_OPTIONS.find((option) => option.value === draft.addressAs)?.label ?? '')
        : ''
    case 'stage':
      return draft.stage
        ? (STAGE_OPTIONS.find((option) => option.value === draft.stage)?.label ?? '')
        : ''
    case 'subjects': {
      const parts: string[] = []
      if (draft.scarySubjects.length > 0) {
        parts.push(
          copy.onboarding.echo.scary.replace('{value}', draft.scarySubjects.join(', ')),
        )
      }
      if (draft.strongSubjects.length > 0) {
        parts.push(
          copy.onboarding.echo.strong.replace('{value}', draft.strongSubjects.join(', ')),
        )
      }
      return parts.join(' · ')
    }
    case 'interests':
      return draft.interests.join(', ')
    case 'style':
      return draft.learnStyle
        ? (STYLE_OPTIONS.find((option) => option.value === draft.learnStyle)?.label ?? '')
        : ''
    case 'language': {
      const mix = HINGLISH_OPTIONS.find((option) => option.value === draft.hinglish)?.label ?? ''
      return `${mix} · ${copy.onboarding.echo.roast.replace('{level}', String(draft.roastLevel))}`
    }
    case 'goal': {
      const goal = draft.examGoal.trim()
      if (!goal && !draft.examDate) return copy.onboarding.echo.goalEmpty
      const value = [goal, draft.examDate].filter((part) => part.length > 0).join(' · ')
      return copy.onboarding.echo.goal.replace('{value}', value)
    }
    case 'buddy':
      return ''
  }
}

export function OnboardingFlow({
  initial,
  autoFocusFirst = true,
  onDone,
  onSkip,
}: OnboardingFlowProps) {
  const { reduced } = useMotionPrefs()
  const [defaultPersonaId] = useState(() => {
    const saved = useSettings.getState().defaultPersonaId
    return BUILT_IN_PERSONAS.some((persona) => persona.id === saved)
      ? saved
      : DEFAULT_PERSONA_ID
  })

  const [draft, setDraft] = useState<OnboardingDraft>(() =>
    createOnboardingDraft(initial, defaultPersonaId),
  )
  const [stepIndex, setStepIndex] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [custom, setCustom] = useState({ scary: '', strong: '', interests: '' })

  const mountedRef = useRef(true)
  const contentRef = useRef<HTMLDivElement>(null)
  const echoRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const goalId = useId()
  const monthId = useId()

  const step = ONBOARDING_STEPS[stepIndex] ?? ONBOARDING_STEPS[0]
  if (!step) throw new Error('ONBOARDING_STEPS is empty')

  const isLast = stepIndex >= ONBOARDING_STEP_COUNT - 1
  const questionnaireItems = useMemo(
    () => [{ name: step.id, required: false }],
    [step.id],
  )

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const updateDraft = useCallback((patch: Partial<OnboardingDraft>) => {
    setDraft((previous) => ({ ...previous, ...patch }))
    setError(null)
  }, [])

  const toggleListValue = useCallback(
    (key: ListKey, value: string): boolean => {
      if (draft[key].includes(value)) {
        updateDraft({ [key]: draft[key].filter((item) => item !== value) })
        return true
      }
      if (draft[key].length >= LIMITS.soul.listItems) {
        setError(
          copy.onboarding.errors.listMax.replace('{max}', String(LIMITS.soul.listItems)),
        )
        return false
      }
      updateDraft({ [key]: [...draft[key], value] })
      return true
    },
    [draft, updateDraft],
  )

  const addCustom = useCallback(
    (key: ListKey, inputKey: 'scary' | 'strong' | 'interests', baseOptions: readonly string[]) => {
      const raw = custom[inputKey]
      const value = raw.trim().replace(/\s+/g, ' ')
      if (!value) return
      if (value.length > LIMITS.soul.examGoal) {
        setError(customInputTooLong())
        return
      }
      const existing =
        draft[key].find((item) => item.toLowerCase() === value.toLowerCase()) ??
        baseOptions.find((item) => item.toLowerCase() === value.toLowerCase())
      const nextValue = existing ?? value
      if (draft[key].includes(nextValue)) {
        setCustom((previous) => ({ ...previous, [inputKey]: '' }))
        return
      }
      if (toggleListValue(key, nextValue)) {
        setCustom((previous) => ({ ...previous, [inputKey]: '' }))
      }
    },
    [custom, draft, toggleListValue],
  )

  const goNext = useCallback(() => {
    if (submitting) return
    const message = step.validate(draft)
    if (message) {
      setError(message)
      return
    }
    setError(null)
    if (isLast) {
      const soul = buildSoulFromDraft(draft)
      const personaId = draft.personaId
      setSubmitting(true)
      // Celebrate only once the save actually landed: a failed save keeps the
      // learner on this step with an inline error so "Shuru karo" retries it.
      void (async () => {
        try {
          await onDone(soul, personaId)
          haptic('success')
          if (!reduced) fireFinishConfetti()
          toast(copy.onboarding.done)
        } catch {
          if (mountedRef.current) setError(copy.onboarding.errors.saveFailed)
        } finally {
          if (mountedRef.current) setSubmitting(false)
        }
      })()
      return
    }
    haptic('tap')
    setStepIndex((index) => Math.min(ONBOARDING_STEP_COUNT - 1, index + 1))
  }, [draft, isLast, onDone, reduced, step, submitting])

  const goBack = useCallback(() => {
    if (submitting || stepIndex === 0) return
    setError(null)
    haptic('tap')
    setStepIndex((index) => Math.max(0, index - 1))
  }, [stepIndex, submitting])

  // Keyboard-first desktop gets the name input focused on landing (touch
  // devices keep focus off inputs so the soft keyboard doesn't pop on load).
  useEffect(() => {
    if (!autoFocusFirst) return
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    if (!window.matchMedia('(pointer: fine)').matches) return
    const container = contentRef.current
    const target = container?.querySelector<HTMLElement>(
      'input:not([type="hidden"]):not([disabled]), button:not([disabled])',
    )
    target?.focus({ preventScroll: true })
  }, [autoFocusFirst])

  // Move keyboard focus into the new step and reset its scroll position.
  useEffect(() => {
    if (stepIndex === 0) return
    const container = contentRef.current
    if (!container) return
    const scroller = container.closest<HTMLElement>('[data-slot="card-content"]')
    scroller?.scrollTo({ top: 0 })
    const target = container.querySelector<HTMLElement>(
      'input:not([type="hidden"]):not([disabled]), button:not([disabled])',
    )
    target?.focus({ preventScroll: true })
  }, [stepIndex])

  // Keep the newest sticky echo visible in the horizontal strip.
  useEffect(() => {
    const strip = echoRef.current
    if (!strip) return
    strip.scrollLeft = strip.scrollWidth
  }, [stepIndex])

  const echoes = useMemo(() => {
    const notes: string[] = []
    for (let index = 0; index < stepIndex; index += 1) {
      const previous = ONBOARDING_STEPS[index]
      if (!previous) continue
      const note = echoForStep(previous, draft)
      if (note) notes.push(note)
    }
    return notes
  }, [draft, stepIndex])

  const stepLabel = copy.onboarding.stepLabel
    .replace('{current}', String(stepIndex + 1))
    .replace('{total}', String(ONBOARDING_STEP_COUNT))
  const progressValue = copy.onboarding.progressValue
    .replace('{current}', String(stepIndex + 1))
    .replace('{total}', String(ONBOARDING_STEP_COUNT))

  const renderStepContent = () => {
    switch (step.kind) {
      case 'name':
        return (
          <div className="flex min-w-0 flex-col gap-4">
            <QuestionnaireChoices>
              <QuestionnaireInput
                value={draft.name}
                onChange={(event) =>
                  updateDraft({ name: event.target.value.slice(0, step.maxLength) })
                }
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return
                  event.preventDefault()
                  goNext()
                }}
                placeholder={step.placeholder}
                aria-label={step.title}
                maxLength={step.maxLength}
                autoComplete="nickname"
                className={cn(INPUT_CLASS, 'text-base')}
              />
            </QuestionnaireChoices>
            <p className="min-w-0 text-xs text-muted-foreground">{step.helper}</p>
            <p className="flex min-w-0 items-start gap-2 rounded-md border border-border bg-muted/50 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
              <LockIcon
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-primary"
              />
              <span className="min-w-0 wrap-break-word">{step.privacy}</span>
            </p>
          </div>
        )

      case 'address':
        return (
          <QuestionnaireChoices className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {step.options.map((option, index) => (
              <PopIn key={option.value} index={index} reduced={reduced} className="h-full">
                <Chip
                  value={option.value}
                  checked={draft.addressAs === option.value}
                  onChange={() => updateDraft({ addressAs: option.value })}
                  className="h-full w-full items-start py-2.5"
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-semibold">{option.label}</span>
                    <span className="text-xs leading-snug font-normal opacity-75">
                      {option.description}
                    </span>
                  </span>
                </Chip>
              </PopIn>
            ))}
          </QuestionnaireChoices>
        )

      case 'stage':
        return (
          <QuestionnaireChoices className="grid grid-cols-2 gap-2">
            {step.options.map((option, index) => (
              <PopIn key={option.value} index={index} reduced={reduced} className="h-full">
                <Chip
                  value={option.value}
                  checked={draft.stage === option.value}
                  onChange={() => updateDraft({ stage: option.value })}
                  className="h-full w-full items-center justify-start text-left"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span aria-hidden="true" className="shrink-0 text-base">
                      {option.emoji}
                    </span>
                    <span className="min-w-0 text-sm leading-snug font-medium wrap-break-word">
                      {option.label}
                    </span>
                  </span>
                </Chip>
              </PopIn>
            ))}
          </QuestionnaireChoices>
        )

      case 'subjects': {
        const baseSubjects = subjectsForStage(draft.stage)
        const scaryOptions = Array.from(
          new Set([...baseSubjects, ...draft.scarySubjects]),
        )
        const strongOptions = Array.from(
          new Set([...baseSubjects, ...draft.strongSubjects]),
        )
        return (
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex min-w-0 flex-col gap-2">
              <p className="min-w-0 text-xs leading-relaxed text-muted-foreground">
                {step.helper}
              </p>
              {draft.stage === 'curious' ? (
                <p className="min-w-0 rounded-md border border-dashed border-primary/50 bg-hl-1/30 px-3 py-2 text-xs leading-relaxed font-medium text-foreground wrap-break-word">
                  {copy.onboarding.helper.subjectsGeneral}
                </p>
              ) : null}
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <QuestionnaireChoices className="flex flex-wrap gap-2">
                {scaryOptions.map((subject, index) => (
                  <PopIn key={subject} index={index} reduced={reduced}>
                    <Chip
                      value={subject}
                      checked={draft.scarySubjects.includes(subject)}
                      onChange={() => toggleListValue('scarySubjects', subject)}
                    >
                      {subject}
                    </Chip>
                  </PopIn>
                ))}
              </QuestionnaireChoices>
              <CustomAddRow
                value={custom.scary}
                onChange={(value) => setCustom((previous) => ({ ...previous, scary: value }))}
                onAdd={() => addCustom('scarySubjects', 'scary', baseSubjects)}
                placeholder={step.customPlaceholder}
                ariaLabel={step.customAria}
                addLabel={step.addLabel}
              />
            </div>

            <FieldSet className="gap-2">
              <FieldLegend variant="label" className="mb-0 font-hand text-base font-bold text-foreground">
                {step.strongTitle}
              </FieldLegend>
              <QuestionnaireChoices className="flex flex-wrap gap-2">
                {strongOptions.map((subject, index) => (
                  <PopIn key={subject} index={index} reduced={reduced}>
                    <Chip
                      value={subject}
                      checked={draft.strongSubjects.includes(subject)}
                      onChange={() => toggleListValue('strongSubjects', subject)}
                    >
                      {subject}
                    </Chip>
                  </PopIn>
                ))}
              </QuestionnaireChoices>
              <CustomAddRow
                value={custom.strong}
                onChange={(value) => setCustom((previous) => ({ ...previous, strong: value }))}
                onAdd={() => addCustom('strongSubjects', 'strong', baseSubjects)}
                placeholder={step.customPlaceholder}
                ariaLabel={step.customAria}
                addLabel={step.addLabel}
              />
            </FieldSet>
          </div>
        )
      }

      case 'interests': {
        const interestOptions = Array.from(
          new Set([...step.options.map((option) => option.value), ...draft.interests]),
        )
        return (
          <div className="flex min-w-0 flex-col gap-3">
            <p className="min-w-0 text-xs leading-relaxed text-muted-foreground">
              {step.helper}
            </p>
            <QuestionnaireChoices className="flex flex-wrap gap-2">
              {interestOptions.map((interest, index) => (
                <PopIn key={interest} index={index} reduced={reduced}>
                  <Chip
                    value={interest}
                    checked={draft.interests.includes(interest)}
                    onChange={() => toggleListValue('interests', interest)}
                  >
                    {interest}
                  </Chip>
                </PopIn>
              ))}
            </QuestionnaireChoices>
            <CustomAddRow
              value={custom.interests}
              onChange={(value) => setCustom((previous) => ({ ...previous, interests: value }))}
              onAdd={() => addCustom('interests', 'interests', [])}
              placeholder={step.customPlaceholder}
              ariaLabel={step.customAria}
              addLabel={step.addLabel}
            />
          </div>
        )
      }

      case 'style':
        return (
          <div className="flex min-w-0 flex-col gap-3">
            <p className="min-w-0 text-xs leading-relaxed text-muted-foreground">
              {step.helper}
            </p>
            <QuestionnaireChoices className="grid grid-cols-1 gap-2">
              {step.options.map((option, index) => (
                <PopIn key={option.value} index={index} reduced={reduced}>
                  <QuestionnaireChoice
                    value={option.value}
                    checked={draft.learnStyle === option.value}
                    onChange={() => updateDraft({ learnStyle: option.value })}
                    className={cn(CARD_CHOICE_CLASS, 'w-full')}
                  >
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="font-semibold">{option.label}</span>
                      <QuestionnaireChoiceDescription className="text-xs leading-snug">
                        {option.demo}
                      </QuestionnaireChoiceDescription>
                    </span>
                  </QuestionnaireChoice>
                </PopIn>
              ))}
            </QuestionnaireChoices>
          </div>
        )

      case 'language':
        return (
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex min-w-0 flex-col gap-2">
              <QuestionnaireChoices className="grid grid-cols-1 gap-2">
                {step.hinglishOptions.map((option, index) => (
                  <PopIn key={option.value} index={index} reduced={reduced}>
                    <QuestionnaireChoice
                      value={option.value}
                      checked={draft.hinglish === option.value}
                      onChange={() => updateDraft({ hinglish: option.value })}
                      className={cn(CARD_CHOICE_CLASS, 'w-full p-2.5')}
                    >
                      <span className="flex min-w-0 flex-col gap-1">
                        <span className="font-semibold">{option.label}</span>
                        <QuestionnaireChoiceDescription className="text-xs leading-snug">
                          {option.sample}
                        </QuestionnaireChoiceDescription>
                      </span>
                    </QuestionnaireChoice>
                  </PopIn>
                ))}
              </QuestionnaireChoices>
            </div>

            <div className="flex min-w-0 flex-col gap-2">
              <FieldTitle>
                <span className="font-hand text-base font-bold text-foreground">
                  {step.roastTitle}
                </span>
              </FieldTitle>
              <div className="flex min-w-0 items-center gap-3">
                <span aria-hidden="true" className="font-mono text-xs text-muted-foreground">
                  0
                </span>
                <Slider
                  className={cn(
                    'min-w-0 flex-1 py-2',
                    '[&_[data-slot=slider-track]]:h-2',
                    '[&_[data-slot=slider-thumb]]:size-5',
                    '[&_[data-slot=slider-thumb]]:after:-inset-3',
                  )}
                  min={0}
                  max={5}
                  step={1}
                  value={[draft.roastLevel]}
                  onValueChange={(value) => {
                    const next = Array.isArray(value) ? value[0] : value
                    if (typeof next === 'number') {
                      updateDraft({ roastLevel: clampRoastLevel(next) })
                    }
                  }}
                  aria-label={step.roastSliderAria}
                />
                <span aria-hidden="true" className="font-mono text-xs text-muted-foreground">
                  5
                </span>
              </div>
              <p className="min-w-0 font-hand text-sm font-bold text-foreground">
                {step.roastLabels[draft.roastLevel]}
              </p>
              <p className="min-h-10 min-w-0 text-sm leading-relaxed text-muted-foreground wrap-break-word">
                {step.roastSamples[draft.roastLevel]}
              </p>
            </div>
          </div>
        )

      case 'goal':
        return (
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel htmlFor={goalId}>{step.goalLabel}</FieldLabel>
              <QuestionnaireInput
                id={goalId}
                value={draft.examGoal}
                onChange={(event) =>
                  updateDraft({
                    examGoal: event.target.value.slice(0, step.maxGoalLength),
                  })
                }
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return
                  event.preventDefault()
                  goNext()
                }}
                placeholder={step.goalPlaceholder}
                aria-label={step.goalLabel}
                maxLength={step.maxGoalLength}
                className={cn(INPUT_CLASS, 'text-base')}
              />
              <FieldDescription>{step.goalHint}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor={monthId}>{step.monthLabel}</FieldLabel>
              <QuestionnaireInput
                id={monthId}
                type="month"
                value={draft.examDate}
                onChange={(event) => updateDraft({ examDate: event.target.value })}
                aria-label={step.monthLabel}
                className={INPUT_CLASS}
              />
              <FieldDescription>{step.monthHint}</FieldDescription>
            </Field>
          </FieldGroup>
        )

      case 'buddy':
        return (
          <QuestionnaireChoices className="flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain scroll-fade-x px-1 py-3">
            {BUILT_IN_PERSONAS.map((persona, index) => (
              <PopIn
                key={persona.id}
                index={index}
                reduced={reduced}
                className="w-60 max-w-[80vw] shrink-0 snap-start"
              >
                <QuestionnaireChoice
                  value={persona.id}
                  checked={draft.personaId === persona.id}
                  onChange={() => updateDraft({ personaId: persona.id })}
                  className={cn(
                    CARD_CHOICE_CLASS,
                    'h-full w-full flex-col items-stretch',
                    'data-checked:border-primary data-checked:bg-hl-1/30',
                  )}
                >
                  <span className="flex min-w-0 flex-col gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <PersonaAvatar
                        persona={persona}
                        size="lg"
                        className="size-12 shrink-0"
                      />
                      <span className="flex min-w-0 flex-col">
                        <span className="min-w-0 font-display text-base leading-tight wrap-break-word">
                          {persona.name}
                        </span>
                        <span aria-hidden="true" className="text-sm">
                          {persona.emoji}
                        </span>
                      </span>
                    </span>
                    <QuestionnaireChoiceDescription className="text-xs leading-snug">
                      {persona.tagline}
                    </QuestionnaireChoiceDescription>
                    <span className="flex min-w-0 flex-col gap-0.5 rounded-md border border-border bg-paper px-2 py-1.5">
                      <span className="font-hand text-xs leading-none font-bold text-muted-foreground">
                        {step.greetingLabel}
                      </span>
                      <span className="min-w-0 text-sm leading-snug wrap-break-word">
                        {persona.greeting}
                      </span>
                    </span>
                  </span>
                </QuestionnaireChoice>
              </PopIn>
            ))}
          </QuestionnaireChoices>
        )
    }
  }

  const niNiMedia =
    step.id === 'name' ? (
      <img
        src="/assets/onboarding/hello.svg"
        alt=""
        aria-hidden="true"
        width={40}
        height={40}
        className="size-10 shrink-0 rounded-full border border-border bg-paper object-contain p-0.5"
      />
    ) : step.id === 'buddy' ? (
      <img
        src="/assets/onboarding/done.svg"
        alt=""
        aria-hidden="true"
        width={40}
        height={40}
        className="size-10 shrink-0 rounded-full border border-border bg-paper object-contain p-0.5"
      />
    ) : (
      <Mascot size="default" interactive />
    )

  return (
    <div
      data-slot="onboarding-flow"
      className="flex min-h-0 min-w-0 flex-1 flex-col bg-background text-foreground"
    >
      <div className="shrink-0 px-4 pt-3 pb-1 sm:px-6">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-2">
          <h1 className="min-w-0 font-hand text-base leading-tight font-bold text-foreground">
            {copy.onboarding.eyebrow}
          </h1>
          <span className="shrink-0 font-mono text-xs text-muted-foreground">{stepLabel}</span>
        </div>
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className="mx-auto flex min-h-0 w-full max-w-2xl min-w-0 flex-1 flex-col gap-2 px-4 pt-2 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:px-6">
          {echoes.length > 0 ? (
            <div
              ref={echoRef}
              aria-label={copy.onboarding.echo.label}
              className="flex min-w-0 shrink-0 gap-2 overflow-x-auto overscroll-x-contain scroll-fade-x px-1 py-1.5"
            >
              {echoes.map((note, index) => (
                <Bubble
                  key={`${index}-${note}`}
                  align="end"
                  variant="sticky"
                  tilt={index % 2 === 0 ? 'left' : 'right'}
                  className="max-w-[16rem] shrink-0"
                  style={{ '--message-size': '0.875rem' } as CSSProperties}
                >
                  <BubbleContent className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">
                    {note}
                  </BubbleContent>
                </Bubble>
              ))}
            </div>
          ) : null}

          <Message align="start" className="shrink-0 items-start gap-2">
            <MessageAvatar className="self-start">{niNiMedia}</MessageAvatar>
            <MessageContent className="min-w-0">
              <RuledSheet className="min-w-0 py-2 pr-3 pl-10 sm:pl-12">
                <p className="font-hand text-xs leading-tight font-bold text-muted-foreground">
                  {copy.onboarding.niniName}
                </p>
                <p className="min-w-0 text-sm leading-relaxed wrap-break-word text-foreground">
                  {step.niniLine}
                </p>
              </RuledSheet>
            </MessageContent>
          </Message>

          <Questionnaire
            className="min-h-0 min-w-0 flex-1 gap-2"
            item={step.id}
            items={questionnaireItems}
            onSubmit={(event) => {
              event.preventDefault()
              goNext()
            }}
          >
            <Card className="flex min-h-0 flex-1 flex-col gap-0 overflow-hidden border-2 border-foreground/80 bg-paper py-(--card-spacing) text-foreground ring-0 shadow-ink">
              <QuestionnaireItem
                name={step.id}
                required={false}
                multiple={step.kind === 'subjects' || step.kind === 'interests'}
                invalid={Boolean(error)}
                aria-labelledby={titleId}
                className="flex min-h-0 flex-1 flex-col gap-0 overflow-hidden"
              >
                <motion.div
                  key={step.id}
                  variants={presets.fadeSwap}
                  initial={reduced ? false : 'initial'}
                  animate="animate"
                  className="flex min-h-0 flex-1 flex-col gap-3"
                >
                  <CardHeader className="shrink-0">
                    <QuestionnaireTitle
                      id={titleId}
                      render={
                        <CardTitle className="min-w-0 font-display text-xl leading-snug wrap-break-word" />
                      }
                    >
                      {step.title}
                    </QuestionnaireTitle>
                    {step.description ? (
                      <QuestionnaireDescription
                        render={<CardDescription className="min-w-0 wrap-break-word" />}
                      >
                        {step.description}
                      </QuestionnaireDescription>
                    ) : null}
                    <CardAction>
                      <QuestionnaireProgress
                        aria-label={copy.onboarding.progressAria}
                        aria-valuemin={1}
                        aria-valuemax={ONBOARDING_STEP_COUNT}
                        aria-valuenow={stepIndex + 1}
                        aria-valuetext={progressValue}
                        className="min-w-0 self-start"
                      >
                        <span className="flex items-center gap-1" aria-hidden="true">
                          {ONBOARDING_STEPS.map((item, index) => (
                            <span
                              key={item.id}
                              data-active={index === stepIndex || undefined}
                              className={cn(
                                'size-1.5 rounded-full',
                                index === stepIndex
                                  ? 'bg-primary'
                                  : index < stepIndex
                                    ? 'bg-primary/50'
                                    : 'bg-muted-foreground/30',
                              )}
                            />
                          ))}
                        </span>
                      </QuestionnaireProgress>
                    </CardAction>
                  </CardHeader>

                  <CardContent className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-(--card-spacing) pb-1">
                    <div ref={contentRef} className="min-w-0">
                      {renderStepContent()}
                    </div>
                  </CardContent>
                </motion.div>

                <QuestionnaireError className="shrink-0 px-(--card-spacing) pt-1 pb-1">
                  {error ?? ''}
                </QuestionnaireError>
              </QuestionnaireItem>

              <CardFooter className="shrink-0 border-t border-border/70 bg-card/70 p-3">
                <QuestionnaireActions className="w-full">
                  <Button
                    type="button"
                    variant="ghost"
                    className="col-start-1 row-start-1 min-h-11 justify-self-start px-3"
                    disabled={stepIndex === 0 || submitting}
                    onClick={goBack}
                  >
                    <ArrowLeftIcon aria-hidden="true" data-icon="inline-start" />
                    {copy.common.back}
                  </Button>
                  <QuestionnaireSkip
                    variant="ghost"
                    className="col-start-2 row-start-1 min-h-11 justify-self-end px-3 sm:min-h-11"
                    disabled={submitting}
                    onClick={(event) => {
                      event.preventDefault()
                      if (!submitting) onSkip()
                    }}
                  >
                    {copy.onboarding.skip}
                  </QuestionnaireSkip>
                  <Button
                    type="button"
                    className="col-start-3 row-start-1 min-h-11 justify-self-end px-4"
                    disabled={submitting}
                    onClick={goNext}
                  >
                    {submitting ? <Spinner aria-hidden="true" /> : null}
                    {isLast ? copy.onboarding.finish : copy.onboarding.next}
                    {!isLast ? (
                      <ArrowRightIcon aria-hidden="true" data-icon="inline-end" />
                    ) : null}
                  </Button>
                </QuestionnaireActions>
              </CardFooter>
            </Card>
          </Questionnaire>
        </div>
      </div>
    </div>
  )
}
