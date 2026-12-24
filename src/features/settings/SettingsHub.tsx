// SettingsHub.tsx, presentational "Tera desk" hub (Task 10.1,
// docs/design-system.md §7 Settings): grouped section cards for the phone
// home list, the desktop sticky paper index with an active highlighter row,
// and the small hero line with avatar/name from the soul. Subtitles read
// live values from existing stores and fall back to the section description.
import { useId, useSyncExternalStore } from 'react'
import { Link } from 'react-router'
import {
  BrainIcon,
  ChevronRightIcon,
  DatabaseIcon,
  GaugeIcon,
  InfoIcon,
  MessageSquareIcon,
  MicIcon,
  PaletteIcon,
  SparklesIcon,
  TargetIcon,
  UserIcon,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { TIERS } from '@shared/tiers'
import type { ThemeId } from '@shared/types'
import { THEMES, resolveTheme } from '@/app/theme'
import { Mascot } from '@/components/brand/Mascot'
import { cn } from 'cn'
import { copy } from '@/copy'
import { getStorageHealth, subscribeStorage } from '@/lib/db'
import type { StorageHealth } from '@/lib/db'
import { useLearnNotes } from '@/lib/repos/learnings'
import { useMemories } from '@/lib/repos/memories'
import { useSoul } from '@/lib/repos/soul'
import { useActivePersona } from '@/features/personas/usePersonas'
import { MIC_BACKEND_LABELS } from '@/features/mic/model'
import { useMic } from '@/features/mic/micStore'
import { useSettings } from '@/stores/settings'

const SETTINGS_SECTION_IDS = [
  'profile',
  'memory',
  'learnings',
  'levels',
  'goals',
  'chat',
  'mic',
  'appearance',
  'data',
  'about',
] as const

export type SettingsSectionId = (typeof SETTINGS_SECTION_IDS)[number]

const SETTINGS_GROUP_IDS = ['intro', 'study', 'look', 'system'] as const

export type SettingsGroupId = (typeof SETTINGS_GROUP_IDS)[number]

export function isSettingsSectionId(value: string): value is SettingsSectionId {
  return (SETTINGS_SECTION_IDS as readonly string[]).includes(value)
}

const SECTION_ICONS: Record<SettingsSectionId, LucideIcon> = {
  profile: UserIcon,
  memory: BrainIcon,
  learnings: SparklesIcon,
  levels: GaugeIcon,
  goals: TargetIcon,
  chat: MessageSquareIcon,
  mic: MicIcon,
  appearance: PaletteIcon,
  data: DatabaseIcon,
  about: InfoIcon,
}

type SectionGroupDef = {
  id: SettingsGroupId
  sections: readonly SettingsSectionId[]
}

const SECTION_GROUPS: readonly SectionGroupDef[] = [
  { id: 'intro', sections: ['profile', 'memory', 'learnings'] },
  { id: 'study', sections: ['levels', 'goals', 'chat', 'mic'] },
  { id: 'look', sections: ['appearance'] },
  { id: 'system', sections: ['data', 'about'] },
]

const GROUP_TONE: Record<SettingsGroupId, string> = {
  intro: 'bg-hl-1 text-hl-ink',
  study: 'bg-hl-3 text-hl-ink',
  look: 'bg-hl-2 text-hl-ink',
  system: 'bg-sticky text-foreground',
}

const GROUP_SWIPE: Record<SettingsGroupId, string> = {
  intro: 'bg-hl-1',
  study: 'bg-hl-3',
  look: 'bg-hl-2',
  system: 'bg-sticky',
}

export type SettingsHubSection = {
  id: SettingsSectionId
  icon: LucideIcon
  label: string
  subtitle: string
  toneClass: string
}

export type SettingsHubGroup = {
  id: SettingsGroupId
  label: string
  swipeClass: string
  sections: readonly SettingsHubSection[]
}

export type SettingsHubModel = {
  groups: readonly SettingsHubGroup[]
  name: string
  characterName: string
}

const DARK_QUERY = '(prefers-color-scheme: dark)'

const subscribeColorScheme = (onChange: () => void): (() => void) => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {}
  }
  const media = window.matchMedia(DARK_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

const getColorSchemeSnapshot = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia(DARK_QUERY).matches
}

const getColorSchemeServerSnapshot = (): boolean => false

/** Resolved theme label that also refreshes when the OS scheme flips under System. */
function useResolvedThemeLabel(theme: ThemeId | 'system'): string {
  useSyncExternalStore(subscribeColorScheme, getColorSchemeSnapshot, getColorSchemeServerSnapshot)
  return THEMES[resolveTheme(theme)].label
}

const subscribeStorageHealth = (onChange: () => void): (() => void) =>
  subscribeStorage(() => onChange())

const getStorageHealthSnapshot = (): StorageHealth | null => getStorageHealth()

const getStorageHealthServerSnapshot = (): StorageHealth | null => null

/** Live storage health from the existing storage bus; null until first checked. */
function useStorageHealth(): StorageHealth | null {
  return useSyncExternalStore(
    subscribeStorageHealth,
    getStorageHealthSnapshot,
    getStorageHealthServerSnapshot,
  )
}

/**
 * Builds the grouped "Tera desk" sections with truthful live subtitles.
 * Every value comes from an existing reactive store or helper; anything
 * unavailable falls back to the section description from copy.
 */
export function useSettingsHub(): SettingsHubModel {
  const theme = useSettings((state) => state.theme)
  const copyTone = useSettings((state) => state.copyTone)
  const dailyGoal = useSettings((state) => state.dailyGoal)
  const gamification = useSettings((state) => state.gamification)
  const defaultTier = useSettings((state) => state.defaultTier)
  const memoryEnabled = useSettings((state) => state.memoryEnabled)
  const selfLearnEnabled = useSettings((state) => state.selfLearnEnabled)
  const micEngineStatus = useMic((state) => state.engineStatus)
  const micProgress = useMic((state) => state.progress)
  const micCached = useMic((state) => state.cached)
  const micBackend = useMic((state) => state.backend)
  const soul = useSoul()
  const memories = useMemories()
  const learnNotes = useLearnNotes()
  const persona = useActivePersona()
  const resolvedThemeLabel = useResolvedThemeLabel(theme)
  const storageHealth = useStorageHealth()

  const name = soul?.name?.trim() ?? ''
  const characterName = persona.name
  const memoryCount = memories.length
  const summaries = copy.settings.hub.summaries

  const liveSubtitles: Partial<Record<SettingsSectionId, string>> = {
    profile: name
      ? summaries.profile.replace('{name}', name).replace('{character}', characterName)
      : summaries.profileNoName.replace('{character}', characterName),
    memory: !memoryEnabled
      ? summaries.memoryPaused.replace('{count}', String(memoryCount))
      : memoryCount > 0
        ? summaries.memory.replace('{count}', String(memoryCount))
        : summaries.memoryEmpty,
    learnings: !selfLearnEnabled
      ? summaries.learningsPaused.replace('{count}', String(learnNotes.length))
      : learnNotes.length > 0
        ? summaries.learnings.replace('{count}', String(learnNotes.length))
        : summaries.learningsEmpty,
    levels: summaries.levels.replace('{tier}', TIERS[defaultTier].label),
    goals: (gamification ? summaries.goals : summaries.goalsOff).replace(
      '{goal}',
      String(dailyGoal),
    ),
    chat: summaries.chat.replace('{tone}', copy.settings.chat.tones[copyTone].label),
    mic:
      micEngineStatus === 'downloading'
        ? copy.mic.settings.hub.downloading.replace(
            '{percent}',
            String(Math.round((micProgress ?? 0) * 100)),
          )
        : micEngineStatus === 'loading'
          ? copy.mic.settings.hub.loading
          : micEngineStatus === 'warming'
            ? copy.mic.settings.hub.warming
            : micEngineStatus === 'ready'
              ? copy.mic.settings.hub.ready.replace(
                  '{backend}',
                  micBackend ? MIC_BACKEND_LABELS[micBackend] : 'CPU',
                )
              : micCached
                ? copy.mic.settings.hub.cached
                : copy.mic.settings.hub.idle,
    appearance: summaries.appearance.replace('{theme}', resolvedThemeLabel),
    data:
      storageHealth === 'nearly-full'
        ? copy.settings.data.storageNearlyFull
        : storageHealth === 'unavailable'
          ? copy.settings.data.storageBlocked
          : storageHealth === 'ok'
            ? summaries.data
            : undefined,
  }

  const groups = SECTION_GROUPS.map((group) => ({
    id: group.id,
    label: copy.settings.hub.groups[group.id],
    swipeClass: GROUP_SWIPE[group.id],
    sections: group.sections.map((id) => {
      const meta = copy.settings.sections[id]
      return {
        id,
        icon: SECTION_ICONS[id],
        label: meta.label,
        subtitle: liveSubtitles[id] ?? meta.description,
        toneClass: GROUP_TONE[group.id],
      }
    }),
  }))

  return { groups, name, characterName }
}

export type DeskHubHeroProps = {
  name?: string | null
  characterName: string
  className?: string
}

/** Small desk hero line: soul initial (or NiNi) + greeting + default buddy. */
export function DeskHubHero({ name, characterName, className }: DeskHubHeroProps) {
  const trimmed = name?.trim() ?? ''
  const initial = trimmed ? (Array.from(trimmed)[0] ?? '').toUpperCase() : ''
  const heading = trimmed
    ? copy.settings.hub.greeting.replace('{name}', trimmed)
    : copy.settings.hub.greetingGuest
  const buddy = copy.settings.hub.buddy.replace('{character}', characterName)

  return (
    <div
      data-slot="settings-desk-hero"
      className={cn('flex min-w-0 items-center gap-3', className)}
    >
      {trimmed ? (
        <span
          aria-hidden="true"
          className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-foreground/80 bg-hl-1 font-display text-lg leading-none text-hl-ink shadow-ink"
        >
          {initial}
        </span>
      ) : (
        <Mascot size="default" track={false} />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="min-w-0 font-display text-base leading-snug text-foreground wrap-break-word">
          {heading}
        </p>
        <p className="min-w-0 font-hand text-xs leading-snug font-bold text-muted-foreground wrap-break-word">
          {buddy}
        </p>
      </div>
    </div>
  )
}

export type SettingsHubListProps = {
  groups: readonly SettingsHubGroup[]
  name?: string | null
  characterName: string
  className?: string
}

/** Phone home list: the Tera desk hero line + grouped paper cards. */
export function SettingsHubList({
  groups,
  name,
  characterName,
  className,
}: SettingsHubListProps) {
  const baseId = useId()

  return (
    <div
      data-slot="settings-hub-list"
      className={cn('flex min-w-0 flex-col gap-5', className)}
    >
      <DeskHubHero name={name} characterName={characterName} />
      {groups.map((group) => {
        const headingId = `${baseId}-${group.id}`
        return (
          <section
            key={group.id}
            aria-labelledby={headingId}
            data-slot="settings-hub-group"
            data-group={group.id}
            className="flex min-w-0 flex-col gap-2"
          >
            <h3
              id={headingId}
              className="flex min-w-0 items-center gap-2 font-hand text-sm leading-snug font-bold tracking-wide text-muted-foreground"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'inline-block h-2 w-6 shrink-0 -rotate-1 rounded-[1px]',
                  group.swipeClass,
                )}
              />
              <span className="min-w-0 wrap-break-word">{group.label}</span>
            </h3>
            <ul className="flex min-w-0 flex-col gap-2">
              {group.sections.map((section) => {
                const Icon = section.icon
                return (
                  <li key={section.id} className="min-w-0">
                    <Link
                      to={`/settings/${section.id}`}
                      data-slot="settings-hub-card"
                      data-section={section.id}
                      data-motion-still="true"
                      className="group flex min-h-14 min-w-0 items-center gap-3 rounded-xl border-2 border-foreground/80 bg-paper px-3 py-3 text-left text-foreground shadow-ink transition-[translate,box-shadow] duration-150 ease-out outline-none focus-visible:ring-3 focus-visible:ring-ring motion-safe:pointer-fine:hover:-translate-y-0.5 motion-safe:active:translate-x-0.5 motion-safe:active:translate-y-0.5 active:shadow-none motion-reduce:transition-none"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 shadow-ink',
                          section.toneClass,
                        )}
                      >
                        <Icon className="size-5" />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="min-w-0 text-sm leading-snug font-semibold text-foreground wrap-break-word">
                          {section.label}
                        </span>
                        <span className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
                          {section.subtitle}
                        </span>
                      </span>
                      <ChevronRightIcon
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground"
                      />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

export type SettingsHubIndexProps = {
  groups: readonly SettingsHubGroup[]
  currentId: SettingsSectionId
  /** Sticky inside the PageShell scroll body on desktop; off for previews. */
  sticky?: boolean
  className?: string
}

/** Desktop section nav: sticky paper index with highlighter active row. */
export function SettingsHubIndex({
  groups,
  currentId,
  sticky = true,
  className,
}: SettingsHubIndexProps) {
  const baseId = useId()

  return (
    <nav
      aria-label={copy.settings.navAria}
      data-slot="settings-hub-index"
      className={cn(
        'w-full min-w-0 shrink-0 lg:w-60',
        sticky &&
          'lg:sticky lg:top-4 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:overscroll-contain lg:p-1',
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-3 rounded-xl border-2 border-foreground/80 bg-paper p-3 text-foreground shadow-ink">
        <p className="flex min-w-0 items-center gap-2 px-1 font-hand text-sm leading-snug font-bold text-muted-foreground">
          <span
            aria-hidden="true"
            className="inline-block h-2 w-5 shrink-0 -rotate-1 rounded-[1px] bg-hl-1"
          />
          <span className="min-w-0 truncate" title={copy.settings.hub.title}>
            {copy.settings.hub.title}
          </span>
        </p>
        {groups.map((group) => {
          const headingId = `${baseId}-${group.id}`
          return (
            <div key={group.id} className="flex min-w-0 flex-col gap-1">
              <p
                id={headingId}
                className="flex min-w-0 items-center gap-2 px-1 font-hand text-xs leading-snug font-bold tracking-wide text-muted-foreground"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'inline-block h-1.5 w-4 shrink-0 -rotate-1 rounded-[1px]',
                    group.swipeClass,
                  )}
                />
                <span className="min-w-0 wrap-break-word">{group.label}</span>
              </p>
              <ul aria-labelledby={headingId} className="flex min-w-0 flex-col gap-1">
                {group.sections.map((section) => {
                  const Icon = section.icon
                  const active = section.id === currentId
                  return (
                    <li key={section.id} className="min-w-0">
                      <Link
                        to={`/settings/${section.id}`}
                        aria-current={active ? 'page' : undefined}
                        data-slot="settings-hub-index-item"
                        data-section={section.id}
                        className={cn(
                          'flex min-h-12 min-w-0 items-start gap-2.5 rounded-lg border-2 px-2.5 py-2 text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring',
                          active
                            ? 'border-foreground/80 bg-hl-1 text-hl-ink shadow-ink'
                            : 'border-transparent text-foreground hover:bg-muted',
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border-2 border-foreground/80 shadow-ink',
                            active ? 'bg-paper text-foreground' : section.toneClass,
                          )}
                        >
                          <Icon className="size-4" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="min-w-0 text-sm leading-snug font-semibold wrap-break-word">
                            {section.label}
                          </span>
                          <span
                            title={section.subtitle}
                            className={cn(
                              'min-w-0 line-clamp-2 text-xs leading-snug font-normal wrap-break-word',
                              active ? 'text-hl-ink' : 'text-muted-foreground',
                            )}
                          >
                            {section.subtitle}
                          </span>
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </div>
    </nav>
  )
}
