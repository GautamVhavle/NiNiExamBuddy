import { useMemo, useState } from 'react'
import { QuestionnaireChoices } from '@/components/ui/questionnaire'
import { subjectsForStage } from '../../onboarding-steps'
import type { SubjectStep } from '../../onboarding-steps'
import { ChoiceChip, CustomAddRow, ListItem, StepErrorText, StepHint, type StepComponentProps } from './shared'

/** Shared body for the `scary` and `strong` subject-list steps. */
export function SubjectList({ step, draft, error, reduced, toggle, addCustom }: StepComponentProps<SubjectStep>) {
  const [custom, setCustom] = useState('')
  const baseSubjects = subjectsForStage(draft.stage)
  const otherKey = step.listKey === 'scarySubjects' ? 'strongSubjects' : 'scarySubjects'
  const otherList = draft[otherKey]
  const picked = draft[step.listKey]

  const options = useMemo(() => {
    const allowedBase = baseSubjects.filter((subject) => !otherList.includes(subject))
    const customPicked = picked.filter((subject) => !allowedBase.includes(subject))
    return Array.from(new Set([...allowedBase, ...customPicked]))
  }, [baseSubjects, otherList, picked])

  const generalNote = step.id === 'scary' && draft.stage === 'curious' ? step.generalNote : null

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <StepHint>{step.hint}</StepHint>
      {generalNote ? (
        <p className="min-w-0 rounded-md border border-dashed border-primary/50 bg-hl-1/30 px-3 py-2 text-xs leading-relaxed font-medium text-foreground wrap-break-word">
          {generalNote}
        </p>
      ) : null}
      {step.excludedNote ? <StepHint>{step.excludedNote}</StepHint> : null}
      <QuestionnaireChoices className="flex flex-wrap gap-2">
        {options.map((subject, index) => {
          const isCustom = !baseSubjects.includes(subject)
          return (
            <ListItem key={subject} index={index} reduced={reduced} pop={isCustom}>
              <ChoiceChip
                value={subject}
                checked={picked.includes(subject)}
                onSelect={() => toggle(step.listKey, subject)}
                reduced={reduced}
              >
                {subject}
              </ChoiceChip>
            </ListItem>
          )
        })}
      </QuestionnaireChoices>
      <CustomAddRow
        value={custom}
        onChange={setCustom}
        onAdd={() => {
          if (addCustom(step.listKey, custom, baseSubjects)) setCustom('')
        }}
        placeholder={step.customPlaceholder}
        ariaLabel={step.customAria}
        addLabel={step.addLabel}
      />
      <StepErrorText error={error?.field === step.id ? error : null} />
    </div>
  )
}
