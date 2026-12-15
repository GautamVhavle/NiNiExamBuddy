import type * as React from 'react'
import { PageSection } from '@/components/layout/PageSection'
import { PageShell } from '@/components/layout/PageShell'
import { SidebarTrigger } from '@/components/ui/sidebar-core'
import { copy } from '@/copy'

export type RoutePlaceholderProps = {
  title: React.ReactNode
  sectionTitle: string
  description: string
  eyebrow?: string
  actions?: React.ReactNode
}

/**
 * Temporary content for lazy route modules until their feature tasks land.
 * Uses `PageShell` so every route already has the final header/scroll scaffold.
 */
export function RoutePlaceholder({
  title,
  sectionTitle,
  description,
  eyebrow,
  actions,
}: RoutePlaceholderProps) {
  return (
    <PageShell
      title={title}
      actions={actions}
      back={<SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />}
    >
      <PageSection
        eyebrow={eyebrow ?? copy.placeholders.eyebrow}
        title={sectionTitle}
        description={description}
      >
        <div
          data-slot="route-placeholder"
          className="flex min-h-40 min-w-0 items-center justify-center rounded-xl border border-dashed border-border bg-card/40 px-4 py-6 text-center"
        >
          <p className="max-w-md min-w-0 font-hand text-base text-muted-foreground wrap-break-word">
            {copy.placeholders.pending}
          </p>
        </div>
      </PageSection>
    </PageShell>
  )
}
