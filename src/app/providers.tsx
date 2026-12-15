import type * as React from 'react'
import { Suspense, lazy, useEffect, useState } from 'react'
import { MotionConfig } from 'motion/react'
import type { ThemeId } from '@shared/types'
import { initThemeRuntime, isDarkTheme, resolveTheme } from '@/app/theme'
import { useIsMobile } from '@/hooks/use-mobile'
import { useAfterRoutePaint } from '@/hooks/use-after-route-paint'
import { useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'

const Toaster = lazy(() =>
  import('@/components/ui/sonner').then((module) => ({ default: module.Toaster })),
)

/** Sonner theme is driven by our settings runtime, not next-themes. */
function useToasterTheme(): 'light' | 'dark' {
  const preference = useSettings((state) => state.theme)
  const [systemDark, setSystemDark] = useState(() => resolveTheme('system') === 'raat-2-baje')

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setSystemDark(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  const resolved: ThemeId =
    preference === 'system' ? (systemDark ? 'raat-2-baje' : 'rough-copy') : preference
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
    const root = document.documentElement
    root.dataset.motion = reduced ? 'reduced' : 'full'
    return () => {
      delete root.dataset.motion
    }
  }, [reduced])

  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>
      {children}
      {toastReady ? (
        <Suspense fallback={null}>
          <Toaster
            theme={toasterTheme}
            position={isMobile ? 'bottom-center' : 'bottom-right'}
            className="toaster group z-toast!"
            mobileOffset={{ bottom: 'calc(env(safe-area-inset-bottom) + 0.75rem)' }}
          />
        </Suspense>
      ) : null}
    </MotionConfig>
  )
}
