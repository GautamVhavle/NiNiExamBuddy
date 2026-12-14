import { RoutePlaceholder } from '@/features/shell/RoutePlaceholder'
import { copy } from '@/copy'

/** Placeholder `/progress` route — streaks, points and ranks land in Task 9.3. */
export default function ProgressRoute() {
  return (
    <RoutePlaceholder
      title={copy.nav.progress}
      sectionTitle={copy.placeholders.progressTitle}
      description={copy.empty.progress}
    />
  )
}
