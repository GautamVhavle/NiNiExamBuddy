import { RoutePlaceholder } from '@/features/shell/RoutePlaceholder'
import { copy } from '@/copy'

/** Placeholder `/welcome` route — the onboarding flow lands in Task 7.3. */
export default function WelcomeRoute() {
  return (
    <RoutePlaceholder
      title={copy.nav.welcome}
      sectionTitle={copy.placeholders.welcomeTitle}
      description={copy.onboarding.intro}
    />
  )
}
