import { ViewTransition } from 'react'
import type { CSSProperties, ComponentType } from 'react'
import { createBrowserRouter, Link, Outlet, useRouteError } from 'react-router'
import type { RouteObject } from 'react-router'
import { AppFrame } from '@/components/layout/AppFrame'
import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { PageShell } from '@/components/layout/PageShell'
import { buttonVariants } from '@/components/ui/button'
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { Spinner } from '@/components/ui/spinner'
import { AppSidebar } from '@/features/shell/AppSidebar'
import { RankBanner } from '@/features/progress/RankBanner'
import { copy } from '@/copy'
import { useMotionPrefs } from '@/lib/motion'

type LazyPageModule = { default: ComponentType }

const lazyPage = (load: () => Promise<LazyPageModule>) => async () => ({
  Component: (await load()).default,
})

/**
 * Shell layout route: SidebarProvider → AppFrame → route content.
 * Route content cross-fades via React's `<ViewTransition>` (the React Router v8
 * replacement for the deprecated `viewTransition` prop); reduced motion turns
 * the transition off by deactivating the view-transition name.
 */
function ShellLayout() {
  const { reduced } = useMotionPrefs()
  const providerStyle = { '--sidebar-width-icon': '3.75rem' } as CSSProperties

  return (
    <SidebarProvider className="h-dvh min-h-0" style={providerStyle}>
      <AppFrame sidebar={<AppSidebar />} className="min-w-0 flex-1">
        <ViewTransition default={reduced ? 'none' : undefined}>
          <div data-slot="shell-outlet" className="flex min-h-0 min-w-0 flex-1 flex-col">
            <Outlet />
          </div>
        </ViewTransition>
      </AppFrame>
      <RankBanner />
    </SidebarProvider>
  )
}

/** Route-level error boundary: ErrorState + retry + "Ghar chal". */
function RouteError() {
  const error = useRouteError()

  return (
    <div
      data-slot="route-error"
      className="flex min-h-dvh w-full min-w-0 flex-col items-center justify-center overflow-y-auto bg-background p-4 text-foreground sm:p-6"
    >
      <ErrorState
        className="w-full max-w-xl"
        error={error}
        onRetry={() => window.location.reload()}
        actions={
          <Link to="/" className={buttonVariants({ variant: 'outline', className: 'min-h-11' })}>
            {copy.empty.notFoundCta}
          </Link>
        }
      />
    </div>
  )
}

/** Shown while a lazy route module loads on first paint. */
function RouteLoading() {
  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-background text-foreground">
      <Spinner aria-label={copy.empty.loading.skeletonAria} className="size-6 text-muted-foreground" />
    </div>
  )
}

function NotFoundRoute() {
  return (
    <PageShell
      title="404"
      back={<SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />}
    >
      <EmptyState
        mood="sleepy"
        title={copy.empty.notFound}
        actions={
          <Link to="/" className={buttonVariants({ className: 'min-h-11 px-4' })}>
            {copy.empty.notFoundCta}
          </Link>
        }
      />
    </PageShell>
  )
}

const shellRoutes: RouteObject[] = [
  {
    // Shared layout route for `/` and `/c/:threadId`: ChatRoute reads the leaf
    // `threadId` param itself and stays mounted across the first-send replace
    // navigation, so ChatView (keyed by its stable thread id) doesn't remount.
    lazy: lazyPage(() => import('@/features/chat/ChatRoute')),
    children: [
      { index: true, element: null },
      { path: 'c/:threadId', element: null },
    ],
    ErrorBoundary: RouteError,
  },
  {
    path: 'welcome',
    lazy: lazyPage(() => import('@/features/soul/WelcomeRoute')),
    ErrorBoundary: RouteError,
  },
  {
    path: 'library',
    lazy: lazyPage(() => import('@/features/study/LibraryRoute')),
    ErrorBoundary: RouteError,
  },
  {
    path: 'characters',
    lazy: lazyPage(() => import('@/features/personas/CharactersRoute')),
    ErrorBoundary: RouteError,
  },
  {
    path: 'characters/new',
    lazy: lazyPage(() => import('@/features/personas/CharacterEditor')),
    ErrorBoundary: RouteError,
  },
  {
    path: 'characters/:id',
    lazy: lazyPage(() => import('@/features/personas/CharacterEditor')),
    ErrorBoundary: RouteError,
  },
  {
    path: 'progress',
    lazy: lazyPage(() => import('@/features/progress/ProgressRoute')),
    ErrorBoundary: RouteError,
  },
  {
    path: 'settings/:section?',
    lazy: lazyPage(() => import('@/features/settings/SettingsRoute')),
    ErrorBoundary: RouteError,
  },
  { path: '*', Component: NotFoundRoute },
]

const routes: RouteObject[] = [
  {
    element: <ShellLayout />,
    ErrorBoundary: RouteError,
    hydrateFallbackElement: <RouteLoading />,
    children: shellRoutes,
  },
  ...(import.meta.env.DEV
    ? [
        {
          path: 'dev/kitchen-sink',
          lazy: lazyPage(() => import('@/features/dev/KitchenSink')),
          ErrorBoundary: RouteError,
          hydrateFallbackElement: <RouteLoading />,
        } satisfies RouteObject,
      ]
    : []),
]

export const router = createBrowserRouter(routes)
