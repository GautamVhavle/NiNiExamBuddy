import { useParams } from 'react-router'
import { RoutePlaceholder } from '@/features/shell/RoutePlaceholder'
import { copy } from '@/copy'

/** Placeholder `/settings/:section?` — the full settings page lands in Task 8.3. */
export default function SettingsRoute() {
  const { section } = useParams()

  return (
    <RoutePlaceholder
      title={copy.nav.settings}
      eyebrow={section ? `${copy.nav.settings} · ${section}` : undefined}
      sectionTitle={copy.placeholders.settingsTitle}
      description={copy.placeholders.settings}
    />
  )
}
