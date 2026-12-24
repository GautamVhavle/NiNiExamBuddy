// SettingsRoute.tsx, `/settings/:section?` (Task 8.3 + Task 10.1,
// docs/design-system.md §7): desktop = sticky paper index nav + content
// (max 760 px); phone = "Tera desk" home list → section detail
// (iOS-settings pattern, browser back/forward works). `PageShell` +
// `SavedNoticeProvider` put the "Saved ✓" tick in the header.
import { useEffect, useRef } from 'react'
import type { ComponentType } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { ArrowLeftIcon } from 'lucide-react'
import { PageSection } from '@/components/layout/PageSection'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { SidebarTrigger } from '@/components/ui/sidebar-core'
import { copy } from '@/copy'
import { usePlatform } from '@/lib/platform'
import AboutSection from './sections/About'
import AppearanceSection from './sections/Appearance'
import ChatBehaviourSection from './sections/ChatBehaviour'
import DataSection from './sections/Data'
import GoalsSection from './sections/Goals'
import LearningsSection from './sections/Learnings'
import LevelsSection from './sections/Levels'
import MemorySection from './sections/Memory'
import MicSection from './sections/Mic'
import ProfileSection from './sections/Profile'
import {
  SettingsHubIndex,
  SettingsHubList,
  isSettingsSectionId,
  useSettingsHub,
} from './SettingsHub'
import type { SettingsHubModel, SettingsSectionId } from './SettingsHub'
import { SavedIndicator, SavedNoticeProvider, useSavedNotice } from './SavedNotice'
import { useIsDesktop } from './use-is-desktop'

const SECTION_COMPONENTS: Record<SettingsSectionId, ComponentType> = {
  profile: ProfileSection,
  memory: MemorySection,
  learnings: LearningsSection,
  levels: LevelsSection,
  goals: GoalsSection,
  chat: ChatBehaviourSection,
  mic: MicSection,
  appearance: AppearanceSection,
  data: DataSection,
  about: AboutSection,
}

function SettingsList({ hub }: { hub: SettingsHubModel }) {
  const platform = usePlatform()
  return (
    <PageSection
      eyebrow={copy.settings.eyebrow}
      title={copy.settings.hub.title}
      description={copy.settings.listDescription}
    >
      <SettingsHubList groups={hub.groups} name={hub.name} characterName={hub.characterName} />
      {platform.desktop ? (
        <p className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="min-w-0">{copy.settings.shortcutHint}</span>
          <Kbd>{copy.shortcuts.keys.settings[platform.apple ? 'mac' : 'other']}</Kbd>
        </p>
      ) : null}
    </PageSection>
  )
}

function SettingsLayout() {
  const { section } = useParams()
  const navigate = useNavigate()
  const isDesktop = useIsDesktop()
  const hub = useSettingsHub()
  const { saved } = useSavedNotice()
  const contentRef = useRef<HTMLDivElement>(null)

  const known = section === undefined || isSettingsSectionId(section)
  const activeId = section !== undefined && isSettingsSectionId(section) ? section : null
  const currentId: SettingsSectionId = activeId ?? 'profile'
  const ActiveSection = SECTION_COMPONENTS[currentId]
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
        {isDesktop ? <SettingsHubIndex groups={hub.groups} currentId={currentId} /> : null}
        <div ref={contentRef} className="flex min-w-0 flex-1 flex-col gap-6 lg:max-w-[760px]">
          {showList ? <SettingsList hub={hub} /> : <ActiveSection />}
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
