import type { ThemeId } from '@shared/types'
import { useSettings } from '@/stores/settings'
import type { ChatWidth, Density, FontScale, PaperStyle } from '@/stores/settings'

export type ThemeMode = 'light' | 'dark'

export type ThemeMeta = {
  id: ThemeId
  label: string
  mode: ThemeMode
  /** Paper colour from PLAN.md §3, used for <meta name="theme-color">. */
  paper: string
}

export const THEMES: Record<ThemeId, ThemeMeta> = {
  'rough-copy': { id: 'rough-copy', label: 'Rough Copy', mode: 'light', paper: '#F4F7FF' },
  'raat-2-baje': { id: 'raat-2-baje', label: 'Raat 2 Baje', mode: 'dark', paper: '#0F1226' },
  'chalk-duster': { id: 'chalk-duster', label: 'Chalk & Duster', mode: 'dark', paper: '#1E3A2F' },
  bubblegum: { id: 'bubblegum', label: 'Bubblegum Backbencher', mode: 'light', paper: '#FFF0F7' },
  'mango-lassi': { id: 'mango-lassi', label: 'Mango Lassi', mode: 'light', paper: '#FFF8E6' },
  'diwali-dhamaka': { id: 'diwali-dhamaka', label: 'Diwali Dhamaka', mode: 'dark', paper: '#1A0B12' },
}

const DARK_QUERY = '(prefers-color-scheme: dark)'

const hasDom = () => typeof window !== 'undefined' && typeof document !== 'undefined'

export const isDarkTheme = (theme: ThemeId): boolean => THEMES[theme].mode === 'dark'

/** Resolve a persisted theme preference to a concrete theme id. */
export function resolveTheme(theme: ThemeId | 'system'): ThemeId {
  if (theme !== 'system' && Object.hasOwn(THEMES, theme)) return theme
  if (!hasDom() || typeof window.matchMedia !== 'function') return 'rough-copy'
  return window.matchMedia(DARK_QUERY).matches ? 'raat-2-baje' : 'rough-copy'
}

/** Apply theme id, .dark class and <meta name="theme-color"> to the document. */
export function applyTheme(theme: ThemeId | 'system'): ThemeId {
  const resolved = resolveTheme(theme)
  if (!hasDom()) return resolved

  const root = document.documentElement
  root.dataset.theme = resolved
  root.classList.toggle('dark', isDarkTheme(resolved))

  const paper = THEMES[resolved].paper
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (!meta) {
    meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.appendChild(meta)
  }
  meta.content = paper

  return resolved
}

export type Appearance = {
  theme: ThemeId | 'system'
  fontScale: FontScale
  density: Density
  chatWidth: ChatWidth
  paperStyle: PaperStyle
}

/** Apply theme + font scale + density (+ chat column width) in one call. */
export function applyAppearance(appearance: Appearance = useSettings.getState()): ThemeId {
  const resolved = applyTheme(appearance.theme)
  if (!hasDom()) return resolved

  const root = document.documentElement
  root.dataset.fontScale = appearance.fontScale
  root.dataset.density = appearance.density
  root.dataset.chatWidth = appearance.chatWidth
  root.dataset.paperStyle = appearance.paperStyle

  return resolved
}

/**
 * Start the appearance runtime: apply persisted settings, re-apply on store
 * changes and follow OS colour-scheme changes while theme is 'system'.
 * Returns a cleanup function.
 */
export function initThemeRuntime(): () => void {
  if (!hasDom()) return () => {}

  applyAppearance(useSettings.getState())

  const unsubscribe = useSettings.subscribe((state, prev) => {
    if (
      state.theme !== prev.theme ||
      state.fontScale !== prev.fontScale ||
      state.density !== prev.density ||
      state.chatWidth !== prev.chatWidth ||
      state.paperStyle !== prev.paperStyle
    ) {
      applyAppearance(state)
    }
  })

  const media = typeof window.matchMedia === 'function' ? window.matchMedia(DARK_QUERY) : null
  const onSchemeChange = () => {
    if (useSettings.getState().theme === 'system') applyTheme('system')
  }
  media?.addEventListener('change', onSchemeChange)

  return () => {
    unsubscribe()
    media?.removeEventListener('change', onSchemeChange)
  }
}
