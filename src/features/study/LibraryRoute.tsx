import { RoutePlaceholder } from '@/features/shell/RoutePlaceholder'
import { copy } from '@/copy'

/** Placeholder `/library` route — Mera Stash lands in Task 6.3. */
export default function LibraryRoute() {
  return (
    <RoutePlaceholder
      title={copy.nav.library}
      sectionTitle={copy.placeholders.libraryTitle}
      description={copy.empty.library}
    />
  )
}
