// src/features/personas/CharacterEditor.tsx, `/characters/new`, `/characters/new?remix=<id>`
// and `/characters/:id` (docs/design-system.md §7 Characters studio).
//
// New / Remix → creates a custom character; edit custom → updates it; a built-in
// id opens in Remix mode (the built-in itself is never modified). Desktop is a
// two-pane layout (form left, live Test kar preview right); phones/tablets get
// *Banao* / *Test kar* tabs. Sections: Basics · Soul · Teaching · Signature.
// Unsaved changes are guarded in-app (useBlocker + confirm Dialog/Drawer) and
// on unload (beforeunload).
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { ChangeEvent } from 'react'
import {
  Link,
  useBlocker,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router'
import type { BlockerFunction } from 'react-router'
import {
  ArrowLeftIcon,
  ImagePlusIcon,
  PlusIcon,
  SaveIcon,
  SparklesIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react'
import { nanoid } from 'nanoid'
import { toast } from 'sonner'
import { cn } from 'cn'
import { LIMITS } from '@shared/limits'
import { BUILT_IN_PERSONAS } from '@shared/personas'
import type { PersonaConfig, TeachingStyle } from '@shared/types'
import { EmptyState } from '@/components/layout/EmptyState'
import { PageSection } from '@/components/layout/PageSection'
import { PageShell } from '@/components/layout/PageShell'
import { Badge } from '@/components/ui/badge'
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
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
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
import { PixelBuddy } from '@/components/brand/PixelBuddy'
import { copy } from '@/copy'
import { isPixelPersonaId } from '@/lib/pixel-buddies/buddies'
import { pixelAvatarValue, pixelCharacterIdFromAvatar } from '@/lib/pixel-buddies/avatar'
import { useIsMobile } from '@/hooks/use-mobile'
import {
  getPersona,
  savePersona,
  useCustomPersonas,
} from '@/lib/repos/personas'
import { useSettings } from '@/stores/settings'
import {
  PERSONA_AVATAR_PRESETS,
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
import { PersonaAvatar } from './PersonaAvatar'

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
type SectionId = 'basics' | 'soul' | 'teaching' | 'signature'
type ViewId = 'build' | 'test'

const SECTIONS: readonly { id: SectionId; label: string }[] = [
  { id: 'basics', label: copy.characters.editor.sectionBasics },
  { id: 'soul', label: copy.characters.editor.sectionSoul },
  { id: 'teaching', label: copy.characters.editor.sectionTeaching },
  { id: 'signature', label: copy.characters.editor.sectionSignature },
]

function isSectionId(value: string): value is SectionId {
  return value === 'basics' || value === 'soul' || value === 'teaching' || value === 'signature'
}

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
  const isMobile = useIsMobile()
  const isDesktop = useIsDesktop()
  const defaultPersonaId = useSettings((state) => state.defaultPersonaId)
  const baseId = useId()
  const ids = {
    name: `${baseId}-name`,
    emoji: `${baseId}-emoji`,
    tagline: `${baseId}-tagline`,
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
  const [section, setSection] = useState<SectionId>('basics')
  const [view, setView] = useState<ViewId>('build')
  const [saving, setSaving] = useState(false)
  const [attemptedSave, setAttemptedSave] = useState(false)
  const [worldInput, setWorldInput] = useState('')
  const [worldError, setWorldError] = useState<string | null>(null)
  const avatarFileRef = useRef<HTMLInputElement>(null)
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

  const handleAvatarFile = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      event.target.value = ''
      if (!file) return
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
  const hasSectionError = (sectionId: SectionId): boolean => {
    if (sectionId === 'basics') {
      return nameInvalid || emojiInvalid || Boolean(errors.avatar || errors.tagline)
    }
    if (sectionId === 'soul') return Boolean(errors.soul)
    if (sectionId === 'teaching') return Boolean(errors.analogyWorlds)
    return Boolean(errors.catchphrases || errors.greeting)
  }

  const handleSave = useCallback(() => {
    void (async () => {
      if (saving) return
      if (Object.keys(errors).length > 0) {
        setAttemptedSave(true)
        const firstSection: SectionId =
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
        <Field
          data-invalid={nameInvalid ? true : undefined}
          className="min-w-0"
        >
          <div className="flex min-w-0 items-center justify-between gap-2">
            <FieldLabel htmlFor={ids.name}>
              {copy.characters.editor.nameLabel}
            </FieldLabel>
            <span
              className={cn(
                'shrink-0 font-mono text-xs text-muted-foreground',
                draft.name.length > LIMITS.persona.name && 'text-destructive',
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
            className="min-h-11 text-base"
            aria-invalid={nameInvalid ? true : undefined}
            autoComplete="off"
          />
          {nameInvalid ? (
            <FieldError>{errors.name}</FieldError>
          ) : (
            <FieldDescription>{copy.characters.editor.nameHint}</FieldDescription>
          )}
        </Field>

        <Field
          data-invalid={emojiInvalid ? true : undefined}
          className="min-w-0"
        >
          <FieldLabel htmlFor={ids.emoji}>{copy.characters.editor.emojiLabel}</FieldLabel>
          <Input
            id={ids.emoji}
            value={draft.emoji}
            onChange={(event) => update({ emoji: event.target.value })}
            placeholder={copy.characters.editor.emojiPlaceholder}
            className="min-h-11 max-w-28 text-base"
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
                  className="size-11 text-lg"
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
          <FieldLabel htmlFor={ids.tagline}>
            {copy.characters.editor.taglineLabel}
          </FieldLabel>
          <span
            className={cn(
              'shrink-0 font-mono text-xs text-muted-foreground',
              draft.tagline.length > LIMITS.persona.tagline && 'text-destructive',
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
          className="min-h-11 text-base"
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
        <FieldLabel htmlFor={ids.avatarUpload}>
          {copy.characters.editor.avatarLabel}
        </FieldLabel>
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <div
            role="img"
            aria-label={copy.characters.editor.avatarCurrent}
            className="flex shrink-0 items-center"
          >
            <PersonaAvatar
              persona={avatarPreviewPersona}
              size="lg"
              className="size-14"
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <input
                ref={avatarFileRef}
                id={ids.avatarUpload}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={handleAvatarFile}
              />
              <Button
                type="button"
                variant="outline"
                className="min-h-11 px-3"
                onClick={() => avatarFileRef.current?.click()}
              >
                <ImagePlusIcon data-icon="inline-start" aria-hidden="true" />
                {draft.avatar
                  ? copy.characters.editor.avatarReplace
                  : copy.characters.editor.avatarUpload}
              </Button>
              {draft.avatar ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11 px-3"
                  onClick={removeAvatar}
                >
                  <XIcon data-icon="inline-start" aria-hidden="true" />
                  {copy.characters.editor.avatarRemove}
                </Button>
              ) : null}
            </div>
            <p className="min-w-0 text-xs text-muted-foreground wrap-break-word">
              {draft.avatar
                ? copy.characters.editor.avatarSetNote
                : copy.characters.editor.avatarUsesEmoji}
            </p>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="font-hand text-xs font-bold text-muted-foreground">
            {copy.characters.editor.avatarPresetsLabel}
          </p>
          <div
            role="group"
            aria-label={copy.characters.editor.avatarPresetsLabel}
            className="flex flex-wrap gap-2"
          >
            {PERSONA_AVATAR_PRESETS.map((src, index) => {
              const selected = draft.avatar === src
              const buddy = pixelCharacterIdFromAvatar(src)
              const label = buddy
                ? copy.characters.editor.avatarPresetBuddyAria.replace(
                    '{name}',
                    copy.pixelBuddies.names[buddy],
                  )
                : copy.characters.editor.avatarPresetAria.replace('{n}', String(index + 1))
              return (
                <Button
                  key={src}
                  type="button"
                  variant={selected ? 'tab' : 'outline'}
                  size="icon-lg"
                  className={cn('size-12 p-0', selected && 'ring-2 ring-primary')}
                  aria-label={label}
                  aria-pressed={selected}
                  onClick={() => update({ avatar: selected ? undefined : src })}
                >
                  {buddy ? (
                    <PixelBuddy
                      body={buddy}
                      size={48}
                      track={false}
                      decorative
                      className="pointer-events-none"
                    />
                  ) : (
                    <img src={src} alt="" width={36} height={36} className="size-9 object-contain" />
                  )}
                </Button>
              )
            })}
          </div>
        </div>
        {errors.avatar ? (
          <FieldError>{errors.avatar}</FieldError>
        ) : (
          <FieldDescription>
            {copy.characters.editor.avatarHint.replace('{kb}', String(AVATAR_KB))}
          </FieldDescription>
        )}
      </Field>
    </FieldGroup>
  )

  const soulForm = (
    <FieldGroup className="min-w-0 gap-5">
      <Field data-invalid={errors.soul ? true : undefined} className="min-w-0">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <FieldLabel htmlFor={ids.soul}>{copy.characters.editor.soulLabel}</FieldLabel>
          <span
            className={cn(
              'shrink-0 font-mono text-xs text-muted-foreground',
              draft.soul.length > LIMITS.persona.soul && 'text-destructive',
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
          className="min-h-44 text-base"
          aria-invalid={errors.soul ? true : undefined}
        />
        {errors.soul ? (
          <FieldError>{errors.soul}</FieldError>
        ) : (
          <FieldDescription>{copy.characters.editor.soulHint}</FieldDescription>
        )}
      </Field>

      <div className="flex min-w-0 flex-col gap-2">
        <p className="font-hand text-base font-bold text-foreground">
          {copy.characters.editor.inspireLabel}
        </p>
        <p className="min-w-0 text-xs text-muted-foreground wrap-break-word">
          {copy.characters.editor.inspireHint}
        </p>
        <div className="flex min-w-0 flex-col gap-2">
          {copy.characters.editor.inspireExamples.map((example, index) => (
            <Button
              key={index}
              type="button"
              variant="outline"
              className="h-auto min-h-11 w-full min-w-0 justify-start px-3 py-2 text-left text-sm font-normal whitespace-normal"
              onClick={() => applyInspire(example)}
            >
              <SparklesIcon data-icon="inline-start" aria-hidden="true" />
              <span className="min-w-0 wrap-break-word">{example}</span>
            </Button>
          ))}
        </div>
      </div>
    </FieldGroup>
  )

  const teachingForm = (
    <FieldGroup className="min-w-0 gap-6">
      <Field className="min-w-0">
        <FieldLabel>{copy.characters.editor.styleLabel}</FieldLabel>
        <FieldDescription>{copy.characters.editor.styleHint}</FieldDescription>
        <ToggleGroup
          className="grid w-full min-w-0 grid-cols-1 gap-2 sm:grid-cols-2"
          value={[draft.style]}
          onValueChange={(next) => {
            const value = next[0]
            if (value) update({ style: value as TeachingStyle })
          }}
        >
          {TEACHING_STYLES.map((style) => (
            <ToggleGroupItem
              key={style}
              value={style}
              variant="outline"
              className="h-auto min-h-11 w-full min-w-0 flex-col items-start gap-0.5 rounded-lg px-3 py-2 text-left whitespace-normal aria-pressed:border-primary aria-pressed:bg-hl-1/50"
            >
              <span className="min-w-0 text-sm font-semibold wrap-break-word">
                {copy.onboarding.styleOptions[style].label}
              </span>
              <span className="min-w-0 text-xs font-normal text-muted-foreground whitespace-normal wrap-break-word">
                {copy.onboarding.styleOptions[style].demo}
              </span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Field>

      <Field
        data-invalid={errors.analogyWorlds || worldError ? true : undefined}
        className="min-w-0"
      >
        <div className="flex min-w-0 items-center justify-between gap-2">
          <FieldLabel htmlFor={ids.world}>
            {copy.characters.editor.analogyLabel}
          </FieldLabel>
          <span
            className={cn(
              'shrink-0 font-mono text-xs text-muted-foreground',
              draft.analogyWorlds.length > LIMITS.persona.analogyWorlds &&
                'text-destructive',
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
                  className="min-h-11 gap-1 px-3"
                  aria-label={copy.characters.editor.analogyRemove.replace(
                    '{world}',
                    world,
                  )}
                  onClick={() => removeWorld(world)}
                >
                  <span className="min-w-0 wrap-break-word">{world}</span>
                  <XIcon aria-hidden="true" />
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <p className="min-w-0 text-xs text-muted-foreground wrap-break-word">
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
            {ANALOGY_PRESETS.map((world) => (
              <ToggleGroupItem
                key={world}
                value={world}
                variant="outline"
                className="min-h-11 w-auto shrink-0 px-3 whitespace-normal aria-pressed:border-primary aria-pressed:bg-hl-1/50"
              >
                {world}
              </ToggleGroupItem>
            ))}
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
            className="min-h-11 min-w-0 flex-1 text-base"
            aria-label={copy.characters.editor.analogyCustomAria}
            aria-invalid={worldError ? true : undefined}
            autoComplete="off"
          />
          <Button
            type="button"
            variant="outline"
            className="min-h-11 shrink-0 px-3"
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
        <div className="flex min-w-0 items-center justify-between gap-2">
          <FieldLabel htmlFor={ids.sarcasm}>
            {copy.characters.editor.sarcasmLabel}
          </FieldLabel>
          <span className="shrink-0 font-mono text-xs text-muted-foreground">
            {draft.sarcasm}/5
          </span>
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
        <p className="min-h-10 min-w-0 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm leading-relaxed text-muted-foreground wrap-break-word">
          {sarcasmSample}
        </p>
        <FieldDescription>{copy.characters.editor.sarcasmGuardrail}</FieldDescription>
      </Field>
    </FieldGroup>
  )

  const signatureForm = (
    <FieldGroup className="min-w-0 gap-6">
      <Field data-invalid={errors.catchphrases ? true : undefined} className="min-w-0">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <FieldLabel>{copy.characters.editor.catchphrasesLabel}</FieldLabel>
          <span
            className={cn(
              'shrink-0 font-mono text-xs text-muted-foreground',
              draft.catchphrases.length > LIMITS.persona.catchphrases &&
                'text-destructive',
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
          <p className="min-w-0 text-xs text-muted-foreground wrap-break-word">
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
                          'shrink-0 font-mono text-xs text-muted-foreground',
                          over && 'text-destructive',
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
                      className="min-h-11 text-base"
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
        <div>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 px-3"
            disabled={draft.catchphrases.length >= LIMITS.persona.catchphrases}
            onClick={addCatchphrase}
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            {copy.characters.editor.catchphraseAdd}
          </Button>
        </div>
      </Field>

      <Field data-invalid={errors.greeting ? true : undefined} className="min-w-0">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <FieldLabel htmlFor={ids.greeting}>
            {copy.characters.editor.greetingLabel}
          </FieldLabel>
          <span
            className={cn(
              'shrink-0 font-mono text-xs text-muted-foreground',
              draft.greeting.length > LIMITS.persona.greeting && 'text-destructive',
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
          className="min-h-20 text-base"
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
        <FieldLabel>{copy.characters.editor.accentLabel}</FieldLabel>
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
          {([0, 1, 2] as const).map((accent) => (
            <ToggleGroupItem
              key={accent}
              value={String(accent)}
              variant="outline"
              className="min-h-11 w-auto gap-2 px-3 aria-pressed:border-primary aria-pressed:bg-muted"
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
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Field>
    </FieldGroup>
  )

  const formContent = (
    <div className="flex min-w-0 flex-col gap-4">
      <Tabs
        value={section}
        onValueChange={(next) => {
          if (typeof next === 'string' && isSectionId(next)) setSection(next)
        }}
        className="min-w-0 gap-4"
      >
        <TabsList
          aria-label={copy.characters.editor.sectionsAria}
          className="grid h-auto! min-h-11 w-full grid-cols-4"
        >
          {SECTIONS.map((item) => (
            <TabsTrigger
              key={item.id}
              value={item.id}
              data-invalid={hasSectionError(item.id) ? 'true' : undefined}
              className="h-auto! min-h-11 min-w-0 gap-1 px-1 text-xs sm:px-2 sm:text-sm"
            >
              <span className="min-w-0 truncate">{item.label}</span>
              {hasSectionError(item.id) ? (
                <span
                  aria-hidden="true"
                  className="size-1.5 shrink-0 rounded-full bg-destructive"
                />
              ) : null}
            </TabsTrigger>
          ))}
        </TabsList>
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
      </Tabs>

      <div className="flex min-w-0 flex-wrap items-center gap-2 border-t border-border pt-4">
        {mode === 'edit' && base ? (
          defaultPersonaId === base.id ? (
            <span className="inline-flex min-h-11 items-center rounded-md border border-border px-3 text-xs font-medium text-muted-foreground">
              {copy.characters.defaultTag}
            </span>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 px-3"
              onClick={handleSetDefault}
            >
              {copy.characters.setDefault}
            </Button>
          )
        ) : null}
        <Button
          variant="ghost"
          className="min-h-11 px-3"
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
          <Button
            type="button"
            className="min-h-11 px-3 sm:px-4"
            disabled={saving}
            onClick={handleSave}
          >
            {saving ? (
              <Spinner className="size-3.5" aria-hidden="true" />
            ) : (
              <SaveIcon data-icon="inline-start" className="hidden sm:block" aria-hidden="true" />
            )}
            {saveLabel}
          </Button>
        }
        contentClassName="max-w-5xl"
      >
        <PageSection
          eyebrow={eyebrow}
          title={sectionTitle}
          description={description}
          className="min-w-0"
        >
          {mode === 'remix' && base ? (
            <div
              data-slot="remix-source-banner"
              className="flex min-w-0 flex-wrap items-start gap-3 rounded-xl border border-border bg-card p-3"
            >
              <PersonaAvatar
                persona={base}
                size="default"
                className="size-11 shrink-0"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span className="min-w-0 font-sans text-sm font-semibold text-foreground wrap-break-word">
                    {copy.characters.editor.remixBannerTitle.replace(
                      '{name}',
                      sourceName ?? base.name,
                    )}
                  </span>
                  <Badge variant="hand" className="shrink-0">
                    {copy.characters.remix}
                  </Badge>
                  <Badge variant="secondary" className="shrink-0">
                    {copy.characters.editor.remixOriginalSafe}
                  </Badge>
                </div>
                <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
                  {builtInRoute
                    ? copy.characters.editor.remixBannerBuiltIn
                    : copy.characters.editor.remixBannerCustom}
                </p>
                <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
                  {copy.characters.editor.remixNameHint}
                </p>
              </div>
            </div>
          ) : mode === 'new' ? (
            <div
              data-slot="new-character-banner"
              className="flex min-w-0 items-start gap-2 rounded-xl border border-dashed border-border bg-card/50 px-3 py-2.5"
            >
              <SparklesIcon
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-primary"
              />
              <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
                {copy.characters.editor.newBanner}
              </p>
            </div>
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
                <TabsTrigger value="build" className="h-auto! min-h-11">
                  {copy.characters.editor.viewBuild}
                </TabsTrigger>
                <TabsTrigger value="test" className="h-auto! min-h-11">
                  {copy.characters.editor.viewTest}
                </TabsTrigger>
              </TabsList>
              <TabsContent value="build" className="min-w-0">
                {formContent}
              </TabsContent>
              <TabsContent value="test" className="min-w-0">
                <CharacterPreview draft={draft} />
              </TabsContent>
            </Tabs>
          )}
        </PageSection>
      </PageShell>

      {isMobile ? (
        <Drawer
          open={blocked !== null}
          onOpenChange={(open) => {
            if (!open && blocked) blocked.reset()
          }}
          showSwipeHandle
        >
          <DrawerContent>
            <DrawerHeader className="min-w-0 text-left">
              <DrawerTitle className="font-display text-lg">
                {copy.characters.unsaved.title}
              </DrawerTitle>
              <DrawerDescription className="min-w-0 wrap-break-word">
                {copy.characters.unsaved.description}
              </DrawerDescription>
            </DrawerHeader>
            <div className="px-4 pt-3 pb-4">
              {guardActions}
            </div>
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog
          open={blocked !== null}
          onOpenChange={(open) => {
            if (!open && blocked) blocked.reset()
          }}
        >
          <DialogContent showCloseButton={false} className="sm:max-w-md">
            <div className="flex min-w-0 items-start justify-between gap-2">
              <DialogHeader className="min-w-0 flex-1 gap-1">
                <DialogTitle className="font-display text-lg">
                  {copy.characters.unsaved.title}
                </DialogTitle>
                <DialogDescription className="min-w-0 wrap-break-word">
                  {copy.characters.unsaved.description}
                </DialogDescription>
              </DialogHeader>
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
            </div>
            {guardActions}
          </DialogContent>
        </Dialog>
      )}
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
