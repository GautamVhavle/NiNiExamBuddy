import { useId, useRef } from 'react'
import type * as React from 'react'
import { cn } from 'cn'
import { usePageTitle } from '@/hooks/use-page-title'
import { useScrollSentinelFlag } from '@/hooks/use-scrolled-flag'

export type PageShellProps = {
  /** Optional page title. A string also owns the tab title and labels the shell region. */
  title?: React.ReactNode
  /** Back control (usually a ghost 44 px icon Button/Link on phones); rendered at the start of the header. */
  back?: React.ReactNode
  /** Optional compact header action cluster; wraps inside the header at narrow widths. */
  actions?: React.ReactNode
  children: React.ReactNode
  className?: string
  contentClassName?: string
}

/**
 * Every non-chat route: sticky header (back?, title, actions) + scroll body
 * with a centred 760 px column (docs/design-system.md §4). A string `title`
 * is the screen's single tab-title owner (`{title} · NiNiExamBuddy`) and the
 * h1 labels the shell region via `aria-labelledby`. The scroll body carries
 * `data-scrolled` (IntersectionObserver sentinel on the 1 px marker at the top
 * of the content) so the sticky header reveals a hairline shadow when content
 * scrolls under it, without per-frame layout reads.
 */
export function PageShell({
  title,
  back,
  actions,
  children,
  className,
  contentClassName,
}: PageShellProps) {
  const headingId = useId()
  const bodyRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const hasStringTitle = typeof title === 'string' && title.trim().length > 0

  usePageTitle(typeof title === 'string' ? title : null)
  useScrollSentinelFlag(bodyRef, sentinelRef)

  return (
    <div
      data-slot="page-shell"
      role={hasStringTitle ? 'region' : undefined}
      aria-labelledby={hasStringTitle ? headingId : undefined}
      className={cn('flex min-h-0 w-full min-w-0 flex-1 flex-col bg-background text-foreground', className)}
    >
      <header
        data-slot="page-shell-header"
        className="sticky top-0 z-header flex min-h-14 shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-border bg-background px-4 py-1 sm:px-6"
      >
        {back ? (
          <div data-slot="page-shell-back" className="flex shrink-0 items-center empty:hidden">
            {back}
          </div>
        ) : null}
        <h1
          id={hasStringTitle ? headingId : undefined}
          title={typeof title === 'string' ? title : undefined}
          data-slot="page-shell-title"
          className="min-w-32 flex-1 truncate font-display text-xl leading-tight text-foreground"
        >
          {title}
        </h1>
        {actions ? (
          <div
            data-slot="page-shell-actions"
            className="ms-auto flex min-w-0 max-w-full shrink-0 flex-wrap items-center justify-end gap-2 [&_button]:max-w-full [&_button]:whitespace-normal"
          >
            {actions}
          </div>
        ) : null}
      </header>
      <div
        ref={bodyRef}
        data-slot="page-shell-body"
        className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div
          ref={sentinelRef}
          aria-hidden="true"
          data-slot="page-shell-sentinel"
          className="pointer-events-none -mb-px h-px w-full opacity-0"
        />
        <div className={cn('mx-auto flex w-full max-w-(--content-width) min-w-0 flex-col gap-6 px-4 pt-6 pb-[max(env(safe-area-inset-bottom),1.5rem)] sm:px-6', contentClassName)}>
          {children}
        </div>
      </div>
    </div>
  )
}
