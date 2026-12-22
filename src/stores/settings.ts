import type { ThemeId, TierId } from '@shared/types'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import { DEFAULT_TIER, TIERS } from '@shared/tiers'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { createScopedStateStorage } from '@/lib/user-scope'

export type FontScale = 'sm' | 'md' | 'lg'
export type Density = 'cozy' | 'compact'
export type ChatWidth = 'focused' | 'wide'
export type MotionPref = 'system' | 'full' | 'reduced'
export type CopyTone = 'masti' | 'seedha'
export type PaperStyle = 'ruled' | 'plain'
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
  memes: boolean
  idleNudges: boolean
  memoryEnabled: boolean
  selfLearnEnabled: boolean
  gamification: boolean
  dailyGoal: DailyGoal
  copyTone: CopyTone
  browserNotifications: boolean
  paperStyle: PaperStyle
  defaultPersonaId: string
  defaultTier: TierId
  onboarding: OnboardingState
  set: (patch: Partial<Omit<Settings, 'set' | 'reset'>>) => void
  reset: () => void
}

export type SettingsData = Omit<Settings, 'set' | 'reset'>

export const DEFAULT_SETTINGS: SettingsData = {
  theme: 'rough-copy',
  fontScale: 'md',
  density: 'cozy',
  chatWidth: 'wide',
  motion: 'system',
  haptics: true,
  highlighter: true,
  showReasoning: true,
  enterToSend: true,
  suggestions: true,
  memes: true,
  idleNudges: true,
  memoryEnabled: true,
  selfLearnEnabled: true,
  gamification: false,
  dailyGoal: 20,
  copyTone: 'masti',
  browserNotifications: false,
  paperStyle: 'ruled',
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
  memes: state.memes,
  idleNudges: state.idleNudges,
  memoryEnabled: state.memoryEnabled,
  selfLearnEnabled: state.selfLearnEnabled,
  gamification: state.gamification,
  dailyGoal: state.dailyGoal,
  copyTone: state.copyTone,
  browserNotifications: state.browserNotifications,
  paperStyle: state.paperStyle,
  defaultPersonaId: state.defaultPersonaId,
  defaultTier: state.defaultTier,
  onboarding: state.onboarding,
})

const THEME_VALUES: readonly (ThemeId | 'system')[] = [
  'system',
  'rough-copy',
  'raat-2-baje',
  'chalk-duster',
  'bubblegum',
  'mango-lassi',
  'diwali-dhamaka',
]
const FONT_SCALES: readonly FontScale[] = ['sm', 'md', 'lg']
const DENSITIES: readonly Density[] = ['cozy', 'compact']
const CHAT_WIDTHS: readonly ChatWidth[] = ['focused', 'wide']
const MOTIONS: readonly MotionPref[] = ['system', 'full', 'reduced']
const COPY_TONES: readonly CopyTone[] = ['masti', 'seedha']
const PAPER_STYLES: readonly PaperStyle[] = ['ruled', 'plain']
const DAILY_GOALS: readonly DailyGoal[] = [20, 50, 100]
const ONBOARDING_STATES: readonly OnboardingState[] = ['pending', 'done', 'skipped']

const oneOf = <T>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback

const boolOr = (value: unknown, fallback: boolean): boolean =>
  typeof value === 'boolean' ? value : fallback

/** Coerce untrusted persisted settings (old/edited localStorage) back into safe values. */
const sanitizeSettings = (persisted: unknown): SettingsData => {
  if (!persisted || typeof persisted !== 'object') return { ...DEFAULT_SETTINGS }
  const raw = persisted as Record<string, unknown>
  const persona = typeof raw.defaultPersonaId === 'string' ? raw.defaultPersonaId.trim() : ''
  const tier = typeof raw.defaultTier === 'string' && Object.hasOwn(TIERS, raw.defaultTier)
    ? (raw.defaultTier as TierId)
    : DEFAULT_TIER
  return {
    theme: oneOf(raw.theme, THEME_VALUES, DEFAULT_SETTINGS.theme),
    fontScale: oneOf(raw.fontScale, FONT_SCALES, DEFAULT_SETTINGS.fontScale),
    density: oneOf(raw.density, DENSITIES, DEFAULT_SETTINGS.density),
    chatWidth: oneOf(raw.chatWidth, CHAT_WIDTHS, DEFAULT_SETTINGS.chatWidth),
    motion: oneOf(raw.motion, MOTIONS, DEFAULT_SETTINGS.motion),
    haptics: boolOr(raw.haptics, DEFAULT_SETTINGS.haptics),
    highlighter: boolOr(raw.highlighter, DEFAULT_SETTINGS.highlighter),
    showReasoning: boolOr(raw.showReasoning, DEFAULT_SETTINGS.showReasoning),
    enterToSend: boolOr(raw.enterToSend, DEFAULT_SETTINGS.enterToSend),
    suggestions: boolOr(raw.suggestions, DEFAULT_SETTINGS.suggestions),
    memes: boolOr(raw.memes, DEFAULT_SETTINGS.memes),
    idleNudges: boolOr(raw.idleNudges, DEFAULT_SETTINGS.idleNudges),
    memoryEnabled: boolOr(raw.memoryEnabled, DEFAULT_SETTINGS.memoryEnabled),
    selfLearnEnabled: boolOr(raw.selfLearnEnabled, DEFAULT_SETTINGS.selfLearnEnabled),
    gamification: boolOr(raw.gamification, DEFAULT_SETTINGS.gamification),
    dailyGoal: oneOf(raw.dailyGoal, DAILY_GOALS, DEFAULT_SETTINGS.dailyGoal),
    copyTone: oneOf(raw.copyTone, COPY_TONES, DEFAULT_SETTINGS.copyTone),
    browserNotifications: boolOr(raw.browserNotifications, DEFAULT_SETTINGS.browserNotifications),
    paperStyle: oneOf(raw.paperStyle, PAPER_STYLES, DEFAULT_SETTINGS.paperStyle),
    defaultPersonaId: persona.length > 0 ? persona : DEFAULT_SETTINGS.defaultPersonaId,
    defaultTier: tier,
    onboarding: oneOf(raw.onboarding, ONBOARDING_STATES, DEFAULT_SETTINGS.onboarding),
  }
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
      storage: createJSONStorage(createScopedStateStorage),
      version: 6,
      partialize: toData,
      migrate: (persisted, version) => {
        const next = sanitizeSettings(persisted)
        // v2: gamification is opt-in, so existing users start with it off.
        if (version < 2) next.gamification = false
        // v3: browser notifications default off until the learner opts in.
        if (version < 3) next.browserNotifications = false
        // v4: light mode is the default until the learner explicitly picks a theme.
        if (version < 4 && next.theme === 'system') next.theme = 'rough-copy'
        // v5: Wide is the default chat column; the old default Focused follows.
        if (version < 5 && next.chatWidth === 'focused') next.chatWidth = 'wide'
        // v6: self-learning defaults on (sanitize already fills missing keys with true).
        return next
      },
      merge: (persisted, current) => ({ ...current, ...sanitizeSettings(persisted) }),
    },
  ),
)

// Persisted settings are shared by every open tab (quiz and studio open in new
// tabs). Without this, a tab opened before the intro finished would write its
// stale `onboarding: 'pending'` back on its next settings change.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    // Also matches account-scoped keys (`u:<hash>:nini:settings`).
    if (!event.key?.endsWith('nini:settings') || event.storageArea !== window.localStorage) return
    void useSettings.persist.rehydrate()
  })
}
