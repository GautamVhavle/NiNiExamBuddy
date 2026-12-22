// The live "Admit card" that fills as NiNi interviews the learner. Shown as a
// sticky side panel on desktop and as a compact ribbon + bottom drawer on
// phones and tablets.
import type { Ref } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from 'cn'
import { CheckIcon, IdCardIcon } from 'lucide-react'
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '@shared/personas'
import { Highlight } from '@/components/brand/Highlight'
import { Mascot } from '@/components/brand/Mascot'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import { presets, spring } from '@/lib/motion'
import type { ShareCardPayload } from '@/lib/share-card'
import {
  ADDRESS_OPTIONS,
  HINGLISH_OPTIONS,
  ONBOARDING_STEPS,
  STAGE_OPTIONS,
  STYLE_OPTIONS,
} from '../onboarding-steps'
import type { OnboardingDraft, OnboardingStepId } from '../onboarding-steps'

export type AdmitField = {
  stepId: OnboardingStepId
  label: string
  value: string
}

function formatMonth(value: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(value)
  if (!match) return ''
  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12) return value
  return new Date(year, month - 1, 1).toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  })
}

export function stepIndexOf(id: OnboardingStepId): number {
  const index = ONBOARDING_STEPS.findIndex((step) => step.id === id)
  return index < 0 ? 0 : index
}

/** Rows of the admit card in step order; `value` is '' while unanswered. */
export function admitFields(draft: OnboardingDraft): AdmitField[] {
  const rows = copy.onboarding.admitCard.rows
  const address = ADDRESS_OPTIONS.find((option) => option.value === draft.addressAs)?.label ?? ''
  const stage = STAGE_OPTIONS.find((option) => option.value === draft.stage)?.label ?? ''
  const style = STYLE_OPTIONS.find((option) => option.value === draft.learnStyle)?.label ?? ''
  const mix = HINGLISH_OPTIONS.find((option) => option.value === draft.hinglish)?.label ?? ''
  const goal = [draft.examGoal.trim(), formatMonth(draft.examDate)]
    .filter((part) => part.length > 0)
    .join(' · ')

  return [
    { stepId: 'name', label: rows.name, value: draft.name.trim() },
    { stepId: 'name', label: rows.address, value: address },
    { stepId: 'stage', label: rows.stage, value: stage },
    { stepId: 'scary', label: rows.scary, value: draft.scarySubjects.join(', ') },
    { stepId: 'strong', label: rows.strong, value: draft.strongSubjects.join(', ') },
    { stepId: 'interests', label: rows.interests, value: draft.interests.join(', ') },
    { stepId: 'style', label: rows.style, value: style },
    {
      stepId: 'vibe',
      label: rows.vibe,
      value: copy.onboarding.admitCard.vibe
        .replace('{mix}', mix)
        .replace('{level}', String(draft.roastLevel)),
    },
    { stepId: 'goal', label: rows.goal, value: goal },
  ]
}

export type AdmitSharePayload = Extract<ShareCardPayload, { kind: 'admit' }>

/** Admit card payload for ShareCardDialog, built from the live draft. */
export function admitSharePayload(draft: OnboardingDraft): AdmitSharePayload {
  const address = ADDRESS_OPTIONS.find((option) => option.value === draft.addressAs)?.label ?? ''
  const stage = STAGE_OPTIONS.find((option) => option.value === draft.stage)?.label ?? ''
  // Built-in buddy label and id; custom or missing buddies fall back to NiNi.
  const persona = BUILT_IN_PERSONAS.find((item) => item.id === draft.personaId)
  const examGoal = draft.examGoal.trim()
  const examDate = draft.examDate.trim()

  return {
    kind: 'admit',
    name: draft.name.trim(),
    addressLabel: address,
    stageLabel: stage,
    buddyName: persona?.name ?? copy.onboarding.niniName,
    buddyId: persona?.id ?? DEFAULT_PERSONA_ID,
    roastLevel: draft.roastLevel,
    interests: [...draft.interests],
    ...(examGoal.length > 0 ? { examGoal } : {}),
    ...(examDate.length > 0 ? { examDate } : {}),
  }
}

export type AdmitCardProps = {
  draft: OnboardingDraft
  activeStepId?: OnboardingStepId
  /** When provided, filled rows jump back to their step. */
  onJump?: (stepIndex: number) => void
  reduced?: boolean
  className?: string
}

export function AdmitCard({ draft, activeStepId, onJump, reduced = false, className }: AdmitCardProps) {
  const fields = admitFields(draft)
  const persona = BUILT_IN_PERSONAS.find((item) => item.id === draft.personaId)
  const card = copy.onboarding.admitCard

  return (
    <div
      data-slot="admit-card"
      className={cn(
        'relative min-w-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper text-foreground shadow-ink',
        className,
      )}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-5 w-px bg-margin/70" />
      <div className="relative flex min-w-0 flex-col gap-2 py-3 pr-3 pl-8">
        <header className="flex min-w-0 items-start justify-between gap-2 border-b-2 border-dashed border-rule/80 pb-2">
          <p className="min-w-0 font-display text-sm leading-tight text-balance text-foreground">
            {card.title}
          </p>
          <div className="flex shrink-0 flex-col items-center gap-0.5">
            <span
              data-slot="admit-photo"
              className="flex size-11 items-center justify-center overflow-hidden rounded-md border-2 border-foreground/80 bg-background"
            >
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  key={persona?.id ?? 'nini'}
                  initial={reduced ? false : { opacity: 0, rotate: -2, scale: 0.9 }}
                  animate={{ opacity: 1, rotate: -2, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={reduced ? { duration: 0 } : spring.snappy}
                  className="flex size-11 items-center justify-center"
                >
                  {persona ? (
                    <PersonaAvatar persona={persona} size="lg" className="size-11" />
                  ) : (
                    <Mascot size="default" mood="curious" />
                  )}
                </motion.span>
              </AnimatePresence>
            </span>
            <span className="font-mono text-[0.5625rem] tracking-wide text-muted-foreground uppercase">
              {card.photo}
            </span>
          </div>
        </header>

        <div className="flex min-w-0 flex-col">
          {fields.map((field) => {
            const filled = field.value.length > 0
            const index = stepIndexOf(field.stepId)
            const active = field.stepId === activeStepId
            const rowClass = cn(
              'grid min-h-11 w-full min-w-0 grid-cols-[3.75rem_minmax(0,1fr)_auto] items-center gap-1.5 rounded-md px-1 py-1 text-left',
              active && 'bg-accent/50',
            )
            const content = (
              <>
                <span className="min-w-0 font-mono text-[0.625rem] leading-tight font-semibold tracking-wide text-muted-foreground uppercase">
                  {field.label}
                </span>
                <span
                  data-slot="admit-value"
                  data-filled={filled ? 'true' : undefined}
                  className="min-w-0 text-sm leading-snug wrap-break-word"
                >
                  {filled ? (
                    <span data-slot="admit-value-fill" className="inline min-w-0">
                      <Highlight key={field.value} className="min-w-0">
                        {field.value}
                      </Highlight>
                    </span>
                  ) : (
                    <span className="font-mono text-xs text-muted-foreground">
                      {card.empty}
                    </span>
                  )}
                </span>
                <span className="flex min-w-0 items-center justify-center text-success">
                  {filled ? (
                    <motion.span
                      key={`tick:${field.value}`}
                      aria-hidden="true"
                      data-slot="admit-tick"
                      initial={reduced ? false : { opacity: 0, scale: 0.5 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={reduced ? { duration: 0 } : spring.snappy}
                      className="flex shrink-0"
                    >
                      <CheckIcon className="size-3.5" strokeWidth={3} />
                    </motion.span>
                  ) : null}
                </span>
              </>
            )

            if (onJump && filled) {
              return (
                <button
                  key={field.label}
                  type="button"
                  data-slot="admit-row"
                  data-step-id={field.stepId}
                  aria-label={card.editAria.replace('{label}', field.label)}
                  onClick={() => onJump(index)}
                  className={cn(
                    rowClass,
                    'cursor-pointer transition-colors hover:bg-accent/70 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
                  )}
                >
                  {content}
                </button>
              )
            }

            return (
              <div
                key={field.label}
                data-slot="admit-row"
                data-step-id={field.stepId}
                className={rowClass}
              >
                {content}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export type AdmitRibbonProps = {
  draft: OnboardingDraft
  activeStepIndex: number
  onOpen: () => void
  reduced?: boolean
  buttonRef?: Ref<HTMLButtonElement>
}

/** Phone/tablet stand-in: the last two filled rows as paper tags plus "Card dekh". */
export function AdmitRibbon({
  draft,
  activeStepIndex,
  onOpen,
  reduced = false,
  buttonRef,
}: AdmitRibbonProps) {
  const card = copy.onboarding.admitCard
  const tags = admitFields(draft)
    .filter((field) => field.value.length > 0 && stepIndexOf(field.stepId) <= activeStepIndex)
    .slice(-2)

  return (
    <div data-slot="admit-ribbon" className="flex min-w-0 shrink-0 items-center gap-2 lg:hidden">
      <div className="flex min-h-11 min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {tags.length > 0 ? (
          tags.map((field) => (
            <motion.span
              key={field.label}
              variants={presets.enterUp}
              initial={reduced ? false : 'hidden'}
              animate="visible"
              data-slot="admit-tag"
              title={field.value}
              className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-[6px] border-2 border-foreground/70 bg-paper px-2 py-1.5 text-xs leading-none text-foreground shadow-ink"
            >
              <span className="shrink-0 font-mono text-[0.625rem] font-semibold tracking-wide text-muted-foreground uppercase">
                {field.label}
              </span>
              <span className="line-clamp-2 min-w-0 text-left leading-tight font-medium wrap-break-word">
                {field.value}
              </span>
            </motion.span>
          ))
        ) : (
          <span className="font-hand text-xs text-muted-foreground">{card.ribbonEmpty}</span>
        )}
      </div>
      <Button
        ref={buttonRef}
        type="button"
        variant="outline"
        className="min-h-11 shrink-0 gap-1.5 px-2.5"
        onClick={onOpen}
        aria-label={card.viewAria}
      >
        <IdCardIcon aria-hidden="true" className="size-4" />
        <span className="text-xs font-semibold">{card.view}</span>
      </Button>
    </div>
  )
}
