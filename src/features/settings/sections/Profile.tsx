// Profile.tsx, Settings › Tu (Task 8.3): edit every `Soul` field inline
// (instant save via `saveSoul`), rerun `OnboardingFlow` with `initial` from
// "Intro dobara de", and show a CTA when no profile exists yet.
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { LockIcon, SparklesIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'
import { LIMITS } from '@shared/limits'
import { SoulSchema } from '@shared/schemas'
import type { HinglishMix, Soul, StudyStage, TeachingStyle } from '@shared/types'
import { EmptyState } from '@/components/layout/EmptyState'
import { StageArt } from '@/components/brand/StageArt'
import { PageSection } from '@/components/layout/PageSection'
import { SettingRow } from '@/components/layout/SettingRow'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ItemGroup } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { Slider } from '@/components/ui/slider'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { copy } from '@/copy'
import { OnboardingFlow } from '@/features/soul/OnboardingFlow'
import { usePersonas } from '@/features/personas/usePersonas'
import {
  ADDRESS_OPTIONS,
  HINGLISH_OPTIONS,
  INTEREST_OPTIONS,
  STAGE_OPTIONS,
  STYLE_OPTIONS,
  clampRoastLevel,
  subjectsForStage,
} from '@/features/soul/onboarding-steps'
import { getSoul, saveSoul, useSoul } from '@/lib/repos/soul'
import { useSettings } from '@/stores/settings'
import { ChoiceGroup } from '../ChoiceGroup'
import { useSavedFlash } from '../SavedNotice'

const INTEREST_VALUES = INTEREST_OPTIONS.map((option) => option.value)

type ListEditorProps = {
  legend: string
  values: string[]
  options: readonly string[]
  placeholder: string
  onChange: (next: string[]) => void
}

/** Multi-select chips + custom-entry row capped at `LIMITS.soul.listItems`. */
function ListEditor({ legend, values, options, placeholder, onChange }: ListEditorProps) {
  const section = copy.settings.profile
  const inputId = useId()
  const [custom, setCustom] = useState('')
  const [error, setError] = useState<string | null>(null)
  const max = LIMITS.soul.listItems

  const merged: string[] = [...options]
  for (const value of values) {
    if (!merged.some((item) => item.toLowerCase() === value.toLowerCase())) merged.push(value)
  }

  const handleToggle = (next: string[]) => {
    if (next.length > max) {
      setError(section.listMax.replace('{max}', String(max)))
      return
    }
    setError(null)
    onChange(next)
  }

  const handleAdd = () => {
    const value = custom.trim().replace(/\s+/g, ' ')
    if (!value) return
    if (value.length > LIMITS.soul.examGoal) {
      setError(section.customTooLong.replace('{max}', String(LIMITS.soul.examGoal)))
      return
    }
    const existing =
      merged.find((item) => item.toLowerCase() === value.toLowerCase()) ?? value
    if (values.includes(existing)) {
      setCustom('')
      setError(null)
      return
    }
    if (values.length >= max) {
      setError(section.listMax.replace('{max}', String(max)))
      return
    }
    onChange([...values, existing])
    setCustom('')
    setError(null)
  }

  return (
    <Field className="min-w-0 gap-2">
      <FieldLabel>{legend}</FieldLabel>
      <ToggleGroup
        multiple
        value={values}
        onValueChange={(next) => handleToggle(next)}
        aria-label={section.listAria.replace('{label}', legend)}
        className="flex w-full flex-wrap gap-2"
      >
        {merged.map((option) => (
          <ToggleGroupItem
            key={option}
            value={option}
            className="h-auto min-h-11 rounded-md border border-input bg-transparent px-3 py-2 text-sm font-medium whitespace-normal data-pressed:border-primary data-pressed:bg-accent data-pressed:text-accent-foreground"
          >
            {option}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div className="flex min-w-0 flex-wrap items-end gap-2">
        <Field className="min-w-0 flex-1 basis-48 gap-1">
          <FieldLabel htmlFor={inputId} className="sr-only">
            {legend}
          </FieldLabel>
          <Input
            id={inputId}
            value={custom}
            maxLength={LIMITS.soul.examGoal}
            placeholder={placeholder}
            onChange={(event) => {
              setCustom(event.target.value)
              setError(null)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                handleAdd()
              }
            }}
          />
        </Field>
        <Button type="button" variant="outline" className="min-h-11" onClick={handleAdd}>
          {section.add}
        </Button>
      </div>
      {error ? <FieldError>{error}</FieldError> : null}
    </Field>
  )
}

export default function ProfileSection() {
  const liveSoul = useSoul()
  const personas = usePersonas()
  const flash = useSavedFlash()
  const section = copy.settings.profile
  const nameId = useId()
  const goalId = useId()
  const dateId = useId()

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

  if (!draft) {
    if (!checked) {
      return (
        <PageSection eyebrow={section.eyebrow} title={section.title} description={section.description}>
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
        <PageSection eyebrow={section.eyebrow} title={section.title} description={section.description}>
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

  const addressOptions = ADDRESS_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    description: option.description,
  }))
  const stageOptions = STAGE_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    leading: <StageArt stage={option.value} size={32} />,
  }))
  const styleOptions = STYLE_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    description: option.demo,
  }))
  const hinglishOptions = HINGLISH_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    description: option.sample,
  }))
  const subjectOptions = subjectsForStage(draft.stage)
  const roastLabels = copy.onboarding.roastLabels
  const roastSamples = copy.onboarding.roastSamples
  const roastLevel = draft.roastLevel

  return (
    <PageSection
      eyebrow={section.eyebrow}
      title={section.title}
      description={section.description}
      className="gap-5"
    >
      <FieldGroup className="gap-6">
        <FieldSet>
          <FieldLegend>{section.basicsLegend}</FieldLegend>
          <FieldGroup>
            <Field data-invalid={nameError ? true : undefined}>
              <FieldLabel htmlFor={nameId}>{section.nameLabel}</FieldLabel>
              <Input
                id={nameId}
                value={draft.name}
                maxLength={LIMITS.soul.name}
                placeholder={section.namePlaceholder}
                autoComplete="nickname"
                aria-invalid={nameError ? true : undefined}
                onChange={(event) => handleNameChange(event.target.value)}
                onBlur={handleNameBlur}
              />
              {nameError ? (
                <FieldError>{nameError}</FieldError>
              ) : (
                <FieldDescription>{section.nameHint}</FieldDescription>
              )}
            </Field>

            <Field>
              <FieldLabel>{section.addressLabel}</FieldLabel>
              <FieldDescription>{section.addressHint}</FieldDescription>
              <ChoiceGroup
                value={draft.addressAs}
                onChange={(value: Soul['addressAs']) => commit({ addressAs: value })}
                options={addressOptions}
                ariaLabel={section.addressLabel}
                layout="cards"
              />
            </Field>

            <Field>
              <FieldLabel>{section.stageLabel}</FieldLabel>
              <ChoiceGroup
                value={draft.stage}
                onChange={(value: StudyStage) => commit({ stage: value })}
                options={stageOptions}
                ariaLabel={section.stageLabel}
                layout="chips"
              />
            </Field>

            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor={goalId}>{section.examGoalLabel}</FieldLabel>
                <Input
                  id={goalId}
                  value={draft.examGoal ?? ''}
                  maxLength={LIMITS.soul.examGoal}
                  placeholder={section.examGoalPlaceholder}
                  onChange={(event) => {
                    const value = event.target.value.slice(0, LIMITS.soul.examGoal)
                    commit({ examGoal: value.length > 0 ? value : undefined })
                  }}
                />
                <FieldDescription>{section.examGoalHint}</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor={dateId}>{section.examDateLabel}</FieldLabel>
                <Input
                  id={dateId}
                  type="month"
                  value={draft.examDate ?? ''}
                  onChange={(event) => commit({ examDate: event.target.value || undefined })}
                />
                <FieldDescription>{section.examDateHint}</FieldDescription>
              </Field>
            </div>
          </FieldGroup>
        </FieldSet>

        <FieldSet>
          <FieldLegend>{section.subjectsLegend}</FieldLegend>
          <FieldDescription>{section.listHint}</FieldDescription>
          <FieldGroup>
            <ListEditor
              legend={section.strongLabel}
              values={draft.strongSubjects}
              options={subjectOptions}
              placeholder={section.customSubjectPlaceholder}
              onChange={(next) => commit({ strongSubjects: next })}
            />
            <ListEditor
              legend={section.scaryLabel}
              values={draft.scarySubjects}
              options={subjectOptions}
              placeholder={section.customSubjectPlaceholder}
              onChange={(next) => commit({ scarySubjects: next })}
            />
            <ListEditor
              legend={section.interestsLabel}
              values={draft.interests}
              options={INTEREST_VALUES}
              placeholder={section.customInterestPlaceholder}
              onChange={(next) => commit({ interests: next })}
            />
          </FieldGroup>
        </FieldSet>

        <FieldSet>
          <FieldLegend>{section.styleLegend}</FieldLegend>
          <FieldGroup>
            <Field>
              <FieldLabel>{section.styleLabel}</FieldLabel>
              <ChoiceGroup
                value={draft.learnStyle}
                onChange={(value: TeachingStyle) => commit({ learnStyle: value })}
                options={styleOptions}
                ariaLabel={section.styleLabel}
                layout="cards"
              />
            </Field>

            <Field>
              <FieldLabel>{section.hinglishLabel}</FieldLabel>
              <ChoiceGroup
                value={draft.hinglish}
                onChange={(value: HinglishMix) => commit({ hinglish: value })}
                options={hinglishOptions}
                ariaLabel={section.hinglishLabel}
                layout="list"
              />
            </Field>

            <Field className="min-w-0 gap-2">
              <FieldLabel>{section.roastLabel}</FieldLabel>
              <div className="flex min-w-0 items-center gap-3">
                <span aria-hidden="true" className="font-mono text-xs text-muted-foreground">
                  0
                </span>
                <Slider
                  className="min-w-0 flex-1 py-2 [&_[data-slot=slider-thumb]]:size-5 [&_[data-slot=slider-thumb]]:after:-inset-3 [&_[data-slot=slider-track]]:h-2"
                  min={0}
                  max={5}
                  step={1}
                  value={[roastLevel]}
                  onValueChange={(value) => {
                    const next = Array.isArray(value) ? value[0] : value
                    if (typeof next === 'number') {
                      const clamped = clampRoastLevel(next)
                      if (clamped !== draftRef.current?.roastLevel) commit({ roastLevel: clamped })
                    }
                  }}
                  aria-label={section.roastSliderAria}
                />
                <span aria-hidden="true" className="font-mono text-xs text-muted-foreground">
                  5
                </span>
              </div>
              <p className="min-w-0 font-hand text-sm font-bold text-foreground">
                {roastLabels[roastLevel]}
              </p>
              <p className="min-h-10 min-w-0 text-sm leading-relaxed text-muted-foreground wrap-break-word">
                {roastSamples[roastLevel]}
              </p>
            </Field>
          </FieldGroup>
        </FieldSet>
      </FieldGroup>

      <ItemGroup className="gap-2.5">
        <SettingRow
          icon={<SparklesIcon />}
          title={section.introTitle}
          description={section.introHelper}
          actions={
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={(event) => openIntro(event.currentTarget)}
            >
              <SparklesIcon data-icon="inline-start" aria-hidden="true" />
              {section.introButton}
            </Button>
          }
        />
      </ItemGroup>

      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-start sm:justify-between">
        <p className="flex min-w-0 items-start gap-2 text-sm leading-relaxed text-muted-foreground">
          <LockIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <span className="min-w-0 wrap-break-word">{section.privacyNote}</span>
        </p>
        <Button
          type="button"
          variant="ghost"
          className="min-h-11 shrink-0"
          nativeButton={false}
          render={<Link to="/settings/data" />}
        >
          {section.privacyLink}
        </Button>
      </div>

      {introOverlay}
    </PageSection>
  )
}
