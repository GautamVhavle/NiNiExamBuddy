import { motion } from 'motion/react'
import { cn } from 'cn'
import { BUILT_IN_PERSONAS } from '@shared/personas'
import type { PersonaConfig } from '@shared/types'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { QuestionnaireChoice, QuestionnaireChoiceDescription, QuestionnaireChoices } from '@/components/ui/questionnaire'
import { haptic } from '@/lib/motion'
import type { BuddyStep as BuddyStepConfig } from '../../onboarding-steps'
import {
  CARD_CHOICE_CLASS,
  ListItem,
  SelectedCheck,
  StepErrorText,
  usePointerActivation,
  type StepComponentProps,
} from './shared'

export function BuddyStep({
  step,
  draft,
  error,
  reduced,
  update,
  personas = BUILT_IN_PERSONAS,
}: StepComponentProps<BuddyStepConfig> & { personas?: readonly PersonaConfig[] }) {
  const { pointerRef, capture } = usePointerActivation()

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <QuestionnaireChoices
        {...capture}
        className="flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain scroll-fade-x px-1 py-2 lg:grid lg:grid-cols-3 lg:gap-2 lg:overflow-visible lg:px-0"
      >
        {personas.map((persona, index) => {
          const checked = draft.personaId === persona.id
          return (
            <ListItem
              key={persona.id}
              index={index}
              reduced={reduced}
              className="w-60 max-w-[80vw] shrink-0 snap-start lg:w-auto lg:max-w-none"
            >
              <motion.div
                tabIndex={-1}
                whileTap={reduced ? undefined : { scale: 0.98 }}
                className="h-full min-w-0"
              >
                <QuestionnaireChoice
                  value={persona.id}
                  checked={checked}
                  onChange={() => {
                    if (pointerRef.current) haptic('tap')
                    update({ personaId: persona.id }, persona.id)
                  }}
                  className={cn(
                    CARD_CHOICE_CLASS,
                    'h-full w-full flex-col items-stretch',
                    'data-checked:border-primary data-checked:bg-hl-1/30',
                  )}
                >
                  <span className="flex min-w-0 flex-col gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <PersonaAvatar persona={persona} size="lg" className="size-11 shrink-0" />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="min-w-0 font-display text-base leading-tight wrap-break-word">
                          {persona.name}
                        </span>
                        <span aria-hidden="true" className="text-sm">
                          {persona.emoji}
                        </span>
                      </span>
                      <span className="flex shrink-0 text-primary">
                        <SelectedCheck checked={checked} reduced={reduced} />
                      </span>
                    </span>
                    <QuestionnaireChoiceDescription className="text-xs leading-snug">
                      {persona.tagline}
                    </QuestionnaireChoiceDescription>
                    <span className="flex min-w-0 flex-col gap-0.5 rounded-md border border-border bg-paper px-2 py-1.5">
                      <span className="font-hand text-xs leading-none font-bold text-muted-foreground">
                        {step.greetingLabel}
                      </span>
                      <span className="min-w-0 text-xs leading-snug wrap-break-word">
                        {persona.greeting}
                      </span>
                    </span>
                  </span>
                </QuestionnaireChoice>
              </motion.div>
            </ListItem>
          )
        })}
      </QuestionnaireChoices>
      <StepErrorText error={error?.field === 'buddy' ? error : null} />
    </div>
  )
}
