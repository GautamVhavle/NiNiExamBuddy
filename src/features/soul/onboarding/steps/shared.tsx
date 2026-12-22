// Shared building blocks for the nine "Pehle intro" step screens: chips, cards,
// list item entrance, the custom "Jod de" row and inline error/hint text.
import { useRef } from 'react'
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { CheckIcon, PlusIcon } from 'lucide-react'
import { cn } from 'cn'
import { LIMITS } from '@shared/limits'
import { Button } from '@/components/ui/button'
import {
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireError,
  QuestionnaireInput,
} from '@/components/ui/questionnaire'
import { haptic, presets, spring } from '@/lib/motion'
import type { ListKey, OnboardingDraft, OnboardingStep, StepError } from '../../onboarding-steps'

export type StepComponentProps<S extends OnboardingStep = OnboardingStep> = {
  step: S
  draft: OnboardingDraft
  error: StepError | null
  reduced: boolean
  update: (patch: Partial<OnboardingDraft>, pick?: string) => void
  toggle: (key: ListKey, value: string) => boolean
  addCustom: (key: ListKey, value: string, baseOptions: readonly string[]) => boolean
  next: () => void
  scheduleNext: (delayMs?: number) => void
}

/** Shared base for tappable chips; neutral on validation errors (only the group is marked invalid). */
export const CHIP_CHOICE_CLASS = cn(
  'min-h-11 touch-manipulation items-center justify-center rounded-md border-2 border-foreground/80 bg-background px-3 py-2 text-sm font-medium text-foreground shadow-ink',
  'hover:bg-muted/50 data-checked:border-primary data-checked:bg-hl-1 data-checked:text-hl-ink',
  'dark:data-checked:border-primary dark:data-checked:bg-hl-1 dark:data-checked:text-hl-ink',
  'data-invalid:border-foreground/80 data-checked:data-invalid:border-primary',
  'max-sm:[&_[data-slot=questionnaire-choice-shortcut]]:hidden',
  '[&_[data-slot=questionnaire-choice-indicator]]:hidden',
)

/** Shared base for choice cards (stage, style, buddy, address). */
export const CARD_CHOICE_CLASS = cn(
  'min-h-11 touch-manipulation items-start rounded-lg border-2 border-foreground/80 bg-background p-3 text-left text-foreground shadow-ink',
  'hover:bg-muted/40 data-checked:border-primary data-checked:bg-accent/50',
  'data-invalid:border-foreground/80 data-checked:data-invalid:border-primary',
  'max-sm:[&_[data-slot=questionnaire-choice-shortcut]]:hidden',
  '[&_[data-slot=questionnaire-choice-indicator]]:hidden',
)

/** Segmented-control option (vibe step, Hinglish mix). */
export const SEGMENT_CHOICE_CLASS = cn(
  'min-h-11 touch-manipulation items-center justify-center rounded-md border-2 border-transparent bg-transparent px-2 py-2 text-foreground',
  'hover:bg-muted/50 data-checked:border-primary data-checked:bg-hl-1 data-checked:text-hl-ink',
  'dark:data-checked:border-primary dark:data-checked:bg-hl-1 dark:data-checked:text-hl-ink',
  'data-invalid:border-transparent data-checked:data-invalid:border-primary',
  '[&_[data-slot=questionnaire-choice-indicator]]:hidden [&_[data-slot=questionnaire-choice-shortcut]]:hidden',
)

const POP_ITEM: Variants = {
  hidden: { opacity: 0, scale: 0.9 },
  visible: (index: number) => ({
    opacity: 1,
    scale: 1,
    transition: { ...spring.snappy, delay: Math.min(index, 5) * 0.03 },
  }),
}

const LIST_ITEM: Variants = {
  hidden: { opacity: 0, y: 6 },
  visible: (index: number) => {
    const base = presets.listItem.visible
    return {
      opacity: 1,
      y: 0,
      transition: {
        ...('transition' in base ? base.transition : {}),
        delay: Math.min(index, 5) * 0.03,
      },
    }
  },
}

/** Enter animation for an option; `pop` is for a fresh custom "Jod de" chip. */
export function ListItem({
  index,
  reduced,
  pop = false,
  className,
  children,
}: {
  index: number
  reduced: boolean
  pop?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <motion.div
      data-slot="option-item"
      variants={pop ? POP_ITEM : LIST_ITEM}
      custom={index}
      initial={reduced ? false : 'hidden'}
      animate="visible"
      className={cn('min-w-0', className)}
    >
      {children}
    </motion.div>
  )
}

export function SelectedCheck({ checked, reduced }: { checked: boolean; reduced: boolean }) {
  if (!checked) return null
  return (
    <motion.span
      aria-hidden="true"
      data-slot="choice-check"
      initial={reduced ? false : { scale: 0.4, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={reduced ? { duration: 0 } : spring.snappy}
      className="flex shrink-0"
    >
      <CheckIcon className="size-4" />
    </motion.span>
  )
}

export function ChoiceChip({
  value,
  checked,
  onSelect,
  reduced,
  className,
  children,
}: {
  value: string
  checked: boolean
  onSelect: () => void
  reduced: boolean
  className?: string
  children: ReactNode
}) {
  const { pointerRef, capture } = usePointerActivation()
  return (
    <motion.div
      tabIndex={-1}
      whileTap={reduced ? undefined : { scale: 0.98 }}
      {...capture}
      className="h-full min-w-0"
    >
      <QuestionnaireChoice
        value={value}
        checked={checked}
        onChange={() => {
          if (pointerRef.current) haptic('tap')
          onSelect()
        }}
        className={cn(CHIP_CHOICE_CLASS, 'h-full w-full', className)}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <SelectedCheck checked={checked} reduced={reduced} />
          <span className="min-w-0">{children}</span>
        </span>
      </QuestionnaireChoice>
    </motion.div>
  )
}

export function ChoiceCard({
  value,
  checked,
  onSelect,
  reduced,
  leading,
  title,
  description,
  demoLabel,
  className,
}: {
  value: string
  checked: boolean
  onSelect: () => void
  reduced: boolean
  leading?: ReactNode
  title: string
  description?: string
  demoLabel?: string
  className?: string
}) {
  const { pointerRef, capture } = usePointerActivation()
  return (
    <motion.div
      tabIndex={-1}
      whileTap={reduced ? undefined : { scale: 0.98 }}
      {...capture}
      className="h-full min-w-0"
    >
      <QuestionnaireChoice
        value={value}
        checked={checked}
        onChange={() => {
          if (pointerRef.current) haptic('tap')
          onSelect()
        }}
        className={cn(CARD_CHOICE_CLASS, 'h-full w-full', className)}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex min-w-0 items-center gap-1.5 [@media(max-width:359px)]:flex-col [@media(max-width:359px)]:items-start">
            {leading}
            <span className="flex min-w-0 flex-1 items-start gap-1 [@media(max-width:359px)]:w-full">
              <span className="min-w-0 flex-1 text-sm leading-snug font-semibold wrap-break-word">
                {title}
              </span>
              <span className="flex shrink-0 text-primary">
                <SelectedCheck checked={checked} reduced={reduced} />
              </span>
            </span>
          </span>
          {description ? (
            <QuestionnaireChoiceDescription className="text-xs leading-snug">
              {description}
            </QuestionnaireChoiceDescription>
          ) : null}
          {demoLabel ? (
            <span className="mt-0.5 min-w-0 rounded-md border border-border bg-paper px-2 py-1.5 text-xs leading-snug text-foreground wrap-break-word">
              {demoLabel}
            </span>
          ) : null}
        </span>
      </QuestionnaireChoice>
    </motion.div>
  )
}

export function StepErrorText({
  error,
  className,
}: {
  error: StepError | null
  className?: string
}) {
  if (!error) return null
  return (
    <QuestionnaireError
      role="alert"
      data-slot="step-error"
      className={cn('mt-0 font-hand text-sm font-bold text-destructive', className)}
    >
      {error.message}
    </QuestionnaireError>
  )
}

export function StepHint({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      data-slot="step-hint"
      className={cn('min-w-0 text-xs leading-relaxed text-muted-foreground', className)}
    >
      {children}
    </p>
  )
}

export function CustomAddRow({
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
    <div data-slot="custom-add-row" className="flex min-w-0 items-stretch gap-2">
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
        className="min-h-11 min-w-0 flex-1 text-base"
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

/**
 * Tracks whether the last activation came from a pointer (tap/click) so
 * single-choice steps auto-advance only for taps, never for keyboard arrows
 * or number shortcuts.
 */
export function usePointerActivation() {
  const pointerRef = useRef(false)
  const capture = {
    onPointerDownCapture: () => {
      pointerRef.current = true
    },
    onKeyDownCapture: () => {
      pointerRef.current = false
    },
  }
  return { pointerRef, capture }
}
