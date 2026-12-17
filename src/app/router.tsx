import { Suspense, ViewTransition, lazy, useEffect, useState } from 'react'
import type { CSSProperties, ComponentType } from 'react'
import { createBrowserRouter, Link, Outlet, useRouteError } from 'react-router'
import type { RouteObject } from 'react-router'
import { AppFrame } from '@/components/layout/AppFrame'
import { buttonVariants } from '@/components/ui/button'
import { SidebarProvider } from '@/components/ui/sidebar-core'
import { Spinner } from '@/components/ui/spinner'
import { copy } from '@/copy'
import { useAfterRoutePaint } from '@/hooks/use-after-route-paint'
import { useMotionPrefs } from '@/lib/motion'
import { isChunkLoadError, reloadForStaleChunk } from '@/app/chunk-reload'

type LazyPageModule = { default: ComponentType }

const lazyPage = (load: () => Promise<LazyPageModule>) => async () => ({
  Component: (await load()).default,
})

// Shell-only chunks: sidebar (threads, command search) and the rank banner
// (confetti + motion) stay out of the entry chunk; placeholders hold layout.
const AppSidebar = lazy(() =>
  import('@/features/shell/AppSidebar').then((module) => ({ default: module.AppSidebar })),
)
const RankBanner = lazy(() =>
  import('@/features/progress/RankBanner').then((module) => ({
    default: module.RankBanner,
  })),
)
const ErrorState = lazy(() =>
  import('@/components/layout/ErrorState').then((module) => ({
    default: module.ErrorState,
  })),
)

function SidebarFallback() {
  return (
    <aside
      aria-hidden="true"
      data-slot="sidebar-fallback"
      className="hidden h-dvh w-64 shrink-0 border-r border-sidebar-border bg-sidebar md:block"
    />
  )
}

/**
 * Shell layout route: SidebarProvider → AppFrame → route content.
 * Route content cross-fades via React's `<ViewTransition>` (the React Router v8
 * replacement for the deprecated `viewTransition` prop); reduced motion turns
 * the transition off by deactivating the view-transition name.
 */
function ShellLayout() {
  const { reduced } = useMotionPrefs()
  const shellReady = useAfterRoutePaint()
  const providerStyle = { '--sidebar-width-icon': '3.75rem' } as CSSProperties

  return (
    <SidebarProvider className="h-dvh min-h-0" style={providerStyle}>
      <AppFrame
        sidebar={
          shellReady ? (
            <Suspense fallback={<SidebarFallback />}>
              <AppSidebar />
            </Suspense>
          ) : (
            <SidebarFallback />
          )
        }
        className="min-w-0 flex-1"
      >
        <ViewTransition default={reduced ? 'none' : undefined}>
          <main
            id="main-content"
            tabIndex={-1}
            data-slot="shell-outlet"
            className="flex min-h-0 min-w-0 flex-1 flex-col outline-none"
          >
            <Outlet />
          </main>
        </ViewTransition>
      </AppFrame>
      {shellReady ? (
        <Suspense fallback={null}>
          <RankBanner />
        </Suspense>
      ) : null}
    </SidebarProvider>
  )
}

/** Route-level error boundary: ErrorState + retry + "Ghar chal". */
function RouteError() {
  const error = useRouteError()
  // Stale chunk after a redeploy: reload once instead of showing an error page.
  const chunkError = isChunkLoadError(error)
  const [reloadBlocked, setReloadBlocked] = useState(false)
  useEffect(() => {
    if (chunkError && !reloadForStaleChunk()) setReloadBlocked(true)
  }, [chunkError])

  if (chunkError && !reloadBlocked) return <RouteLoading />

  return (
    <div
      data-slot="route-error"
      className="flex min-h-dvh w-full min-w-0 flex-col items-center justify-center overflow-y-auto overscroll-contain bg-background p-4 text-foreground sm:p-6"
    >
      <Suspense
        fallback={
          <p role="alert" className="min-w-0 text-sm text-muted-foreground">
            {copy.errors.generic}
          </p>
        }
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
      </Suspense>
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

const shellRoutes: RouteObject[] = [
  {
    // Shared layout route for `/chat` and `/c/:threadId`: ChatRoute reads the
    // leaf `threadId` param itself and stays mounted across the first-send
    // replace navigation, so ChatView (keyed by its stable thread id) doesn't
    // remount.
    lazy: lazyPage(() => import('@/features/chat/ChatRoute')),
    children: [
      { path: 'chat', element: null },
      { path: 'c/:threadId', element: null },
    ],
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
    path: 'chats',
    lazy: lazyPage(() => import('@/features/chats/AllChatsRoute')),
  },
  {
    path: 'f/:folderId',
    lazy: lazyPage(() => import('@/features/folders/FolderRoute')),
    ErrorBoundary: RouteError,
  },
  {
    path: 'progress',
    lazy: lazyPage(() => import('@/features/progress/ProgressRoute')),
    ErrorBoundary: RouteError,
  },
  {
    path: 'games',
    lazy: lazyPage(() =>
      import('@/features/studio/StudioLibraryPages').then((module) => ({
        default: module.GamesRoute,
      })),
    ),
    ErrorBoundary: RouteError,
  },
  {
    path: 'cheatsheets',
    lazy: lazyPage(() =>
      import('@/features/studio/StudioLibraryPages').then((module) => ({
        default: module.CheatSheetsRoute,
      })),
    ),
    ErrorBoundary: RouteError,
  },
  {
    path: 'visualisations',
    lazy: lazyPage(() =>
      import('@/features/studio/StudioLibraryPages').then((module) => ({
        default: module.VisualisationsRoute,
      })),
    ),
    ErrorBoundary: RouteError,
  },
  {
    path: 'settings/:section?',
    lazy: lazyPage(() => import('@/features/settings/SettingsRoute')),
    ErrorBoundary: RouteError,
  },
  {
    path: '*',
    lazy: lazyPage(() => import('@/features/shell/NotFoundRoute')),
    ErrorBoundary: RouteError,
  },
]

const routes: RouteObject[] = [
  {
    // Public marketing landing page; the app lives at `/chat` and `/c/:id`.
    path: '/',
    lazy: lazyPage(() => import('@/features/landing/LandingRoute')),
    ErrorBoundary: RouteError,
    hydrateFallbackElement: <RouteLoading />,
  },
  {
    // Auth0 SDK layout (lazy so the landing/entry chunks stay SDK-free):
    // `/login`, `/callback` and every protected app route render under it.
    lazy: lazyPage(() => import('@/features/auth/AuthLayout')),
    ErrorBoundary: RouteError,
    hydrateFallbackElement: <RouteLoading />,
    children: [
      {
        path: 'login',
        lazy: lazyPage(() => import('@/features/auth/LoginRoute')),
        ErrorBoundary: RouteError,
      },
      {
        path: 'callback',
        lazy: lazyPage(() => import('@/features/auth/CallbackRoute')),
        ErrorBoundary: RouteError,
      },
      {
        // Protected layout: waits for the session, redirects guests to `/login`.
        lazy: lazyPage(() => import('@/features/auth/RequireAuth')),
        ErrorBoundary: RouteError,
        hydrateFallbackElement: <RouteLoading />,
        children: [
          {
            path: 'quiz',
            lazy: lazyPage(() => import('@/features/quiz/QuizPlayRoute')),
            ErrorBoundary: RouteError,
            hydrateFallbackElement: <RouteLoading />,
          },
          {
            // Studio artifact opened in its own tab (still sandboxed in ArtifactFrame).
            path: 'studio/:kind/:id',
            lazy: lazyPage(() =>
              import('@/features/studio/StudioOpenRoute').then((module) => ({
                default: module.StudioOpenRoute,
              })),
            ),
            ErrorBoundary: RouteError,
            hydrateFallbackElement: <RouteLoading />,
          },
          {
            element: <ShellLayout />,
            ErrorBoundary: RouteError,
            hydrateFallbackElement: <RouteLoading />,
            children: shellRoutes,
          },
          {
            // First-run "Pehle intro" lives outside the app shell: full screen,
            // no sidebar inviting the learner to wander off mid-flow.
            path: 'welcome',
            lazy: lazyPage(() => import('@/features/soul/WelcomeRoute')),
            ErrorBoundary: RouteError,
            hydrateFallbackElement: <RouteLoading />,
          },
        ],
      },
    ],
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
