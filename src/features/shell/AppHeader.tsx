import type * as React from 'react'
import { cn } from 'cn'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { copy } from '@/copy'

export type AppHeaderProps = {
  title: React.ReactNode
  actions?: React.ReactNode
  className?: string
}

/**
 * Chat header: sidebar trigger, title and actions slot. Sticky at `z-header`.
 * Top safe-area padding is owned by `AppFrame` (`pt-[env(safe-area-inset-top)]`)
 * so the header never double-pads on notched devices.
 */
export function AppHeader({ title, actions, className }: AppHeaderProps) {
  return (
    <header
      data-slot="app-header"
      className={cn(
        'sticky top-0 z-header flex min-h-14 shrink-0 items-center gap-2 border-b border-border bg-background px-2 sm:px-4',
        className,
      )}
    >
      <SidebarTrigger
        aria-label={copy.sidebar.toggle}
        className="size-11 shrink-0 rounded-lg"
      />
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <h1 className="min-w-0 truncate font-sans text-base font-semibold tracking-tight text-foreground sm:text-lg">
          {title}
        </h1>
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </header>
  )
}
