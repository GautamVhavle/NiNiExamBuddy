import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import type { CSSProperties, ComponentType } from 'react'
import {
  createBrowserRouter,
  Link,
  NavigationType,
  Outlet,
  useLocation,
  useNavigationType,
  useRouteError,
} from 'react-router'
import type { RouteObject } from 'react-router'
import { AppFrame } from '@/components/layout/AppFrame'
import { RouteAnnouncer } from '@/components/layout/RouteAnnouncer'
import { RouteLoadingScene } from '@/components/experience/RouteLoadingScene'
import { buttonVariants } from '@/components/ui/button'
import { SidebarProvider } from '@/components/ui/sidebar-core'
import { copy } from '@/copy'
import { useVoicePlayer } from '@/features/voice/player'
import { useAfterRoutePaint } from '@/hooks/use-after-route-paint'
import { duration, ease, useMotionPrefs } from '@/lib/motion'
import {
  isChunkLoadError,
  reloadForStaleChunk,
  reloadRequestedThisLoad,
  staleChunkError,
} from '@/app/chunk-reload'

type LazyPageModule = { default: ComponentType }

const lazyPage = (load: () => Promise<LazyPageModule>) => async () => {
  const module = await load()
  // A prevented `vite:preloadError` resolves the import with `undefined`; turn
  // that into a chunk error the boundary knows how to recover from.
  if (typeof module?.default !== 'function') throw staleChunkError()
  return { Component: module.default }
}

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

const TEXT_ENTRY_INPUT_TYPES = new Set([
  'date',
  'datetime-local',
  'email',
  'month',
  'number',
  'password',
  'search',
  'tel',
  'text',
  'time',
  'url',
  'week',
])

/** True only for controls the learner actually types into (not checkbox/file/button inputs). */
function isTypingTarget(node: Element | null): boolean {
  if (!(node instanceof HTMLElement)) return false
  if (node.isContentEditable || node.tagName === 'TEXTAREA') return true
  return node.tagName === 'INPUT' && TEXT_ENTRY_INPUT_TYPES.has((node as HTMLInputElement).type)
}

/** Base UI Dialog/Sheet/Drawer popups expose `data-open` while they are open. */
function hasOpenDialog(): boolean {
  return (
    document.querySelector(
      '[role="dialog"][data-open], [role="alertdialog"][data-open], [aria-modal="true"][data-open], dialog[open]',
    ) !== null
  )
}

/**
 * Shell layout route: SidebarProvider → AppFrame → route content.
 * Route content cross-fades with a 150 ms opacity fade driven from the route
 * change itself (docs/design-system.md §3.7). This deliberately avoids the
 * browser View Transitions API (`<ViewTransition>` / `::view-transition-*`):
 * those capture the whole `<main>` on every tab switch, can be skipped or
 * aborted by the browser (hidden tab, resize, interruption) and leave React's
 * commit half-applied — navigations then look stuck or freeze the page with
 * nothing logged. A Web Animations fade never blocks the commit, and reduced
 * motion skips it entirely.
 *
 * Also owns shell page identity: `RouteAnnouncer` announces pathname changes
 * once, and PUSH navigations move focus to `<main>` only when focus was lost
 * (body/detached node), never while typing, over an open dialog, on hash links
 * or on POP (back/forward keeps browser scroll restoration).
 */
function ShellLayout() {
  const { reduced } = useMotionPrefs()
  const shellReady = useAfterRoutePaint()
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()
  const mainRef = useRef<HTMLElement>(null)
  const lastAnimatedPath = useRef(pathname)
  const lastFocusPath = useRef(pathname)
  const lastFocusedRef = useRef<Element | null>(null)
  const providerStyle = { '--sidebar-width-icon': '3.75rem' } as CSSProperties

  // Leaving a route stops any playing character voice or cached sample.
  useEffect(() => {
    return () => {
      useVoicePlayer.getState().stop()
    }
  }, [pathname])

  // Remember the last focused control so we can tell whether the learner was
  // typing when the focused node got detached by a route change.
  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      lastFocusedRef.current = event.target instanceof Element ? event.target : null
    }
    document.addEventListener('focusin', onFocusIn, true)
    return () => document.removeEventListener('focusin', onFocusIn, true)
  }, [])

  useEffect(() => {
    if (lastAnimatedPath.current === pathname) return
    lastAnimatedPath.current = pathname
    if (reduced) return
    const node = mainRef.current
    if (!node || typeof node.animate !== 'function') return
    const animation = node.animate([{ opacity: 0.35 }, { opacity: 1 }], {
      duration: duration.fast * 1000,
      easing: `cubic-bezier(${ease.out.join(', ')})`,
    })
    return () => animation.cancel()
  }, [pathname, reduced])

  useEffect(() => {
    if (lastFocusPath.current === pathname) return
    lastFocusPath.current = pathname
    if (navigationType !== NavigationType.Push) return
    if (hash) return
    const active = document.activeElement
    const focusStillOnControl =
      active !== null &&
      active !== document.body &&
      active !== document.documentElement &&
      active.isConnected
    if (focusStillOnControl) return
    if (isTypingTarget(lastFocusedRef.current)) return
    if (hasOpenDialog()) return
    mainRef.current?.focus({ preventScroll: true })
  }, [hash, navigationType, pathname])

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
        <main
          ref={mainRef}
          id="main-content"
          tabIndex={-1}
          data-slot="shell-outlet"
          className="flex min-h-0 min-w-0 flex-1 flex-col outline-none"
        >
          <Outlet />
        </main>
      </AppFrame>
      <RouteAnnouncer />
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
    if (!chunkError) return
    // The vite:preloadError handler may have already started the reload; keep
    // showing the spinner while the fresh index.html is on its way.
    if (reloadRequestedThisLoad()) return
    if (!reloadForStaleChunk()) setReloadBlocked(true)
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
  return <RouteLoadingScene />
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
    path: 'flashcards',
    lazy: lazyPage(() =>
      import('@/features/studio/StudioLibraryPages').then((module) => ({
        default: module.FlashcardsRoute,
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
            // Onboarding is mandatory for every app route. `/welcome` stays a
            // sibling below so it remains reachable while onboarding is pending.
            lazy: lazyPage(() => import('@/features/auth/RequireOnboarding')),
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
            ],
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

/**
 * Path of a navigation waiting for its lazy route chunk. React Router updates
 * `state.navigation` before the chunk imports, so a stale-chunk reload can load
 * the tab the learner actually clicked instead of the previous page.
 */
export function pendingNavigationPath(): string | null {
  const navigation = router.state.navigation
  if (navigation.state === 'idle') return null
  const { pathname, search, hash } = navigation.location
  return `${pathname}${search}${hash}`
}
