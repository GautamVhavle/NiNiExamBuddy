import { createContext, useContext } from 'react'
import type { ThemeId } from '@shared/types'

export type DemoTab = 'chat' | 'quiz' | 'game' | 'cheatsheet' | 'visual' | 'flashcards'

export type LandingDemoContextValue = {
  activeTab: DemoTab
  setActiveTab: (tab: DemoTab) => void
  /** Selects a demo view (tool or chat), scrolls the hero stage into view and focuses it. */
  openTab: (tab: DemoTab) => void
  pulse: number
  /** Theme applied only to the homepage dashboard window (never saved to app settings). */
  demoTheme: ThemeId
  setDemoTheme: (theme: ThemeId) => void
  /** Bumps whenever a bento CTA wants the dashboard to announce its state. */
  themePulse: number
}

export const LandingDemoContext = createContext<LandingDemoContextValue | null>(null)

export function useLandingDemo(): LandingDemoContextValue {
  const value = useContext(LandingDemoContext)
  if (!value) throw new Error('useLandingDemo must be used inside LandingDemoProvider')
  return value
}
