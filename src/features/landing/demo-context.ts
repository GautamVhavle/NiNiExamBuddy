import { createContext, useContext } from 'react'

export type DemoTab = 'chat' | 'quiz' | 'game' | 'cheatsheet' | 'visual' | 'flashcards'

export type LandingDemoContextValue = {
  activeTab: DemoTab
  setActiveTab: (tab: DemoTab) => void
  /** Selects a demo tab, scrolls the hero stage into view and focuses the tab. */
  openTab: (tab: DemoTab) => void
  pulse: number
}

export const LandingDemoContext = createContext<LandingDemoContextValue | null>(null)

export function useLandingDemo(): LandingDemoContextValue {
  const value = useContext(LandingDemoContext)
  if (!value) throw new Error('useLandingDemo must be used inside LandingDemoProvider')
  return value
}
