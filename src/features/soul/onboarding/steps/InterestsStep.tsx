import { useMemo, useState } from 'react'
import { QuestionnaireChoices } from '@/components/ui/questionnaire'
import type { InterestsStep as InterestsStepConfig } from '../../onboarding-steps'
import { ChoiceChip, CustomAddRow, ListItem, StepErrorText, StepHint, type StepComponentProps } from './shared'

export function InterestsStep({
  step,
  draft,
  error,
  reduced,
  toggle,
  addCustom,
}: StepComponentProps<InterestsStepConfig>) {
  const [custom, setCustom] = useState('')
  const baseValues = useMemo(() => step.options.map((option) => option.value), [step.options])
  const options = useMemo(
    () => Array.from(new Set([...baseValues, ...draft.interests])),
    [baseValues, draft.interests],
  )

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <StepHint>{step.hint}</StepHint>
      <QuestionnaireChoices className="flex flex-wrap gap-2">
        {options.map((interest, index) => (
          <ListItem
            key={interest}
            index={index}
            reduced={reduced}
            pop={!baseValues.includes(interest)}
          >
            <ChoiceChip
              value={interest}
              checked={draft.interests.includes(interest)}
              onSelect={() => toggle('interests', interest)}
              reduced={reduced}
            >
              {interest}
            </ChoiceChip>
          </ListItem>
        ))}
      </QuestionnaireChoices>
      <CustomAddRow
        value={custom}
        onChange={setCustom}
        onAdd={() => {
          if (addCustom('interests', custom, baseValues)) setCustom('')
        }}
        placeholder={step.customPlaceholder}
        ariaLabel={step.customAria}
        addLabel={step.addLabel}
      />
      <StepErrorText error={error?.field === 'interests' ? error : null} />
    </div>
  )
}
