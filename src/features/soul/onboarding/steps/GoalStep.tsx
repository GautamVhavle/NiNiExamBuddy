import { useId } from 'react'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { QuestionnaireInput } from '@/components/ui/questionnaire'
import type { GoalStep as GoalStepConfig } from '../../onboarding-steps'
import { StepErrorText, type StepComponentProps } from './shared'

export function GoalStep({ step, draft, error, update, next }: StepComponentProps<GoalStepConfig>) {
  const goalId = useId()
  const monthId = useId()

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <FieldGroup className="gap-4">
        <Field>
          <FieldLabel htmlFor={goalId}>{step.goalLabel}</FieldLabel>
          <QuestionnaireInput
            id={goalId}
            value={draft.examGoal}
            onChange={(event) =>
              update({ examGoal: event.target.value.slice(0, step.maxGoalLength) }, 'goal')
            }
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              event.stopPropagation()
              next()
            }}
            placeholder={step.goalPlaceholder}
            maxLength={step.maxGoalLength}
            enterKeyHint="done"
            className="min-h-11 text-base"
          />
          <FieldDescription>{step.goalHint}</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor={monthId}>{step.monthLabel}</FieldLabel>
          <QuestionnaireInput
            id={monthId}
            type="month"
            value={draft.examDate}
            onChange={(event) => update({ examDate: event.target.value }, 'goal')}
            className="min-h-11 text-base"
          />
          <FieldDescription>{step.monthHint}</FieldDescription>
        </Field>
      </FieldGroup>
      <StepErrorText error={error?.field === 'goal' ? error : null} />
    </div>
  )
}
