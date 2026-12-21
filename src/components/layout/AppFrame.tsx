import { Suspense, lazy, useRef } from 'react'
import type * as React from 'react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { OfflineNotice } from '@/components/experience/OfflineNotice'
import { useAfterRoutePaint } from '@/hooks/use-after-route-paint'
import { useVisualViewportFrame } from '@/hooks/use-visual-viewport'

// Storage health pulls Dexie + backup code; mount it after first paint instead
// of holding the whole shell behind the database layer. Shows only on failure.
const StorageBanner = lazy(() =>
  import('@/features/shell/StorageBanner').then((module) => ({
    default: module.StorageBanner,
  })),
)

export type AppFrameProps = React.ComponentProps<'div'> & {
  /** Sidebar region (shadcn Sidebar or placeholder). Hidden off-canvas by the Sidebar itself on phones. */
  sidebar?: React.ReactNode
}

/**
 * Outer shell scaffold (docs/design-system.md §4): sidebar + main region,
 * `h-dvh`, top safe-area padding and the z-layer base for route content.
 */
export function AppFrame({ sidebar, className, children, ...props }: AppFrameProps) {
  const bannerReady = useAfterRoutePaint()
  const frameRef = useRef<HTMLDivElement>(null)
  useVisualViewportFrame(frameRef)
  return (
    <div
      ref={frameRef}
      data-slot="app-frame"
      className={cn(
        'relative flex h-dvh w-full overflow-hidden bg-background pt-[env(safe-area-inset-top)] text-foreground',
        className,
      )}
      {...props}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-toast focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-lg focus:border focus:border-ring focus:bg-primary focus:px-3 focus:text-sm focus:font-medium focus:text-primary-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        {copy.common.skipToContent}
      </a>
      {sidebar}
      <div
        data-slot="app-frame-main"
        className="relative z-base flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
      >
        <OfflineNotice />
        {bannerReady ? (
          <Suspense fallback={null}>
            <StorageBanner />
          </Suspense>
        ) : null}
        {children}
      </div>
    </div>
  )
}
