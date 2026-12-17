import type { SubjectStep } from '../../onboarding-steps'
import type { StepComponentProps } from './shared'
import { SubjectList } from './SubjectList'

export function ScaryStep(props: StepComponentProps<SubjectStep>) {
  return <SubjectList {...props} />
}
