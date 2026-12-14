import type { ThemeId, TierId } from '@shared/types'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import { DEFAULT_TIER } from '@shared/tiers'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type FontScale = 'sm' | 'md' | 'lg'
export type Density = 'cozy' | 'compact'
export type ChatWidth = 'focused' | 'wide'
export type MotionPref = 'system' | 'full' | 'reduced'
export type CopyTone = 'masti' | 'seedha'
export type DailyGoal = 20 | 50 | 100
export type OnboardingState = 'pending' | 'done' | 'skipped'

export type Settings = {
  theme: ThemeId | 'system'
  fontScale: FontScale
  density: Density
  chatWidth: ChatWidth
  motion: MotionPref
  haptics: boolean
  highlighter: boolean
  showReasoning: boolean
  enterToSend: boolean
  suggestions: boolean
  idleNudges: boolean
  memoryEnabled: boolean
  gamification: boolean
  dailyGoal: DailyGoal
  copyTone: CopyTone
  defaultPersonaId: string
  defaultTier: TierId
  onboarding: OnboardingState
  set: (patch: Partial<Omit<Settings, 'set' | 'reset'>>) => void
  reset: () => void
}

export type SettingsData = Omit<Settings, 'set' | 'reset'>

export const DEFAULT_SETTINGS: SettingsData = {
  theme: 'system',
  fontScale: 'md',
  density: 'cozy',
  chatWidth: 'focused',
  motion: 'system',
  haptics: true,
  highlighter: true,
  showReasoning: true,
  enterToSend: true,
  suggestions: true,
  idleNudges: true,
  memoryEnabled: true,
  gamification: true,
  dailyGoal: 20,
  copyTone: 'masti',
  defaultPersonaId: DEFAULT_PERSONA_ID,
  defaultTier: DEFAULT_TIER,
  onboarding: 'pending',
}

const toData = (state: Settings): SettingsData => ({
  theme: state.theme,
  fontScale: state.fontScale,
  density: state.density,
  chatWidth: state.chatWidth,
  motion: state.motion,
  haptics: state.haptics,
  highlighter: state.highlighter,
  showReasoning: state.showReasoning,
  enterToSend: state.enterToSend,
  suggestions: state.suggestions,
  idleNudges: state.idleNudges,
  memoryEnabled: state.memoryEnabled,
  gamification: state.gamification,
  dailyGoal: state.dailyGoal,
  copyTone: state.copyTone,
  defaultPersonaId: state.defaultPersonaId,
  defaultTier: state.defaultTier,
  onboarding: state.onboarding,
})

const mergeWithDefaults = (persisted: unknown): SettingsData => {
  if (!persisted || typeof persisted !== 'object') return { ...DEFAULT_SETTINGS }
  return { ...DEFAULT_SETTINGS, ...(persisted as Partial<SettingsData>) }
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (patch) => set(patch),
      reset: () => set(DEFAULT_SETTINGS),
    }),
    {
      name: 'nini:settings',
      version: 1,
      partialize: toData,
      migrate: (persisted) => mergeWithDefaults(persisted),
    },
  ),
)
