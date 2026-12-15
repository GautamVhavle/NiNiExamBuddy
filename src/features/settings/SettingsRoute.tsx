// SettingsRoute.tsx, `/settings/:section?` (Task 8.3, docs/design-system.md §7):
// desktop = 240 px left section nav + content (max 760 px); phone = section
// list → section detail (iOS-settings pattern, browser back/forward works).
// `PageShell` + `SavedNoticeProvider` put the "Saved ✓" tick in the header.
import { useEffect, useRef } from 'react'
import type { ComponentType } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import {
  ArrowLeftIcon,
  BrainIcon,
  ChevronRightIcon,
  DatabaseIcon,
  GaugeIcon,
  InfoIcon,
  MessageSquareIcon,
  PaletteIcon,
  TargetIcon,
  UserIcon,
  UsersIcon,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import { PageSection } from '@/components/layout/PageSection'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { SidebarTrigger } from '@/components/ui/sidebar-core'
import { copy } from '@/copy'
import AboutSection from './sections/About'
import AppearanceSection from './sections/Appearance'
import CharactersSection from './sections/Characters'
import ChatBehaviourSection from './sections/ChatBehaviour'
import DataSection from './sections/Data'
import GoalsSection from './sections/Goals'
import LevelsSection from './sections/Levels'
import MemorySection from './sections/Memory'
import ProfileSection from './sections/Profile'
import { SavedIndicator, SavedNoticeProvider, useSavedNotice } from './SavedNotice'
import { useIsDesktop } from './use-is-desktop'

type SettingsSectionId =
  | 'profile'
  | 'memory'
  | 'characters'
  | 'levels'
  | 'appearance'
  | 'chat'
  | 'goals'
  | 'data'
  | 'about'

type SectionDef = {
  id: SettingsSectionId
  icon: LucideIcon
  component: ComponentType
}

const SECTIONS: readonly SectionDef[] = [
  { id: 'profile', icon: UserIcon, component: ProfileSection },
  { id: 'memory', icon: BrainIcon, component: MemorySection },
  { id: 'characters', icon: UsersIcon, component: CharactersSection },
  { id: 'levels', icon: GaugeIcon, component: LevelsSection },
  { id: 'appearance', icon: PaletteIcon, component: AppearanceSection },
  { id: 'chat', icon: MessageSquareIcon, component: ChatBehaviourSection },
  { id: 'goals', icon: TargetIcon, component: GoalsSection },
  { id: 'data', icon: DatabaseIcon, component: DataSection },
  { id: 'about', icon: InfoIcon, component: AboutSection },
]

function isSectionId(value: string): value is SettingsSectionId {
  return SECTIONS.some((section) => section.id === value)
}

function SettingsNav({ currentId }: { currentId: SettingsSectionId }) {
  return (
    <nav aria-label={copy.settings.navAria} className="w-full shrink-0 lg:w-60">
      <ul className="flex min-w-0 flex-col gap-1">
        {SECTIONS.map(({ id, icon: Icon }) => {
          const meta = copy.settings.sections[id]
          const active = id === currentId
          return (
            <li key={id} className="min-w-0">
              <Link
                to={`/settings/${id}`}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring',
                  active
                    ? 'bg-accent font-semibold text-accent-foreground'
                    : 'text-foreground hover:bg-muted',
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="min-w-0 truncate">{meta.label}</span>
                  <span
                    className={cn(
                      'min-w-0 truncate text-xs font-normal',
                      active ? 'text-accent-foreground/80' : 'text-muted-foreground',
                    )}
                  >
                    {meta.description}
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function SettingsList() {
  return (
    <PageSection
      eyebrow={copy.settings.eyebrow}
      title={copy.settings.listTitle}
      description={copy.settings.listDescription}
    >
      <ul className="flex min-w-0 flex-col gap-2">
        {SECTIONS.map(({ id, icon: Icon }) => {
          const meta = copy.settings.sections[id]
          return (
            <li key={id} className="min-w-0">
              <Link
                to={`/settings/${id}`}
                className="flex min-h-14 min-w-0 items-center gap-3 rounded-xl border border-border bg-card px-3 py-3 outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="min-w-0 font-medium text-foreground wrap-break-word">
                    {meta.label}
                  </span>
                  <span className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
                    {meta.description}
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
      <p className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="min-w-0">{copy.settings.shortcutHint}</span>
        <Kbd>{copy.settings.keys.metaComma}</Kbd>
        <Kbd>{copy.settings.keys.ctrlComma}</Kbd>
      </p>
    </PageSection>
  )
}

function SettingsLayout() {
  const { section } = useParams()
  const navigate = useNavigate()
  const isDesktop = useIsDesktop()
  const { saved } = useSavedNotice()
  const contentRef = useRef<HTMLDivElement>(null)

  const known = section === undefined || isSectionId(section)
  const activeId = section !== undefined && isSectionId(section) ? section : null
  const currentId: SettingsSectionId = activeId ?? 'profile'
  const currentDef = SECTIONS.find((item) => item.id === currentId) ?? SECTIONS[0]
  const ActiveSection = currentDef.component
  const showList = !isDesktop && activeId === null

  // Reset the PageShell scroll body on section/list changes without letting
  // scrollIntoView eat the shell's top padding and clip the section eyebrow.
  useEffect(() => {
    const body = contentRef.current
      ?.closest('[data-slot="page-shell"]')
      ?.querySelector<HTMLElement>('[data-slot="page-shell-body"]')
    if (body) body.scrollTop = 0
  }, [activeId, isDesktop])

  if (!known) {
    return <Navigate to="/settings" replace />
  }

  const handleBackToList = () => {
    const state: unknown = window.history.state
    const index =
      typeof state === 'object' && state !== null && 'idx' in state
        ? (state as { idx?: unknown }).idx
        : null
    if (typeof index === 'number' && index > 0) {
      navigate(-1)
    } else {
      navigate('/settings', { replace: true })
    }
  }

  const title =
    showList || isDesktop ? copy.settings.title : copy.settings.sections[currentId].label
  const back =
    !isDesktop && !showList ? (
      <Button
        type="button"
        variant="ghost"
        size="icon-lg"
        className="size-11 shrink-0"
        aria-label={copy.common.back}
        onClick={handleBackToList}
      >
        <ArrowLeftIcon aria-hidden="true" />
      </Button>
    ) : (
      <SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />
    )

  return (
    <PageShell
      title={title}
      back={back}
      actions={<SavedIndicator visible={saved} />}
      contentClassName={isDesktop ? 'max-w-[1080px]' : undefined}
    >
      <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-start lg:gap-8">
        {isDesktop ? <SettingsNav currentId={currentId} /> : null}
        <div ref={contentRef} className="flex min-w-0 flex-1 flex-col gap-6 lg:max-w-[760px]">
          {showList ? <SettingsList /> : <ActiveSection />}
        </div>
      </div>
    </PageShell>
  )
}

export default function SettingsRoute() {
  return (
    <SavedNoticeProvider>
      <SettingsLayout />
    </SavedNoticeProvider>
  )
}
