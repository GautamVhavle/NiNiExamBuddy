// src/features/shell/NotFoundRoute.tsx, lazy 404 route so EmptyState/Mascot
// don't sit in the entry chunk.
import { Link } from 'react-router'
import { EmptyState } from '@/components/layout/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { buttonVariants } from '@/components/ui/button'
import { SidebarTrigger } from '@/components/ui/sidebar-core'
import { copy } from '@/copy'

export default function NotFoundRoute() {
  return (
    <PageShell
      title={copy.a11y.routeNames.notFound}
      back={<SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />}
    >
      <EmptyState
        mood="sleepy"
        title={copy.empty.notFound}
        actions={
          <Link to="/chat" className={buttonVariants({ className: 'min-h-11 px-4' })}>
            {copy.empty.notFoundCta}
          </Link>
        }
      />
    </PageShell>
  )
}
