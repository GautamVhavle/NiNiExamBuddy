import { useId } from 'react'
import { LockIcon } from 'lucide-react'
import { QuestionnaireChoices, QuestionnaireInput } from '@/components/ui/questionnaire'
import type { NameStep as NameStepConfig } from '../../onboarding-steps'
import { ChoiceChip, ListItem, StepErrorText, StepHint, type StepComponentProps } from './shared'

export function NameStep({
  step,
  draft,
  error,
  reduced,
  update,
  next,
}: StepComponentProps<NameStepConfig>) {
  const addressLabelId = useId()
  const nameError = error?.field === 'name' ? error : null
  const addressError = error?.field === 'address' ? error : null

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        <QuestionnaireInput
          value={draft.name}
          onChange={(event) => update({ name: event.target.value.slice(0, step.maxLength) })}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            event.stopPropagation()
            next()
          }}
          placeholder={step.placeholder}
          aria-label={step.nameLabel}
          maxLength={step.maxLength}
          autoComplete="nickname"
          autoCapitalize="words"
          enterKeyHint="next"
          className={
            error?.field === 'address'
              ? 'min-h-11 text-base aria-invalid:border-input aria-invalid:ring-0'
              : 'min-h-11 text-base'
          }
        />
        <StepHint>{step.hint}</StepHint>
        <StepErrorText error={nameError} />
        <p className="flex min-w-0 items-start gap-2 rounded-md border border-border bg-muted/50 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          <LockIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <span className="min-w-0 wrap-break-word">{step.privacy}</span>
        </p>
      </div>

      <div
        role="group"
        aria-labelledby={addressLabelId}
        className="flex min-w-0 flex-col gap-2"
      >
        <p
          id={addressLabelId}
          className="min-w-0 font-hand text-base leading-snug font-bold text-foreground"
        >
          {step.addressLabel}
        </p>
        <QuestionnaireChoices className="grid grid-cols-2 gap-2">
          {step.options.map((option, index) => (
            <ListItem key={option.value} index={index} reduced={reduced} className="h-full">
              <ChoiceChip
                value={option.value}
                checked={draft.addressAs === option.value}
                onSelect={() => update({ addressAs: option.value })}
                reduced={reduced}
                className="items-start py-2.5 text-left"
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-semibold">{option.label}</span>
                  <span className="text-xs leading-snug font-normal opacity-80">
                    {option.description}
                  </span>
                </span>
              </ChoiceChip>
            </ListItem>
          ))}
        </QuestionnaireChoices>
        <StepHint>{step.addressHint}</StepHint>
        <StepErrorText error={addressError} />
      </div>
    </div>
  )
}
