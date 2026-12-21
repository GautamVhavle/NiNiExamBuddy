// Profile.tsx, Settings › Apna intro (Task 8.3 + Task 10.2): edit every
// `Soul` field on paper form sections (plus the existing `defaultPersonaId`
// setting) with instant save via `saveSoul`, and rerun `OnboardingFlow` with
// `initial` from "Intro dobara de". Shows a CTA when no profile exists yet.
import { useCallback, useEffect, useRef, useState } from 'react'
import { SparklesIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'
import { LIMITS } from '@shared/limits'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import { SoulSchema } from '@shared/schemas'
import type { Soul } from '@shared/types'
import { EmptyState } from '@/components/layout/EmptyState'
import { PageSection } from '@/components/layout/PageSection'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { copy } from '@/copy'
import { usePersonas } from '@/features/personas/usePersonas'
import { OnboardingFlow } from '@/features/soul/OnboardingFlow'
import { useMotionPrefs } from '@/lib/motion'
import { getSoul, saveSoul, useSoul } from '@/lib/repos/soul'
import { useSettings } from '@/stores/settings'
import { ProfileForm } from '../profile-form'
import { useSavedFlash } from '../SavedNotice'

export default function ProfileSection() {
  const liveSoul = useSoul()
  const personas = usePersonas()
  const flash = useSavedFlash()
  const { reduced } = useMotionPrefs()
  const section = copy.settings.profile
  const defaultPersonaId = useSettings((state) => state.defaultPersonaId)

  // While custom characters load, keep an unknown custom default id pending
  // instead of flashing the mark onto NiNi (same rule as the cast sheet).
  const effectiveDefaultId = personas.all.some((persona) => persona.id === defaultPersonaId)
    ? defaultPersonaId
    : personas.loaded
      ? DEFAULT_PERSONA_ID
      : defaultPersonaId

  const [checked, setChecked] = useState(false)
  const [draft, setDraftState] = useState<Soul | null>(null)
  const draftRef = useRef<Soul | null>(null)
  const [nameError, setNameError] = useState<string | null>(null)
  const [introOpen, setIntroOpen] = useState(false)
  const introReturnRef = useRef<HTMLElement | null>(null)

  const openIntro = useCallback((trigger: HTMLElement | null) => {
    introReturnRef.current =
      trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
    setIntroOpen(true)
  }, [])

  const closeIntro = useCallback(() => {
    setIntroOpen(false)
    const target = introReturnRef.current
    introReturnRef.current = null
    requestAnimationFrame(() => {
      if (target && target.isConnected) target.focus({ preventScroll: true })
    })
  }, [])

  useEffect(() => {
    let cancelled = false
    void getSoul()
      .then(() => {
        if (!cancelled) setChecked(true)
      })
      .catch(() => {
        if (!cancelled) setChecked(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Adopt external updates (first load, Intro dobara de) without clobbering
  // in-progress local edits.
  useEffect(() => {
    if (!liveSoul) return
    const previous = draftRef.current
    if (previous && previous.updatedAt === liveSoul.updatedAt) return
    draftRef.current = liveSoul
    setDraftState(liveSoul)
    setNameError(null)
  }, [liveSoul])

  const setDraftLocal = (next: Soul) => {
    draftRef.current = next
    setDraftState(next)
  }

  const commit = useCallback(
    (patch: Partial<Soul>) => {
      const base = draftRef.current
      if (!base) return
      const next: Soul = { ...base, ...patch, updatedAt: Date.now() }
      draftRef.current = next
      setDraftState(next)
      if (next.name.trim().length === 0) {
        setNameError(section.nameEmpty)
        return
      }
      setNameError(null)
      if (!SoulSchema.safeParse(next).success) {
        toast.error(section.saveFailed)
        return
      }
      void (async () => {
        const ok = await saveSoul(next)
        if (ok) {
          flash()
        } else {
          toast.error(section.saveFailed)
        }
      })()
    },
    [flash, section.nameEmpty, section.saveFailed],
  )

  const handleNameChange = (value: string) => {
    const base = draftRef.current
    if (!base) return
    const next = { ...base, name: value.slice(0, LIMITS.soul.name) }
    if (next.name.trim().length === 0) {
      setDraftLocal(next)
      setNameError(section.nameEmpty)
      return
    }
    setNameError(null)
    commit({ name: next.name })
  }

  const handleNameBlur = () => {
    const base = draftRef.current
    if (!base) return
    const trimmed = base.name.trim()
    if (!trimmed) {
      setNameError(section.nameEmpty)
      return
    }
    if (trimmed !== base.name) commit({ name: trimmed })
  }

  const handleBuddyChange = useCallback(
    (personaId: string) => {
      if (personaId === effectiveDefaultId) return
      const persona = personas.get(personaId)
      try {
        useSettings.getState().set({ defaultPersonaId: personaId })
        flash()
        toast.success(copy.characters.defaultSet.replace('{name}', persona.name))
      } catch {
        toast.error(copy.characters.defaultFailed)
      }
    },
    [effectiveDefaultId, flash, personas],
  )

  const handleIntroDone = useCallback(
    async (nextSoul: Soul, personaId: string) => {
      const toSave: Soul = { ...nextSoul, updatedAt: Date.now() }
      // Throw instead of returning: OnboardingFlow keeps the intro open and
      // shows its inline save error, and "Shuru karo" retries the save.
      if (!SoulSchema.safeParse(toSave).success) throw new Error('intro save failed')
      const ok = await saveSoul(toSave)
      if (!ok) throw new Error('intro save failed')
      draftRef.current = toSave
      setDraftState(toSave)
      setNameError(null)
      useSettings.getState().set({ defaultPersonaId: personaId, onboarding: 'done' })
      flash()
    },
    [flash],
  )

  // The flow plays the short ADMITTED ceremony first, then asks the dialog to close.
  const handleIntroFinished = useCallback(() => {
    closeIntro()
  }, [closeIntro])

  // Reuses the Base UI Dialog primitive (focus trap, inert background, Esc and
  // focus return to the trigger) styled as a full-screen page on every size.
  // z-overlay (not z-dialog) keeps the nested ShareCardDialog phone Drawer on
  // the same layer so its later portal paints above this rerun overlay.
  const introOverlay = (
    <Dialog
      open={introOpen}
      onOpenChange={(open) => {
        if (open) setIntroOpen(true)
        else closeIntro()
      }}
    >
      <DialogContent
        showCloseButton={false}
        data-slot="settings-intro-overlay"
        className="top-0 left-0 z-overlay flex h-dvh max-h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none bg-background p-0 ring-0 sm:max-w-none"
      >
        <DialogHeader className="flex shrink-0 flex-row items-center justify-between gap-2 space-y-0 border-b border-border px-4 py-2 pt-[max(env(safe-area-inset-top),0.5rem)]">
          <DialogTitle className="min-w-0 font-hand text-sm font-bold text-muted-foreground wrap-break-word">
            {section.introOverlayLabel}
          </DialogTitle>
          <DialogDescription className="sr-only">{section.introHelper}</DialogDescription>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="size-11 shrink-0"
                aria-label={copy.common.close}
              />
            }
          >
            <XIcon aria-hidden="true" />
          </DialogClose>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col">
          <OnboardingFlow
            initial={draft ?? undefined}
            autoFocusFirst={false}
            variant="dialog"
            personas={personas.all}
            onDone={handleIntroDone}
            onFinished={handleIntroFinished}
            onSkip={closeIntro}
          />
        </div>
      </DialogContent>
    </Dialog>
  )

  const sectionProps = {
    eyebrow: section.eyebrow,
    title: section.title,
    description: section.description,
    hideEyebrowOnMobile: true,
    hideTitleOnMobile: true,
  } as const

  if (!draft) {
    if (!checked) {
      return (
        <PageSection {...sectionProps}>
          <div
            role="status"
            aria-busy="true"
            aria-label={section.loading}
            className="flex min-w-0 flex-col gap-3"
          >
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-28 w-full" />
          </div>
        </PageSection>
      )
    }

    return (
      <>
        <PageSection {...sectionProps}>
          <EmptyState
            mood="peek"
            title={section.noSoulTitle}
            description={section.noSoulDescription}
            actions={
              <Button
                type="button"
                className="min-h-11"
                onClick={(event) => openIntro(event.currentTarget)}
              >
                <SparklesIcon data-icon="inline-start" aria-hidden="true" />
                {section.noSoulCta}
              </Button>
            }
          />
        </PageSection>
        {introOverlay}
      </>
    )
  }

  return (
    <PageSection {...sectionProps} className="gap-5">
      <ProfileForm
        draft={draft}
        nameError={nameError}
        reduced={reduced}
        personas={personas.all}
        defaultPersonaId={effectiveDefaultId}
        onNameChange={handleNameChange}
        onNameBlur={handleNameBlur}
        onCommit={commit}
        onBuddyChange={handleBuddyChange}
        onIntro={openIntro}
      />
      {introOverlay}
    </PageSection>
  )
}
