import type * as React from 'react'
import { cn } from 'cn'
import { StorageBanner } from '@/features/shell/StorageBanner'

export type AppFrameProps = React.ComponentProps<'div'> & {
  /** Sidebar region (shadcn Sidebar or placeholder). Hidden off-canvas by the Sidebar itself on phones. */
  sidebar?: React.ReactNode
}

/**
 * Outer shell scaffold (docs/design-system.md §4): sidebar + main region,
 * `h-dvh`, top safe-area padding and the z-layer base for route content.
 */
export function AppFrame({ sidebar, className, children, ...props }: AppFrameProps) {
  return (
    <div
      data-slot="app-frame"
      className={cn(
        'relative flex h-dvh w-full overflow-hidden bg-background pt-[env(safe-area-inset-top)] text-foreground',
        className,
      )}
      {...props}
    >
      {sidebar}
      <div
        data-slot="app-frame-main"
        className="relative z-base flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
      >
        <StorageBanner />
        {children}
      </div>
    </div>
  )
}
