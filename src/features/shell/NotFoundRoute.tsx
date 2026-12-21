// src/features/shell/NotFoundRoute.tsx, lazy 404 route so the 404 scene
// (EmptyState/Mascot/ThemeDoodles) doesn't sit in the entry chunk.
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from 'cn'
import { Mascot } from '@/components/brand/Mascot'
import { ThemeDoodles } from '@/components/experience/ThemeDoodles'
import { PageShell } from '@/components/layout/PageShell'
import { buttonVariants } from '@/components/ui/button'
import { SidebarTrigger } from '@/components/ui/sidebar-core'
import { copy } from '@/copy'

export type NotFoundSceneProps = {
  /** Optional header back control (the route passes the shell trigger). */
  back?: ReactNode
  className?: string
}

/**
 * Designed 404 scene (docs/design-system.md §7): live NiNi peeking over the
 * paper card with the existing not-found copy, framed by the active theme's
 * motif set. Primary "Ghar chal" goes home; secondary "Chat kholo" opens chat.
 */
export function NotFoundScene({ back, className }: NotFoundSceneProps) {
  return (
    <PageShell title={copy.a11y.routeNames.notFound} back={back} className={className}>
      <section
        data-slot="not-found-scene"
        className="relative isolate flex min-h-[min(36rem,calc(100dvh-9rem))] w-full min-w-0 flex-col items-center justify-center overflow-hidden px-1 py-8 sm:px-4"
      >
        <ThemeDoodles scene="notFound" className="absolute inset-0 opacity-40" />
        <div
          data-slot="not-found-card"
          className="relative z-10 flex w-full max-w-md min-w-0 flex-col items-center"
        >
          <div className="relative z-10 flex justify-center">
            <Mascot
              mood="peek"
              size="xl"
              interactive
              className="size-24 border-2 border-foreground/80 shadow-ink sm:size-28"
            />
          </div>
          <div className="-mt-11 w-full min-w-0 rounded-[1.75rem] border-2 border-foreground/80 bg-paper px-5 pt-16 pb-6 text-center text-foreground shadow-ink sm:px-7">
            <p
              data-slot="not-found-title"
              className="min-w-0 font-display text-2xl leading-tight wrap-break-word [overflow-wrap:anywhere] sm:text-[1.65rem]"
            >
              {copy.empty.notFound}
            </p>
            <div className="mt-5 flex min-w-0 flex-col items-stretch gap-2 sm:flex-row sm:justify-center">
              <Link
                to="/"
                className={cn(
                  buttonVariants({ variant: 'default' }),
                  'min-h-11 min-w-0 justify-center px-4 whitespace-normal',
                )}
              >
                {copy.empty.notFoundCta}
              </Link>
              <Link
                to="/chat"
                className={cn(
                  buttonVariants({ variant: 'outline' }),
                  'min-h-11 min-w-0 justify-center border-2 border-foreground/80 bg-background px-4 whitespace-normal shadow-ink hover:bg-muted pointer-fine:hover:translate-x-[2px] pointer-fine:hover:translate-y-[2px] pointer-fine:hover:shadow-none active:translate-x-0.5 active:translate-y-0.5 active:shadow-none motion-reduce:transform-none motion-reduce:transition-none',
                )}
              >
                {copy.empty.notFoundChat}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PageShell>
  )
}

export default function NotFoundRoute() {
  return (
    <NotFoundScene
      back={<SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />}
    />
  )
}
