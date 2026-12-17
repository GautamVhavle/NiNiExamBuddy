import { QuestionnaireChoices } from '@/components/ui/questionnaire'
import { REACTION_HOLD_MS, reactionFor } from '../reactions'
import type { StyleStep as StyleStepConfig } from '../../onboarding-steps'
import {
  ChoiceCard,
  ListItem,
  StepErrorText,
  usePointerActivation,
  type StepComponentProps,
} from './shared'

export function StyleStep({
  step,
  draft,
  error,
  reduced,
  update,
  scheduleNext,
}: StepComponentProps<StyleStepConfig>) {
  const { pointerRef, capture } = usePointerActivation()

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <QuestionnaireChoices {...capture} className="grid grid-cols-1 gap-2">
        {step.options.map((option, index) => (
          <ListItem key={option.value} index={index} reduced={reduced} className="h-full">
            <ChoiceCard
              value={option.value}
              checked={draft.learnStyle === option.value}
              onSelect={() => {
                update({ learnStyle: option.value }, option.value)
                if (pointerRef.current) {
                  const reacts = reactionFor('style', { ...draft, learnStyle: option.value }, option.value)
                  scheduleNext(reacts ? REACTION_HOLD_MS : undefined)
                }
              }}
              reduced={reduced}
              title={option.label}
              demoLabel={option.demo}
            />
          </ListItem>
        ))}
      </QuestionnaireChoices>
      <StepErrorText error={error?.field === 'style' ? error : null} />
    </div>
  )
}
