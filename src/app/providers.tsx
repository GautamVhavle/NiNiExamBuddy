import type * as React from 'react'
import { Suspense, lazy, useEffect, useState } from 'react'
import { MotionConfig } from 'motion/react'
import type { ThemeId } from '@shared/types'
import { initThemeRuntime, isDarkTheme, resolveTheme } from '@/app/theme'
import { SplashGate } from '@/components/experience/SplashScreen'
import { useIsMobile } from '@/hooks/use-mobile'
import { useAfterRoutePaint } from '@/hooks/use-after-route-paint'
import { useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'
import { QuizStatusBridge } from '@/features/quiz/QuizStatusBridge'

const Toaster = lazy(() =>
  import('@/components/ui/sonner').then((module) => ({ default: module.Toaster })),
)
const StudioViewerHost = lazy(() =>
  import('@/features/studio/StudioViewerHost').then((module) => ({
    default: module.StudioViewerHost,
  })),
)

/** Sonner theme is driven by our settings runtime, not next-themes. */
function useToasterTheme(): 'light' | 'dark' {
  const preference = useSettings((state) => state.theme)
  const [resolved, setResolved] = useState<ThemeId>(() => resolveTheme(preference))

  useEffect(() => {
    const update = () => setResolved(resolveTheme(preference))
    update()
    if (typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [preference])

  return isDarkTheme(resolved) ? 'dark' : 'light'
}

export type AppProvidersProps = {
  children: React.ReactNode
}

/**
 * App-level providers: theme runtime, MotionConfig (reduced motion from OS +
 * settings) and the sonner Toaster (bottom-centre on phones, bottom-right on
 * desktop per docs/design-system.md §6). Tooltips carry their own delay on
 * TooltipTrigger so the heavy Base UI tooltip/positioner stays out of entry.
 */
export function AppProviders({ children }: AppProvidersProps) {
  const { reduced } = useMotionPrefs()
  const isMobile = useIsMobile()
  const toasterTheme = useToasterTheme()
  const toastReady = useAfterRoutePaint()

  useEffect(() => initThemeRuntime(), [])

  useEffect(() => {
    void import('@/lib/repos/notebooks')
      .then((module) => module.ensureStarterFolders())
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.motion = reduced ? 'reduced' : 'full'
    return () => {
      delete root.dataset.motion
    }
  }, [reduced])

  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'user'}>
      <SplashGate>
        {children}
        <QuizStatusBridge />
        {toastReady ? (
          <Suspense fallback={null}>
            <StudioViewerHost />
          </Suspense>
        ) : null}
        {toastReady ? (
          <Suspense fallback={null}>
            <Toaster
              theme={toasterTheme}
              position={isMobile ? 'bottom-center' : 'bottom-right'}
              className="toaster group z-toast!"
              // Long Hinglish wraps inside a viewport-capped width (sonner already
              // sets overflow-wrap: anywhere); phones use sonner's full-width
              // calc(100% - 2 * mobile offset) rule below 600 px.
              style={{ '--width': 'min(24rem, calc(100vw - 2rem))' } as React.CSSProperties}
              // Bottom offsets always clear the home indicator and the chat
              // composer bar (`--toast-lift`, written by ChatView, cleared on unmount).
              offset={{ bottom: 'calc(env(safe-area-inset-bottom) + 1rem + var(--toast-lift, 0px))' }}
              mobileOffset={{
                bottom: 'calc(env(safe-area-inset-bottom) + 0.75rem + var(--toast-lift, 0px))',
              }}
            />
          </Suspense>
        ) : null}
      </SplashGate>
    </MotionConfig>
  )
}
