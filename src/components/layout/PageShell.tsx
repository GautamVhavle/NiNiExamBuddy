import type * as React from 'react'
import { cn } from 'cn'
import { usePageTitle } from '@/hooks/use-page-title'

export type PageShellProps = {
  title: React.ReactNode
  /** Back control (usually a ghost icon Button/Link on phones); rendered at the start of the header. */
  back?: React.ReactNode
  actions?: React.ReactNode
  children: React.ReactNode
  className?: string
  contentClassName?: string
}

/**
 * Every non-chat route: sticky header (back?, title, actions) + scroll body
 * with a centred 760 px column (docs/design-system.md §4). A string `title`
 * is the screen's single tab-title owner (`{title} · NiNiExamBuddy`).
 */
export function PageShell({
  title,
  back,
  actions,
  children,
  className,
  contentClassName,
}: PageShellProps) {
  usePageTitle(typeof title === 'string' ? title : null)

  return (
    <div
      data-slot="page-shell"
      className={cn('flex min-h-0 w-full min-w-0 flex-1 flex-col bg-background text-foreground', className)}
    >
      <header
        data-slot="page-shell-header"
        className="sticky top-0 z-header flex min-h-14 shrink-0 items-center gap-2 border-b border-border bg-background px-4 sm:px-6"
      >
        {back ? <div className="flex shrink-0 items-center empty:hidden">{back}</div> : null}
        <h1
          title={typeof title === 'string' ? title : undefined}
          className="min-w-0 flex-1 truncate font-display text-xl leading-tight text-foreground"
        >
          {title}
        </h1>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </header>
      <div
        data-slot="page-shell-body"
        className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div className={cn('mx-auto flex w-full max-w-(--content-width) min-w-0 flex-col gap-6 px-4 py-6 sm:px-6', contentClassName)}>
          {children}
        </div>
      </div>
    </div>
  )
}
