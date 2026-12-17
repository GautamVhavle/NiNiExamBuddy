import { QuestionnaireChoices } from '@/components/ui/questionnaire'
import { StageArt } from '@/components/brand/StageArt'
import { REACTION_HOLD_MS, reactionFor } from '../reactions'
import type { StageStep as StageStepConfig } from '../../onboarding-steps'
import {
  ChoiceCard,
  ListItem,
  StepErrorText,
  usePointerActivation,
  type StepComponentProps,
} from './shared'

export function StageStep({
  step,
  draft,
  error,
  reduced,
  update,
  scheduleNext,
}: StepComponentProps<StageStepConfig>) {
  const { pointerRef, capture } = usePointerActivation()

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <QuestionnaireChoices {...capture} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {step.options.map((option, index) => (
          <ListItem key={option.value} index={index} reduced={reduced} className="h-full">
            <ChoiceCard
              value={option.value}
              checked={draft.stage === option.value}
              onSelect={() => {
                update({ stage: option.value }, option.value)
                if (pointerRef.current) {
                  const reacts = reactionFor('stage', { ...draft, stage: option.value }, option.value)
                  scheduleNext(reacts ? REACTION_HOLD_MS : undefined)
                }
              }}
              reduced={reduced}
              leading={<StageArt stage={option.value} size={32} />}
              title={option.label}
              className="items-center"
            />
          </ListItem>
        ))}
      </QuestionnaireChoices>
      <StepErrorText error={error?.field === 'stage' ? error : null} />
    </div>
  )
}
