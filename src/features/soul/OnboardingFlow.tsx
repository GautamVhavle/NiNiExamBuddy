// Public entry for "Pehle intro". The flow lives in `./onboarding/*`; this
// re-export keeps `@/features/soul/OnboardingFlow` stable for Settings and the
// kitchen sink.
export { OnboardingFlow } from './onboarding/OnboardingFlow'
export type { OnboardingFlowProps, OnboardingVariant } from './onboarding/OnboardingFlow'
