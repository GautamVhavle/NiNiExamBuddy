import { useCallback, useMemo, useState, type ReactNode } from 'react'
import type { ThemeId } from '@shared/types'
import { useMotionPrefs } from '@/lib/motion'
import {
  LandingDemoContext,
  type DemoTab,
  type LandingDemoContextValue,
} from './demo-context'

const DEFAULT_DEMO_THEME: ThemeId = 'rough-copy'

export function LandingDemoProvider({ children }: { children: ReactNode }) {
  const { reduced } = useMotionPrefs()
  const [activeTab, setActiveTab] = useState<DemoTab>('chat')
  const [pulse, setPulse] = useState(0)
  const [demoTheme, setDemoThemeState] = useState<ThemeId>(DEFAULT_DEMO_THEME)
  const [themePulse, setThemePulse] = useState(0)

  const setDemoTheme = useCallback((theme: ThemeId) => {
    setDemoThemeState((previous) => {
      if (previous === theme) return previous
      setThemePulse((value) => value + 1)
      return theme
    })
  }, [])

  const openTab = useCallback(
    (tab: DemoTab) => {
      setActiveTab(tab)
      setPulse((value) => value + 1)
      window.setTimeout(() => {
        const stage = document.querySelector<HTMLElement>(
          '[data-slot="landing-hero-stage"]',
        )
        stage?.scrollIntoView({
          behavior: reduced ? 'auto' : 'smooth',
          block: 'start',
        })
        if (tab === 'chat') {
          document
            .querySelector<HTMLTextAreaElement>('#landing-demo-input')
            ?.focus({ preventScroll: true })
        } else {
          document
            .querySelector<HTMLElement>('[data-slot="landing-dashboard-view-title"]')
            ?.focus({ preventScroll: true })
        }
      }, 40)
    },
    [reduced],
  )

  const value = useMemo<LandingDemoContextValue>(
    () => ({
      activeTab,
      setActiveTab,
      openTab,
      pulse,
      demoTheme,
      setDemoTheme,
      themePulse,
    }),
    [activeTab, openTab, pulse, demoTheme, setDemoTheme, themePulse],
  )

  return <LandingDemoContext.Provider value={value}>{children}</LandingDemoContext.Provider>
}
