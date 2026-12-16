import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useMotionPrefs } from '@/lib/motion'
import {
  LandingDemoContext,
  type DemoTab,
  type LandingDemoContextValue,
} from './demo-context'

export function LandingDemoProvider({ children }: { children: ReactNode }) {
  const { reduced } = useMotionPrefs()
  const [activeTab, setActiveTab] = useState<DemoTab>('chat')
  const [pulse, setPulse] = useState(0)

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
        document
          .querySelector<HTMLButtonElement>(`#demo-tab-${tab}`)
          ?.focus({ preventScroll: true })
      }, 40)
    },
    [reduced],
  )

  const value = useMemo<LandingDemoContextValue>(
    () => ({ activeTab, setActiveTab, openTab, pulse }),
    [activeTab, openTab, pulse],
  )

  return <LandingDemoContext.Provider value={value}>{children}</LandingDemoContext.Provider>
}
