import type * as React from 'react'
import { cn } from 'cn'
import { SidebarTrigger } from '@/components/ui/sidebar-core'
import { copy } from '@/copy'
import { useMotionPrefs } from '@/lib/motion'
import { ShortcutsButton } from './ShortcutsButton'

export type AppHeaderProps = {
  title: React.ReactNode
  /** Chat header actions slot (Dimaag meter, ⋯). */
  actions?: React.ReactNode
  /** Quiz launcher trigger ([Quiz] in the chat header). */
  quiz?: React.ReactNode
  /** Pending auto-title: shimmer until `data-title` fills the title in. */
  titlePending?: boolean
  className?: string
}

/**
 * Chat header: sidebar trigger, title, desktop shortcuts button and actions
 * slot. Sticky at `z-header`. Top safe-area padding is owned by `AppFrame`
 * (`pt-[env(safe-area-inset-top)]`) so the header never double-pads on notched
 * devices. Character selection lives in the chatbox picker, not here.
 */
export function AppHeader({
  title,
  actions,
  quiz,
  titlePending = false,
  className,
}: AppHeaderProps) {
  const { reduced } = useMotionPrefs()
  const titleText = typeof title === 'string' && title.trim().length > 0 ? title : undefined

  return (
    <header
      data-slot="app-header"
      className={cn(
        'sticky top-0 z-header flex min-h-14 shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-border bg-background px-2 py-1 sm:px-4',
        className,
      )}
    >
      <SidebarTrigger
        aria-label={copy.sidebar.toggle}
        className="size-11 min-h-11 min-w-11 shrink-0 rounded-lg"
      />
      <div className="flex min-w-20 flex-1 items-center gap-2">
        <h1
          data-slot="app-header-title"
          data-pending={titlePending ? 'true' : undefined}
          aria-busy={titlePending ? 'true' : undefined}
          title={titleText}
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
      <div
        data-slot="app-header-actions"
        className="ms-auto flex min-w-0 max-w-full shrink-0 flex-wrap items-center justify-end gap-1.5"
      >
        <ShortcutsButton className="min-w-11" />
        {quiz ? (
          <div data-slot="app-header-quiz" className="flex shrink-0 items-center">
            {quiz}
          </div>
        ) : null}
        {actions ? (
          <div data-slot="app-header-slot" className="flex shrink-0 items-center gap-2">
            {actions}
          </div>
        ) : null}
      </div>
    </header>
  )
}
