// src/features/personas/CharacterEditor.tsx, `/characters/new`, `/characters/new?remix=<id>`
// and `/characters/:id` (docs/design-system.md §7 Characters studio).
//
// New / Remix → creates a custom character; edit custom → updates it; a built-in
// id opens in Remix mode (the built-in itself is never modified). Desktop is a
// two-pane layout (build room left, live Test kar preview right); phones/tablets
// get *Banao* / *Test kar* tabs plus a sticky safe-area action bar. Sections:
// Basics · Soul · Teaching · Signature, shown as step cards with existing
// validation driving tick/error markers. Unsaved changes are guarded in-app
// (useBlocker + confirm Drawer/Dialog) and on unload (beforeunload).
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router'
import type { BlockerFunction } from 'react-router'
import { ArrowLeftIcon, CheckIcon, PlusIcon, SparklesIcon, Trash2Icon } from 'lucide-react'
import { nanoid } from 'nanoid'
import { toast } from 'sonner'
import { cn } from 'cn'
import { LIMITS } from '@shared/limits'
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '@shared/personas'
import type { PersonaConfig, TeachingStyle } from '@shared/types'
import { VOICE_IDS, VOICE_PRESETS } from '@shared/voices'
import { EmptyState } from '@/components/layout/EmptyState'
import { PageSection } from '@/components/layout/PageSection'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { SidebarTrigger } from '@/components/ui/sidebar-core'
import { Skeleton } from '@/components/ui/skeleton'
import { Slider } from '@/components/ui/slider'
import { Spinner } from '@/components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { copy } from '@/copy'
import { SampleVoiceButton } from '@/features/voice/SampleVoiceButton'
import { isPixelPersonaId } from '@/lib/pixel-buddies/buddies'
import { pixelAvatarValue } from '@/lib/pixel-buddies/avatar'
import {
  deletePersona,
  getPersona,
  savePersona,
  useCustomPersonas,
} from '@/lib/repos/personas'
import { updateThread, useThreads } from '@/lib/repos/threads'
import { useSettings } from '@/stores/settings'
import {
  PERSONA_EMOJI_CHOICES,
  buildPersonaFromDraft,
  createBlankPersonaDraft,
  personaToDraft,
  previewPersonaFromDraft,
  validateAvatar,
  validatePersonaDraft,
} from './character-card'
import type { PersonaDraft, PersonaDraftErrors } from './character-card'
import { CharacterPreview } from './CharacterPreview'
import { ConfirmPaperDialog } from './editor/ConfirmPaperDialog'
import { EditorActionBar, EditorActionButtons } from './editor/EditorActions'
import { EditorAvatarPicker } from './editor/EditorAvatarPicker'
import { EditorBuildRoom } from './editor/EditorBuildRoom'
import { EditorSourceNote } from './editor/EditorSourceNote'
import { PersonaSummaryCard } from './editor/PersonaSummaryCard'
import {
  PAPER_CHIP_CLASS,
  PAPER_COUNTER_CLASS,
  PAPER_COUNTER_OVER_CLASS,
  PAPER_FIELD_CLASS,
  PAPER_LABEL_CLASS,
  PAPER_TEXTAREA_CLASS,
} from './editor/form-styles'
import { getSectionStatus } from './editor/section-status'
import type { EditorSectionId, EditorSectionStatus } from './editor/section-status'

const DESKTOP_QUERY = '(min-width: 1024px)'
const AVATAR_KB = Math.round(LIMITS.persona.avatarBytes / 1000)
const TEACHING_STYLES: readonly TeachingStyle[] = [
  'analogies',
  'step-by-step',
  'story',
  'exam-hacks',
]
const ANALOGY_PRESETS = [
  'canteen & college life',
  'Bollywood',
  'cricket',
  'internet memes',
  'gaming',
  'rasoi',
  'hostel life',
  'exam halls',
  'web series',
] as const
const ACCENT_SWATCH = ['bg-hl-1', 'bg-hl-2', 'bg-hl-3'] as const

type EditorMode = 'new' | 'edit' | 'remix'
type ViewId = 'build' | 'test'

function isAnalogyPreset(world: string): boolean {
  return (ANALOGY_PRESETS as readonly string[]).includes(world)
}

function clampSarcasm(value: number): PersonaConfig['sarcasm'] {
  const rounded = Math.round(value)
  if (rounded <= 0) return 0
  if (rounded >= 5) return 5
  return rounded as PersonaConfig['sarcasm']
}

function subscribeDesktop(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {}
  }
  const media = window.matchMedia(DESKTOP_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

function getDesktopSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia(DESKTOP_QUERY).matches
}

function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribeDesktop, getDesktopSnapshot, () => false)
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? reader.result : '')
    }
    reader.onerror = () => reject(new Error('avatar read failed'))
    reader.readAsDataURL(file)
  })
}

function assertImageDecodes(dataUrl: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve()
    image.onerror = () => reject(new Error('avatar decode failed'))
    image.src = dataUrl
  })
}

type ResolvedSource =
  | { state: 'loading' }
  | { state: 'missing' }
  | {
      state: 'ready'
      mode: EditorMode
      base: PersonaConfig | null
      sourceName?: string
      builtInRoute?: boolean
    }

function EditorSkeleton() {
  return (
    <PageShell
      title={copy.nav.character}
      back={
        <SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />
      }
      contentClassName="max-w-5xl"
    >
      <div
        role="status"
        aria-busy="true"
        aria-label={copy.empty.loading.skeletonAria}
        className="flex min-w-0 flex-col gap-4"
      >
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-11 w-36" />
      </div>
    </PageShell>
  )
}

function MissingCharacter() {
  return (
    <PageShell
      title={copy.nav.character}
      back={
        <SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />
      }
    >
      <EmptyState
        mood="shocked"
        doodles
        title={copy.characters.unknownTitle}
        description={copy.characters.unknownDescription}
        actions={
          <Button
            className="min-h-11 px-4"
            nativeButton={false}
            render={<Link to="/characters" />}
          >
            {copy.characters.editor.backToList}
          </Button>
        }
      />
    </PageShell>
  )
}

type CharacterEditorInnerProps = {
  mode: EditorMode
  base: PersonaConfig | null
  sourceName?: string
  builtInRoute?: boolean
}

function CharacterEditorInner({
  mode,
  base,
  sourceName,
  builtInRoute = false,
}: CharacterEditorInnerProps) {
  const navigate = useNavigate()
  const isDesktop = useIsDesktop()
  const threads = useThreads()
  const defaultPersonaId = useSettings((state) => state.defaultPersonaId)
  const baseId = useId()
  const ids = {
    name: `${baseId}-name`,
    emoji: `${baseId}-emoji`,
    tagline: `${baseId}-tagline`,
    avatarLabel: `${baseId}-avatar-label`,
    avatarUpload: `${baseId}-avatar`,
    soul: `${baseId}-soul`,
    sarcasm: `${baseId}-sarcasm`,
    world: `${baseId}-world`,
    catchphrase: `${baseId}-catchphrase`,
    greeting: `${baseId}-greeting`,
  }

  const initialDraft = (): PersonaDraft => {
    if (!base) return createBlankPersonaDraft()
    const next = personaToDraft(base)
    if (next.avatar === undefined && isPixelPersonaId(base.id)) {
      next.avatar = pixelAvatarValue(base.id)
    }
    return next
  }
  const [draft, setDraft] = useState<PersonaDraft>(initialDraft)
  const [initialSnapshot] = useState(() => JSON.stringify(initialDraft()))
  const [section, setSection] = useState<EditorSectionId>('basics')
  const [view, setView] = useState<ViewId>('build')
  const [saving, setSaving] = useState(false)
  const [attemptedSave, setAttemptedSave] = useState(false)
  const [worldInput, setWorldInput] = useState('')
  const [worldError, setWorldError] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const skipGuardRef = useRef(false)

  const currentSnapshot = useMemo(() => JSON.stringify(draft), [draft])
  const dirty = currentSnapshot !== initialSnapshot
  const errors = useMemo<PersonaDraftErrors>(() => validatePersonaDraft(draft), [draft])

  const shouldBlock = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) =>
      dirty &&
      !skipGuardRef.current &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
    [dirty],
  )
  const blocker = useBlocker(shouldBlock)

  useEffect(() => {
    if (!dirty) return
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [dirty])

  const update = useCallback((patch: Partial<PersonaDraft>) => {
    setDraft((previous) => ({ ...previous, ...patch }))
  }, [])

  const avatarPreviewPersona = useMemo(
    () => previewPersonaFromDraft(draft, 'avatar-preview'),
    [draft],
  )

  const applyInspire = useCallback((example: string) => {
    setDraft((previous) => {
      const current = previous.soul.trim()
      const combined = current.length === 0 ? example : `${current}\n${example}`
      return {
        ...previous,
        soul: combined.length <= LIMITS.persona.soul ? combined : example,
      }
    })
  }, [])

  const applyAvatarFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) {
        toast.error(copy.characters.editor.avatarNotImage)
        return
      }
      if (file.size > LIMITS.persona.avatarBytes) {
        toast.error(
          copy.characters.editor.avatarTooBig.replace('{kb}', String(AVATAR_KB)),
        )
        return
      }
      void (async () => {
        try {
          const dataUrl = await readFileAsDataUrl(file)
          const avatarError = validateAvatar(dataUrl)
          if (avatarError) {
            toast.error(avatarError)
            return
          }
          await assertImageDecodes(dataUrl)
          update({ avatar: dataUrl })
        } catch {
          toast.error(copy.characters.editor.avatarReadFailed)
        }
      })()
    },
    [update],
  )

  const removeAvatar = useCallback(() => {
    setDraft((previous) => {
      const next = { ...previous }
      delete next.avatar
      return next
    })
  }, [])

  const presetWorlds = draft.analogyWorlds.filter(isAnalogyPreset)
  const customWorlds = draft.analogyWorlds.filter((world) => !isAnalogyPreset(world))

  const handlePresetWorlds = (next: string[]) => {
    setWorldError(null)
    const combined = [...next, ...customWorlds]
    if (combined.length > LIMITS.persona.analogyWorlds) {
      setWorldError(
        copy.characters.editor.analogyMax.replace(
          '{max}',
          String(LIMITS.persona.analogyWorlds),
        ),
      )
      return
    }
    update({ analogyWorlds: combined })
  }

  const addCustomWorld = () => {
    setWorldError(null)
    const value = worldInput.trim()
    if (value.length === 0) return
    if (value.length > LIMITS.persona.analogyWorld) {
      setWorldError(
        copy.characters.editor.analogyTooLong.replace(
          '{max}',
          String(LIMITS.persona.analogyWorld),
        ),
      )
      return
    }
    if (draft.analogyWorlds.some((world) => world.toLowerCase() === value.toLowerCase())) {
      setWorldError(copy.characters.editor.analogyDuplicate)
      return
    }
    if (draft.analogyWorlds.length >= LIMITS.persona.analogyWorlds) {
      setWorldError(
        copy.characters.editor.analogyMax.replace(
          '{max}',
          String(LIMITS.persona.analogyWorlds),
        ),
      )
      return
    }
    update({ analogyWorlds: [...draft.analogyWorlds, value] })
    setWorldInput('')
  }

  const removeWorld = (world: string) => {
    setWorldError(null)
    update({ analogyWorlds: draft.analogyWorlds.filter((item) => item !== world) })
  }

  const updateCatchphrase = (index: number, value: string) => {
    update({
      catchphrases: draft.catchphrases.map((phrase, phraseIndex) =>
        phraseIndex === index ? value : phrase,
      ),
    })
  }

  const addCatchphrase = () => {
    if (draft.catchphrases.length >= LIMITS.persona.catchphrases) return
    update({ catchphrases: [...draft.catchphrases, ''] })
  }

  const removeCatchphrase = (index: number) => {
    update({
      catchphrases: draft.catchphrases.filter((_, phraseIndex) => phraseIndex !== index),
    })
  }

  const nameInvalid =
    Boolean(errors.name) && (attemptedSave || draft.name.length > 0)
  const emojiInvalid =
    Boolean(errors.emoji) && (attemptedSave || draft.emoji.length > 0)
  const hasSectionError = (sectionId: EditorSectionId): boolean => {
    if (sectionId === 'basics') {
      return nameInvalid || emojiInvalid || Boolean(errors.avatar || errors.tagline)
    }
    if (sectionId === 'soul') return Boolean(errors.soul)
    if (sectionId === 'teaching') return Boolean(errors.analogyWorlds)
    return Boolean(errors.catchphrases || errors.greeting)
  }
  const sectionStatuses: Record<EditorSectionId, EditorSectionStatus> = {
    basics: getSectionStatus(draft, 'basics', hasSectionError('basics')),
    soul: getSectionStatus(draft, 'soul', hasSectionError('soul')),
    teaching: getSectionStatus(draft, 'teaching', hasSectionError('teaching')),
    signature: getSectionStatus(draft, 'signature', hasSectionError('signature')),
  }

  const handleSave = useCallback(() => {
    void (async () => {
      if (saving) return
      if (Object.keys(errors).length > 0) {
        setAttemptedSave(true)
        const firstSection: EditorSectionId =
          errors.name || errors.emoji || errors.avatar || errors.tagline
            ? 'basics'
            : errors.soul
              ? 'soul'
              : errors.analogyWorlds
                ? 'teaching'
                : 'signature'
        setSection(firstSection)
        setView('build')
        toast.error(copy.characters.editor.errors.fix)
        return
      }
      setSaving(true)
      try {
        const id = mode === 'edit' && base ? base.id : nanoid()
        const persona = buildPersonaFromDraft(draft, {
          id,
          createdAt: mode === 'edit' && base ? base.createdAt : undefined,
        })
        await savePersona(persona)
        skipGuardRef.current = true
        toast.success(
          mode === 'remix' ? copy.characters.editor.savedRemix : copy.characters.editor.saved,
        )
        navigate('/characters')
      } catch {
        toast.error(copy.characters.saveFailed)
      } finally {
        setSaving(false)
      }
    })()
  }, [base, draft, errors, mode, navigate, saving])

  const handleSetDefault = useCallback(() => {
    if (!base) return
    try {
      useSettings.getState().set({ defaultPersonaId: base.id })
      toast.success(copy.characters.defaultSet.replace('{name}', base.name))
    } catch {
      toast.error(copy.characters.defaultFailed)
    }
  }, [base])

  const canDelete = mode === 'edit' && base !== null && !base.builtIn

  const openDelete = useCallback(() => {
    if (!canDelete) return
    setDeleteOpen(true)
  }, [canDelete])

  const handleDeleteOpenChange = useCallback(
    (open: boolean) => {
      if (!open && deleting) return
      setDeleteOpen(open)
    },
    [deleting],
  )

  const confirmDelete = useCallback(() => {
    if (!base || deleting) return
    const target = base
    void (async () => {
      setDeleting(true)
      try {
        // Threads using this character fall back to NiNi, matching the cast
        // sheet delete flow (repos and updateThread are unchanged).
        const affected = threads.filter((thread) => thread.personaId === target.id)
        await Promise.all(
          affected.map((thread) =>
            updateThread(thread.id, { personaId: DEFAULT_PERSONA_ID }),
          ),
        )
        if (useSettings.getState().defaultPersonaId === target.id) {
          useSettings.getState().set({ defaultPersonaId: DEFAULT_PERSONA_ID })
        }
        const removed = await deletePersona(target.id)
        if (!removed) {
          toast.error(copy.characters.deleteFailed)
          setDeleteOpen(false)
          return
        }
        skipGuardRef.current = true
        toast.success(copy.characters.deleted)
        setDeleteOpen(false)
        navigate('/characters')
      } catch {
        toast.error(copy.characters.deleteFailed)
      } finally {
        setDeleting(false)
      }
    })()
  }, [base, deleting, navigate, threads])

  const pageTitle =
    mode === 'new'
      ? copy.characters.editor.newTitle
      : mode === 'remix'
        ? copy.characters.editor.remixTitle.replace(
            '{name}',
            sourceName ?? copy.characters.preview.fallbackName,
          )
        : copy.characters.editor.editTitle
  const eyebrow =
    mode === 'edit'
      ? copy.characters.editor.editEyebrow
      : mode === 'remix'
        ? copy.characters.editor.remixEyebrow
        : copy.characters.eyebrow
  const sectionTitle =
    mode === 'new'
      ? copy.characters.editor.newFormTitle
      : mode === 'remix'
        ? copy.characters.editor.remixFormTitle
        : base && base.name.trim().length > 0
          ? base.name
          : pageTitle
  const saveLabel = saving
    ? copy.characters.editor.saving
    : mode === 'new'
      ? copy.characters.editor.saveNew
      : mode === 'remix'
        ? copy.characters.editor.saveRemix
        : copy.characters.editor.save
  const description =
    mode === 'edit'
      ? copy.characters.editor.editDescription
      : mode === 'remix'
        ? copy.characters.editor.remixDescription
        : copy.characters.editor.newDescription

  const fallbackCharacterName = draft.name.trim() || copy.characters.preview.fallbackName
  const sarcasmSample = copy.characters.editor.sarcasmSamples[draft.sarcasm].replace(
    '{name}',
    fallbackCharacterName,
  )

  const basicsForm = (
    <FieldGroup className="min-w-0 gap-5">
      <div className="flex min-w-0 flex-col gap-4">
        <Field data-invalid={nameInvalid ? true : undefined} className="min-w-0">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <FieldLabel htmlFor={ids.name} className={PAPER_LABEL_CLASS}>
              {copy.characters.editor.nameLabel}
            </FieldLabel>
            <span
              className={cn(
                PAPER_COUNTER_CLASS,
                draft.name.length > LIMITS.persona.name && PAPER_COUNTER_OVER_CLASS,
              )}
            >
              {draft.name.length}/{LIMITS.persona.name}
            </span>
          </div>
          <Input
            id={ids.name}
            value={draft.name}
            onChange={(event) => update({ name: event.target.value })}
            placeholder={copy.characters.editor.namePlaceholder}
            className={PAPER_FIELD_CLASS}
            aria-invalid={nameInvalid ? true : undefined}
            autoComplete="off"
          />
          {nameInvalid ? (
            <FieldError>{errors.name}</FieldError>
          ) : (
            <FieldDescription>{copy.characters.editor.nameHint}</FieldDescription>
          )}
        </Field>

        <Field data-invalid={emojiInvalid ? true : undefined} className="min-w-0">
          <FieldLabel htmlFor={ids.emoji} className={PAPER_LABEL_CLASS}>
            {copy.characters.editor.emojiLabel}
          </FieldLabel>
          <Input
            id={ids.emoji}
            value={draft.emoji}
            onChange={(event) => update({ emoji: event.target.value })}
            placeholder={copy.characters.editor.emojiPlaceholder}
            className={cn(PAPER_FIELD_CLASS, 'max-w-28')}
            aria-invalid={emojiInvalid ? true : undefined}
            autoComplete="off"
          />
          {emojiInvalid ? (
            <FieldError>{errors.emoji}</FieldError>
          ) : (
            <FieldDescription>{copy.characters.editor.emojiHint}</FieldDescription>
          )}
          <div
            role="group"
            aria-label={copy.characters.editor.emojiQuickLabel}
            className="grid w-full max-w-sm grid-cols-6 gap-2 pt-1"
          >
            {PERSONA_EMOJI_CHOICES.map((emoji) => {
              const selected = draft.emoji === emoji
              return (
                <Button
                  key={emoji}
                  type="button"
                  variant={selected ? 'tab' : 'outline'}
                  size="icon-lg"
                  className={cn(
                    'size-11 min-h-11 rounded-lg p-0 text-lg',
                    selected && 'ring-2 ring-primary ring-offset-2 ring-offset-paper',
                  )}
                  aria-label={copy.characters.editor.emojiQuickAria.replace(
                    '{emoji}',
                    emoji,
                  )}
                  aria-pressed={selected}
                  onClick={() => update({ emoji })}
                >
                  {emoji}
                </Button>
              )
            })}
          </div>
        </Field>
      </div>

      <Field data-invalid={errors.tagline ? true : undefined} className="min-w-0">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <FieldLabel htmlFor={ids.tagline} className={PAPER_LABEL_CLASS}>
            {copy.characters.editor.taglineLabel}
          </FieldLabel>
          <span
            className={cn(
              PAPER_COUNTER_CLASS,
              draft.tagline.length > LIMITS.persona.tagline && PAPER_COUNTER_OVER_CLASS,
            )}
          >
            {draft.tagline.length}/{LIMITS.persona.tagline}
          </span>
        </div>
        <Input
          id={ids.tagline}
          value={draft.tagline}
          onChange={(event) => update({ tagline: event.target.value })}
          placeholder={copy.characters.editor.taglinePlaceholder}
          className={PAPER_FIELD_CLASS}
          aria-invalid={errors.tagline ? true : undefined}
          autoComplete="off"
        />
        {errors.tagline ? (
          <FieldError>{errors.tagline}</FieldError>
        ) : (
          <FieldDescription>{copy.characters.editor.taglineHint}</FieldDescription>
        )}
      </Field>

      <Field data-invalid={errors.avatar ? true : undefined} className="min-w-0">
        <FieldLabel id={ids.avatarLabel} className={PAPER_LABEL_CLASS}>
          {copy.characters.editor.avatarLabel}
        </FieldLabel>
        <EditorAvatarPicker
          avatar={draft.avatar}
          inputId={ids.avatarUpload}
          labelId={ids.avatarLabel}
          invalid={Boolean(errors.avatar)}
          previewPersona={avatarPreviewPersona}
          onPickAvatar={(avatar) => update({ avatar })}
          onRemoveAvatar={removeAvatar}
          onFile={applyAvatarFile}
        />
        {errors.avatar ? (
          <FieldError>{errors.avatar}</FieldError>
        ) : (
          <FieldDescription>
            {copy.characters.editor.avatarHint.replace('{kb}', String(AVATAR_KB))}
          </FieldDescription>
        )}
      </Field>

      <Field className="min-w-0">
        <FieldLabel className={PAPER_LABEL_CLASS}>
          {copy.characters.editor.voiceLabel}
        </FieldLabel>
        <FieldDescription>{copy.characters.editor.voiceHint}</FieldDescription>
        <div
          role="radiogroup"
          aria-label={copy.characters.editor.voiceGroupAria}
          className="grid min-w-0 gap-2 sm:grid-cols-2"
        >
          {VOICE_IDS.map((voiceId) => {
            const selected = draft.voiceId === voiceId
            const presetCopy = copy.voice.presets[voiceId]
            return (
              <div
                key={voiceId}
                data-voice-id={voiceId}
                data-selected={selected ? 'true' : undefined}
                className={cn(
                  'flex min-w-0 items-center gap-1.5 rounded-xl border-2 bg-paper pe-2 transition-[background-color,border-color,box-shadow] duration-150 ease-out motion-reduce:transition-none',
                  selected
                    ? 'border-foreground/80 bg-hl-1/40 shadow-ink'
                    : 'border-foreground/30',
                )}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={copy.characters.editor.voiceSelectAria.replace(
                    '{voice}',
                    presetCopy.label,
                  )}
                  onClick={() => update({ voiceId })}
                  className="flex min-h-14 min-w-0 flex-1 items-start gap-2 rounded-xl px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border-2',
                      selected
                        ? 'border-primary bg-primary'
                        : 'border-foreground/40 bg-paper',
                    )}
                  >
                    {selected ? (
                      <span className="size-1.5 rounded-full bg-primary-foreground" />
                    ) : null}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="min-w-0 text-sm font-semibold wrap-break-word">
                      {presetCopy.label}
                    </span>
                    <span className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
                      {presetCopy.description}
                    </span>
                  </span>
                </button>
                <SampleVoiceButton
                  playKey={`preset:${voiceId}`}
                  src={VOICE_PRESETS[voiceId].sampleSrc}
                  personaName={presetCopy.label}
                  iconOnly
                  className="shrink-0"
                />
              </div>
            )
          })}
        </div>
      </Field>
    </FieldGroup>
  )

  const soulForm = (
    <FieldGroup className="min-w-0 gap-5">
      <Field data-invalid={errors.soul ? true : undefined} className="min-w-0">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <FieldLabel htmlFor={ids.soul} className={PAPER_LABEL_CLASS}>
            {copy.characters.editor.soulLabel}
          </FieldLabel>
          <span
            className={cn(
              PAPER_COUNTER_CLASS,
              draft.soul.length > LIMITS.persona.soul && PAPER_COUNTER_OVER_CLASS,
            )}
          >
            {draft.soul.length}/{LIMITS.persona.soul}
          </span>
        </div>
        <Textarea
          id={ids.soul}
          value={draft.soul}
          onChange={(event) => update({ soul: event.target.value })}
          placeholder={copy.characters.editor.soulPlaceholder}
          className={cn(PAPER_TEXTAREA_CLASS, 'min-h-44 text-base')}
          aria-invalid={errors.soul ? true : undefined}
        />
        {errors.soul ? (
          <FieldError>{errors.soul}</FieldError>
        ) : (
          <FieldDescription>{copy.characters.editor.soulHint}</FieldDescription>
        )}
      </Field>

      <div
        data-slot="editor-inspire-box"
        className="flex min-w-0 flex-col gap-2 rounded-xl border-2 border-dashed border-foreground/30 bg-card/40 p-3"
      >
        <div className="flex min-w-0 items-center gap-2">
          <SparklesIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
          <p className="font-hand text-base font-bold text-foreground">
            {copy.characters.editor.inspireLabel}
          </p>
        </div>
        <p className="min-w-0 text-xs text-muted-foreground wrap-break-word">
          {copy.characters.editor.inspireHint}
        </p>
        <div className="flex min-w-0 flex-col gap-2">
          {copy.characters.editor.inspireExamples.map((example, index) => (
            <Button
              key={index}
              type="button"
              variant="outline"
              className="h-auto min-h-11 w-full min-w-0 justify-start gap-2 border-2 border-foreground/30 bg-paper px-3 py-2 text-left text-sm font-normal whitespace-normal shadow-none hover:border-foreground/60"
              onClick={() => applyInspire(example)}
            >
              <span
                aria-hidden="true"
                className="flex size-5 shrink-0 items-center justify-center rounded-md border border-foreground/30 bg-sticky font-mono text-[0.65rem] leading-none font-bold text-foreground"
              >
                {index + 1}
              </span>
              <span className="min-w-0 text-left wrap-break-word">{example}</span>
            </Button>
          ))}
        </div>
      </div>
    </FieldGroup>
  )

  const teachingForm = (
    <FieldGroup className="min-w-0 gap-6">
      <Field className="min-w-0">
        <FieldLabel className={PAPER_LABEL_CLASS}>
          {copy.characters.editor.styleLabel}
        </FieldLabel>
        <FieldDescription>{copy.characters.editor.styleHint}</FieldDescription>
        <ToggleGroup
          className="grid w-full min-w-0 grid-cols-1 gap-2 sm:grid-cols-2"
          value={[draft.style]}
          onValueChange={(next) => {
            const value = next[0]
            if (value) update({ style: value as TeachingStyle })
          }}
        >
          {TEACHING_STYLES.map((style) => {
            const selected = draft.style === style
            return (
              <ToggleGroupItem
                key={style}
                value={style}
                variant="outline"
                className="h-auto min-h-14 w-full min-w-0 flex-col items-start justify-start gap-1 rounded-xl border-2 border-foreground/30 bg-paper px-3 py-2.5 text-left whitespace-normal text-foreground shadow-none transition-[background-color,border-color,box-shadow] duration-150 ease-out aria-pressed:border-foreground/80 aria-pressed:bg-accent/50 aria-pressed:shadow-ink motion-reduce:transition-none"
              >
                <span className="flex w-full min-w-0 items-center justify-between gap-2">
                  <span className="min-w-0 text-sm font-semibold wrap-break-word">
                    {copy.onboarding.styleOptions[style].label}
                  </span>
                  {selected ? (
                    <CheckIcon
                      aria-hidden="true"
                      className="size-3.5 shrink-0 text-success"
                    />
                  ) : null}
                </span>
                <span className="min-w-0 text-xs leading-snug font-normal text-muted-foreground whitespace-normal wrap-break-word">
                  {copy.onboarding.styleOptions[style].demo}
                </span>
              </ToggleGroupItem>
            )
          })}
        </ToggleGroup>
      </Field>

      <Field
        data-invalid={errors.analogyWorlds || worldError ? true : undefined}
        className="min-w-0"
      >
        <div className="flex min-w-0 items-center justify-between gap-2">
          <FieldLabel htmlFor={ids.world} className={PAPER_LABEL_CLASS}>
            {copy.characters.editor.analogyLabel}
          </FieldLabel>
          <span
            className={cn(
              PAPER_COUNTER_CLASS,
              draft.analogyWorlds.length > LIMITS.persona.analogyWorlds &&
                PAPER_COUNTER_OVER_CLASS,
            )}
          >
            {draft.analogyWorlds.length}/{LIMITS.persona.analogyWorlds}
          </span>
        </div>
        <FieldDescription>
          {copy.characters.editor.analogyHint
            .replace('{max}', String(LIMITS.persona.analogyWorlds))
            .replace('{chars}', String(LIMITS.persona.analogyWorld))}
        </FieldDescription>

        {draft.analogyWorlds.length > 0 ? (
          <div className="flex min-w-0 flex-col gap-1.5">
            <p className="font-hand text-xs font-bold text-muted-foreground">
              {copy.characters.editor.analogySelectedLabel}
            </p>
            <div className="flex min-w-0 flex-wrap gap-2">
              {draft.analogyWorlds.map((world) => (
                <Button
                  key={world}
                  type="button"
                  variant="tab"
                  size="sm"
                  className="min-h-11 gap-1.5 rounded-md px-3 whitespace-normal"
                  aria-label={copy.characters.editor.analogyRemove.replace(
                    '{world}',
                    world,
                  )}
                  onClick={() => removeWorld(world)}
                >
                  <span className="min-w-0 wrap-break-word">{world}</span>
                  <Trash2Icon aria-hidden="true" className="size-3.5" />
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <p className="min-w-0 rounded-lg border border-dashed border-foreground/25 bg-card/40 px-3 py-2 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
            {copy.characters.editor.analogyEmpty}
          </p>
        )}

        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="font-hand text-xs font-bold text-muted-foreground">
            {copy.characters.editor.analogyPresetsLabel}
          </p>
          <ToggleGroup
            multiple
            className="flex w-full min-w-0 flex-wrap gap-2"
            value={presetWorlds}
            onValueChange={handlePresetWorlds}
          >
            {ANALOGY_PRESETS.map((world) => {
              const selected = presetWorlds.includes(world)
              return (
                <ToggleGroupItem
                  key={world}
                  value={world}
                  variant="outline"
                  className={PAPER_CHIP_CLASS}
                >
                  {selected ? (
                    <CheckIcon
                      aria-hidden="true"
                      className="size-3.5 shrink-0 text-success"
                    />
                  ) : null}
                  <span className="min-w-0">{world}</span>
                </ToggleGroupItem>
              )
            })}
          </ToggleGroup>
        </div>

        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            id={ids.world}
            value={worldInput}
            onChange={(event) => {
              setWorldInput(event.target.value)
              if (worldError) setWorldError(null)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                addCustomWorld()
              }
            }}
            placeholder={copy.characters.editor.analogyPlaceholder}
            className={cn(PAPER_FIELD_CLASS, 'min-w-0 flex-1')}
            aria-label={copy.characters.editor.analogyCustomAria}
            aria-invalid={worldError ? true : undefined}
            autoComplete="off"
          />
          <Button
            type="button"
            variant="outline"
            className="min-h-11 shrink-0 border-2 border-foreground/50 bg-paper px-3 whitespace-normal"
            onClick={addCustomWorld}
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            {copy.characters.editor.analogyAdd}
          </Button>
        </div>
        {worldError || errors.analogyWorlds ? (
          <FieldError>{worldError ?? errors.analogyWorlds}</FieldError>
        ) : null}
      </Field>

      <Field className="min-w-0">
        <div className="flex min-w-0 flex-col gap-3 rounded-xl border-2 border-foreground/40 bg-card/40 p-3">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <FieldLabel htmlFor={ids.sarcasm} className={PAPER_LABEL_CLASS}>
              {copy.characters.editor.sarcasmLabel}
            </FieldLabel>
            <span className={PAPER_COUNTER_CLASS}>{draft.sarcasm}/5</span>
          </div>
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden="true" className="font-mono text-xs text-muted-foreground">
              0
            </span>
            <Slider
              id={ids.sarcasm}
              className={cn(
                'min-w-0 flex-1 py-2',
                '[&_[data-slot=slider-track]]:h-2',
                '[&_[data-slot=slider-thumb]]:size-5',
                '[&_[data-slot=slider-thumb]]:after:-inset-3',
              )}
              min={0}
              max={5}
              step={1}
              value={[draft.sarcasm]}
              onValueChange={(value) => {
                const next = Array.isArray(value) ? value[0] : value
                if (typeof next === 'number') update({ sarcasm: clampSarcasm(next) })
              }}
              aria-label={copy.characters.editor.sarcasmSliderAria}
            />
            <span aria-hidden="true" className="font-mono text-xs text-muted-foreground">
              5
            </span>
          </div>
          <p className="min-w-0 font-hand text-sm font-bold text-foreground">
            {copy.onboarding.roastLabels[draft.sarcasm]}
          </p>
          <p className="min-h-10 min-w-0 rounded-lg border border-dashed border-foreground/30 bg-paper px-3 py-2 text-sm leading-relaxed text-muted-foreground wrap-break-word">
            {sarcasmSample}
          </p>
          <FieldDescription>{copy.characters.editor.sarcasmGuardrail}</FieldDescription>
        </div>
      </Field>
    </FieldGroup>
  )

  const signatureForm = (
    <FieldGroup className="min-w-0 gap-6">
      <Field data-invalid={errors.catchphrases ? true : undefined} className="min-w-0">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <FieldLabel className={PAPER_LABEL_CLASS}>
            {copy.characters.editor.catchphrasesLabel}
          </FieldLabel>
          <span
            className={cn(
              PAPER_COUNTER_CLASS,
              draft.catchphrases.length > LIMITS.persona.catchphrases &&
                PAPER_COUNTER_OVER_CLASS,
            )}
          >
            {draft.catchphrases.length}/{LIMITS.persona.catchphrases}
          </span>
        </div>
        <FieldDescription>
          {copy.characters.editor.catchphrasesHint
            .replace('{max}', String(LIMITS.persona.catchphrases))
            .replace('{chars}', String(LIMITS.persona.catchphrase))}
        </FieldDescription>
        {draft.catchphrases.length === 0 ? (
          <p className="min-w-0 rounded-lg border border-dashed border-foreground/25 bg-card/40 px-3 py-2 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
            {copy.characters.editor.catchphraseEmpty}
          </p>
        ) : (
          <div className="flex min-w-0 flex-col gap-3">
            {draft.catchphrases.map((phrase, index) => {
              const over = phrase.length > LIMITS.persona.catchphrase
              return (
                <div key={index} className="flex min-w-0 items-start gap-2">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex min-w-0 items-center justify-between gap-2">
                      <label
                        htmlFor={`${ids.catchphrase}-${index}`}
                        className="font-hand text-xs font-bold text-muted-foreground"
                      >
                        {copy.characters.editor.catchphraseLabel.replace(
                          '{n}',
                          String(index + 1),
                        )}
                      </label>
                      <span
                        className={cn(
                          PAPER_COUNTER_CLASS,
                          over && PAPER_COUNTER_OVER_CLASS,
                        )}
                      >
                        {phrase.length}/{LIMITS.persona.catchphrase}
                      </span>
                    </div>
                    <Input
                      id={`${ids.catchphrase}-${index}`}
                      value={phrase}
                      onChange={(event) => updateCatchphrase(index, event.target.value)}
                      placeholder={copy.characters.editor.catchphrasePlaceholder}
                      className={PAPER_FIELD_CLASS}
                      aria-invalid={over ? true : undefined}
                      autoComplete="off"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    className="mt-5 size-11 shrink-0 text-destructive"
                    aria-label={`${copy.characters.editor.catchphraseRemove} ${index + 1}`}
                    onClick={() => removeCatchphrase(index)}
                  >
                    <Trash2Icon aria-hidden="true" />
                  </Button>
                </div>
              )
            })}
          </div>
        )}
        {errors.catchphrases ? <FieldError>{errors.catchphrases}</FieldError> : null}
        <div className="flex min-w-0 flex-col gap-1">
          <div>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 border-2 border-foreground/50 bg-paper px-3 whitespace-normal"
              disabled={draft.catchphrases.length >= LIMITS.persona.catchphrases}
              onClick={addCatchphrase}
            >
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              {copy.characters.editor.catchphraseAdd}
            </Button>
          </div>
          {draft.catchphrases.length >= LIMITS.persona.catchphrases ? (
            <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
              {copy.characters.editor.catchphraseMax.replace(
                '{max}',
                String(LIMITS.persona.catchphrases),
              )}
            </p>
          ) : null}
        </div>
      </Field>

      <Field data-invalid={errors.greeting ? true : undefined} className="min-w-0">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <FieldLabel htmlFor={ids.greeting} className={PAPER_LABEL_CLASS}>
            {copy.characters.editor.greetingLabel}
          </FieldLabel>
          <span
            className={cn(
              PAPER_COUNTER_CLASS,
              draft.greeting.length > LIMITS.persona.greeting && PAPER_COUNTER_OVER_CLASS,
            )}
          >
            {draft.greeting.length}/{LIMITS.persona.greeting}
          </span>
        </div>
        <Textarea
          id={ids.greeting}
          value={draft.greeting}
          onChange={(event) => update({ greeting: event.target.value })}
          placeholder={copy.characters.editor.greetingPlaceholder}
          className={cn(PAPER_TEXTAREA_CLASS, 'min-h-20 text-base')}
          aria-invalid={errors.greeting ? true : undefined}
        />
        {errors.greeting ? (
          <FieldError>{errors.greeting}</FieldError>
        ) : (
          <FieldDescription>
            {copy.characters.editor.greetingHint.replace(
              '{max}',
              String(LIMITS.persona.greeting),
            )}
          </FieldDescription>
        )}
      </Field>

      <Field className="min-w-0">
        <FieldLabel className={PAPER_LABEL_CLASS}>
          {copy.characters.editor.accentLabel}
        </FieldLabel>
        <FieldDescription>{copy.characters.editor.accentHint}</FieldDescription>
        <ToggleGroup
          className="flex w-full min-w-0 flex-wrap gap-2"
          value={[String(draft.accent)]}
          onValueChange={(next) => {
            const value = next[0]
            if (value === '0' || value === '1' || value === '2') {
              update({ accent: Number(value) as PersonaConfig['accent'] })
            }
          }}
        >
          {([0, 1, 2] as const).map((accent) => {
            const selected = draft.accent === accent
            return (
              <ToggleGroupItem
                key={accent}
                value={String(accent)}
                variant="outline"
                className={cn(PAPER_CHIP_CLASS, 'gap-2')}
                aria-label={copy.characters.editor.accentAria.replace(
                  '{label}',
                  copy.characters.editor.accentNames[accent],
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-4 shrink-0 rounded-sm border border-foreground/60',
                    ACCENT_SWATCH[accent],
                  )}
                />
                <span className="min-w-0">{copy.characters.editor.accentNames[accent]}</span>
                {selected ? (
                  <CheckIcon
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-success"
                  />
                ) : null}
              </ToggleGroupItem>
            )
          })}
        </ToggleGroup>
      </Field>

      <PersonaSummaryCard persona={avatarPreviewPersona} />
    </FieldGroup>
  )

  const formContent = (
    <div className="flex min-w-0 flex-col gap-4">
      <EditorBuildRoom
        section={section}
        onSectionChange={setSection}
        statuses={sectionStatuses}
      >
        <TabsContent value="basics" className="min-w-0">
          {basicsForm}
        </TabsContent>
        <TabsContent value="soul" className="min-w-0">
          {soulForm}
        </TabsContent>
        <TabsContent value="teaching" className="min-w-0">
          {teachingForm}
        </TabsContent>
        <TabsContent value="signature" className="min-w-0">
          {signatureForm}
        </TabsContent>
      </EditorBuildRoom>

      <div className="flex min-w-0 flex-wrap items-center gap-2 border-t-2 border-dashed border-foreground/20 pt-4">
        {mode === 'edit' && base ? (
          defaultPersonaId === base.id ? (
            <span className="inline-flex min-h-11 -rotate-1 items-center rounded-full border-2 border-foreground/80 bg-hl-3 px-3 font-hand text-xs leading-none font-bold text-hl-ink shadow-ink">
              {copy.characters.defaultTag}
            </span>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 border-2 border-foreground/50 bg-paper px-3 whitespace-normal"
              onClick={handleSetDefault}
            >
              {copy.characters.setDefault}
            </Button>
          )
        ) : null}
        <Button
          variant="ghost"
          className="min-h-11 px-3 whitespace-normal"
          nativeButton={false}
          render={<Link to="/characters" />}
        >
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          {copy.characters.editor.backToList}
        </Button>
      </div>
    </div>
  )

  const blocked = blocker.state === 'blocked' ? blocker : null
  const guardActions = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 px-4"
        onClick={() => {
          if (blocked) blocked.reset()
        }}
      >
        {copy.characters.unsaved.stay}
      </Button>
      <Button
        type="button"
        variant="destructive"
        className="min-h-11 px-4"
        onClick={() => {
          skipGuardRef.current = true
          if (blocked) blocked.proceed()
        }}
      >
        {copy.characters.unsaved.leave}
      </Button>
    </div>
  )

  const deleteActions = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 px-4"
        disabled={deleting}
        onClick={() => setDeleteOpen(false)}
      >
        {copy.characters.deleteCancel}
      </Button>
      <Button
        type="button"
        variant="destructive"
        className="min-h-11 px-4"
        disabled={deleting}
        aria-busy={deleting || undefined}
        onClick={confirmDelete}
      >
        {deleting ? (
          <Spinner className="size-3.5" aria-hidden="true" />
        ) : (
          <Trash2Icon data-icon="inline-start" aria-hidden="true" />
        )}
        {deleting ? copy.characters.editor.deleting : copy.characters.deleteConfirm}
      </Button>
    </div>
  )

  return (
    <>
      <PageShell
        title={pageTitle}
        back={
          <div className="flex items-center gap-1 sm:gap-2">
            <SidebarTrigger
              aria-label={copy.sidebar.toggle}
              className="hidden size-11 shrink-0 md:inline-flex"
            />
            <Button
              variant="ghost"
              size="icon-lg"
              className="size-11 shrink-0"
              nativeButton={false}
              aria-label={copy.characters.editor.backToList}
              render={<Link to="/characters" />}
            >
              <ArrowLeftIcon aria-hidden="true" />
            </Button>
          </div>
        }
        actions={
          isDesktop ? (
            <EditorActionButtons
              saveLabel={saveLabel}
              saving={saving}
              canDelete={canDelete}
              deleting={deleting}
              onSave={handleSave}
              onDelete={openDelete}
            />
          ) : undefined
        }
        contentClassName="min-h-full max-w-5xl"
      >
        <PageSection
          eyebrow={eyebrow}
          title={sectionTitle}
          description={description}
          className="min-w-0"
        >
          {mode === 'remix' && base ? (
            <EditorSourceNote
              base={base}
              sourceName={sourceName}
              builtInRoute={builtInRoute}
            />
          ) : null}

          {isDesktop ? (
            <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)]">
              <div className="min-w-0">{formContent}</div>
              <aside className="min-w-0 lg:sticky lg:top-4 lg:self-start">
                <CharacterPreview draft={draft} />
              </aside>
            </div>
          ) : (
            <Tabs
              value={view}
              onValueChange={(next) => {
                if (next === 'build' || next === 'test') setView(next)
              }}
              className="min-w-0 gap-4"
            >
              <TabsList
                aria-label={copy.characters.editor.viewsAria}
                className="grid h-auto! min-h-11 w-full grid-cols-2"
              >
                <TabsTrigger value="build" className="h-auto! min-h-11 text-muted-foreground data-active:text-foreground">
                  {copy.characters.editor.viewBuild}
                </TabsTrigger>
                <TabsTrigger value="test" className="h-auto! min-h-11 text-muted-foreground data-active:text-foreground">
                  {copy.characters.editor.viewTest}
                </TabsTrigger>
              </TabsList>
              <TabsContent value="build" className="min-w-0" keepMounted>
                {formContent}
              </TabsContent>
              <TabsContent value="test" className="min-w-0" keepMounted>
                <CharacterPreview
                  draft={draft}
                  onBackToBuild={() => setView('build')}
                />
              </TabsContent>
            </Tabs>
          )}
        </PageSection>

        {!isDesktop ? (
          <EditorActionBar
            saveLabel={saveLabel}
            saving={saving}
            canDelete={canDelete}
            deleting={deleting}
            onSave={handleSave}
            onDelete={openDelete}
          />
        ) : null}
      </PageShell>

      <ConfirmPaperDialog
        open={blocked !== null}
        onOpenChange={(open) => {
          if (!open && blocked) blocked.reset()
        }}
        title={copy.characters.unsaved.title}
        description={copy.characters.unsaved.description}
        actions={guardActions}
      />

      <ConfirmPaperDialog
        open={deleteOpen}
        onOpenChange={handleDeleteOpenChange}
        dismissible={!deleting}
        title={copy.characters.deleteTitle}
        description={
          base
            ? copy.characters.deleteDescription.replace('{name}', base.name)
            : ''
        }
        actions={deleteActions}
      />
    </>
  )
}

/**
 * `/characters/new` (blank or `?remix=<id>`), `/characters/:id` (edit custom)
 * and built-in ids (open their Remix, saving creates a new custom copy).
 */
export default function CharacterEditor() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const remixId = id === undefined ? searchParams.get('remix') : null
  const custom = useCustomPersonas()
  const [fetched, setFetched] = useState<{
    id: string
    persona: PersonaConfig | null
  } | null>(null)

  const lookupId = id ?? remixId ?? null

  useEffect(() => {
    if (!lookupId) return
    if (BUILT_IN_PERSONAS.some((persona) => persona.id === lookupId)) return
    if (custom.some((persona) => persona.id === lookupId)) return
    let cancelled = false
    void getPersona(lookupId)
      .then((persona) => {
        if (cancelled) return
        setFetched({
          id: lookupId,
          persona: persona && !persona.builtIn ? persona : null,
        })
      })
      .catch(() => {
        if (!cancelled) setFetched({ id: lookupId, persona: null })
      })
    return () => {
      cancelled = true
    }
  }, [custom, lookupId])

  let resolved: ResolvedSource
  if (id !== undefined) {
    const builtIn = BUILT_IN_PERSONAS.find((persona) => persona.id === id)
    if (builtIn) {
      resolved = {
        state: 'ready',
        mode: 'remix',
        base: builtIn,
        sourceName: builtIn.name,
        builtInRoute: true,
      }
    } else {
      const liveCustom = custom.find((persona) => persona.id === id)
      const fetchedPersona = fetched?.id === id ? fetched.persona : undefined
      const existing = liveCustom ?? fetchedPersona ?? null
      if (existing) {
        resolved = { state: 'ready', mode: 'edit', base: existing }
      } else if (fetched?.id === id) {
        resolved = { state: 'missing' }
      } else {
        resolved = { state: 'loading' }
      }
    }
  } else if (remixId) {
    const builtIn = BUILT_IN_PERSONAS.find((persona) => persona.id === remixId)
    const liveCustom = custom.find((persona) => persona.id === remixId)
    const fetchedPersona = fetched?.id === remixId ? fetched.persona : undefined
    const source = builtIn ?? liveCustom ?? fetchedPersona ?? null
    if (source) {
      resolved = {
        state: 'ready',
        mode: 'remix',
        base: source,
        sourceName: source.name,
        ...(builtIn ? { builtInRoute: true } : {}),
      }
    } else if (fetched?.id === remixId) {
      resolved = { state: 'missing' }
    } else {
      resolved = { state: 'loading' }
    }
  } else {
    resolved = { state: 'ready', mode: 'new', base: null }
  }

  if (resolved.state === 'loading') return <EditorSkeleton />
  if (resolved.state === 'missing') return <MissingCharacter />

  const editorKey = `${resolved.mode}:${id ?? ''}:${remixId ?? ''}`
  return (
    <CharacterEditorInner
      key={editorKey}
      mode={resolved.mode}
      base={resolved.base}
      sourceName={resolved.sourceName}
      builtInRoute={resolved.builtInRoute}
    />
  )
}
