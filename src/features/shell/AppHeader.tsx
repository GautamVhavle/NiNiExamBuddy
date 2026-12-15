import type * as React from 'react'
import { cn } from 'cn'
import { SidebarTrigger } from '@/components/ui/sidebar-core'
import { copy } from '@/copy'
import { useMotionPrefs } from '@/lib/motion'

export type AppHeaderProps = {
  title: React.ReactNode
  /** Chat header actions slot (Dimaag meter, ⋯). */
  actions?: React.ReactNode
  /** Character picker chip (docs/design-system.md §7 Chat header). */
  personaPicker?: React.ReactNode
  /** Quiz launcher trigger ([Quiz] in the chat header). */
  quiz?: React.ReactNode
  /** Pending auto-title: shimmer until `data-title` fills the title in. */
  titlePending?: boolean
  className?: string
}

/**
 * Chat header: sidebar trigger, title and actions slot. Sticky at `z-header`.
 * Top safe-area padding is owned by `AppFrame` (`pt-[env(safe-area-inset-top)]`)
 * so the header never double-pads on notched devices.
 */
export function AppHeader({
  title,
  actions,
  personaPicker,
  quiz,
  titlePending = false,
  className,
}: AppHeaderProps) {
  const { reduced } = useMotionPrefs()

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
        <h1
          data-pending={titlePending ? 'true' : undefined}
          aria-busy={titlePending ? 'true' : undefined}
          className={cn(
            'min-w-0 truncate font-sans text-base font-semibold tracking-tight text-foreground sm:text-lg',
            titlePending
              ? reduced
                ? 'shimmer-none'
                : 'shimmer motion-reduce:shimmer-none'
              : !reduced && 'animate-in fade-in duration-150 motion-reduce:animate-none',
          )}
        >
          {title}
        </h1>
      </div>
      {personaPicker || quiz || actions ? (
        <div className="flex shrink-0 items-center gap-1.5">
          {personaPicker}
          {quiz ? <div className="flex shrink-0 items-center">{quiz}</div> : null}
          {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
    </header>
  )
}
