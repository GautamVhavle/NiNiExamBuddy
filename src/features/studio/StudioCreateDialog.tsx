// Shared creation dialog for the three studio tools (mini game, cheat sheet,
// one-page visualisation). Collects the learner's prompt, model choice, optional
// character style and the auto-detected device, builds budgeted chat context,
// calls the studio API, saves the result locally and opens the viewer.
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ChevronDownIcon,
  Gamepad2Icon,
  LoaderCircleIcon,
  MonitorIcon,
  NotebookPenIcon,
  PresentationIcon,
  SmartphoneIcon,
  SquareStackIcon,
  TabletIcon,
  XIcon,
} from 'lucide-react'
import { nanoid } from 'nanoid'
import { toast } from 'sonner'
import { cn } from 'cn'
import { LIMITS } from '@shared/limits'
import type {
  FlashcardDeckData,
  NiniUIMessage,
  StudioArtifact,
  StudioDeviceInfo,
  StudioModelChoice,
  StudioStreamEvent,
  TierId,
  VisualMode,
} from '@shared/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { copy } from '@/copy'
import { ChoiceGroup } from '@/features/settings/ChoiceGroup'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { usePersonas } from '@/features/personas/usePersonas'
import { errorMessage, isAborted, streamFlashcards, streamStudio } from '@/lib/api'
import type {
  CheatSheetRecord,
  FlashcardDeckRecord,
  GameRecord,
  StudioKind,
  VisualRecord,
} from '@/lib/db'
import { saveFlashcardDeck } from '@/lib/repos/studio'
import { useSettings } from '@/stores/settings'
import { useStudioViewer } from '@/stores/studio-viewer'
import { metaFromArtifact } from './artifact-meta'
import {
  buildStudioBaseRequest,
  detectStudioDevice,
  recentStudioTraits,
} from './context'

const MODEL_ORDER: readonly StudioModelChoice[] = ['auto', 'fast', 'pro']
const MODE_ORDER: readonly VisualMode[] = ['nini', 'professional']
const SAFE_THREAD_ID = /^[A-Za-z0-9_-]{1,128}$/

/** Expected artifact length (chars) per kind; drives the progress bar estimate. */
const EXPECTED_CHARS: Record<StudioKind, number> = {
  game: 15000,
  cheatsheet: 14000,
  visual: 16000,
  flashcard: 3500,
}

type StreamStage =
  | { kind: 'thinking' }
  | { kind: 'building'; chars: number }
  | { kind: 'verifying' }
  | { kind: 'fixing'; chars: number }
  | { kind: 'checking' }

export type StudioCreateContext = {
  threadId?: string | null
  messages?: readonly NiniUIMessage[]
  notebookId?: string | null
  personaId?: string
  tier?: TierId
}

export type StudioCreateDialogProps = {
  open: boolean
  kind: StudioKind
  onOpenChange: (open: boolean) => void
  /** Folder that receives the new item (null = root). */
  folderId?: string | null
  /** Present when opened from a chat so transcript + docs are included. */
  context?: StudioCreateContext | null
  initialPrompt?: string
  initialMode?: VisualMode
  initialModel?: StudioModelChoice
}

function kindIcon(kind: StudioKind) {
  if (kind === 'game') return <Gamepad2Icon className="size-5" aria-hidden="true" />
  if (kind === 'cheatsheet') return <NotebookPenIcon className="size-5" aria-hidden="true" />
  if (kind === 'flashcard') return <SquareStackIcon className="size-5" aria-hidden="true" />
  return <PresentationIcon className="size-5" aria-hidden="true" />
}

function kindIconTile(kind: StudioKind): string {
  if (kind === 'game') return 'bg-hl-1 text-hl-ink'
  if (kind === 'cheatsheet') return 'bg-sticky text-foreground'
  if (kind === 'flashcard') return 'bg-hl-3 text-hl-ink'
  return 'bg-hl-2 text-hl-ink'
}

function kindTitle(kind: StudioKind): string {
  if (kind === 'game') return copy.studio.create.gameTitle
  if (kind === 'cheatsheet') return copy.studio.create.cheatSheetTitle
  if (kind === 'flashcard') return copy.studio.create.flashcardTitle
  return copy.studio.create.visualTitle
}

function kindDescription(kind: StudioKind): string {
  if (kind === 'game') return copy.studio.create.gameDescription
  if (kind === 'cheatsheet') return copy.studio.create.cheatSheetDescription
  if (kind === 'flashcard') return copy.studio.create.flashcardDescription
  return copy.studio.create.visualDescription
}

function deviceIcon(device: StudioDeviceInfo) {
  if (device.formFactor === 'mobile') return <SmartphoneIcon className="size-4" aria-hidden="true" />
  if (device.formFactor === 'tablet') return <TabletIcon className="size-4" aria-hidden="true" />
  return <MonitorIcon className="size-4" aria-hidden="true" />
}

function deviceLabel(device: StudioDeviceInfo): string {
  if (device.formFactor === 'mobile') return copy.studio.device.mobile
  if (device.formFactor === 'tablet') return copy.studio.device.tablet
  return copy.studio.device.desktop
}

function StudioPersonaSelect({
  value,
  onChange,
  disabled,
}: {
  value: string
  onChange: (id: string) => void
  disabled?: boolean
}) {
  const { all, get } = usePersonas()
  const selected = get(value)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            className="min-h-11 w-full justify-between gap-2 px-3 text-left text-base font-normal"
            aria-label={copy.studio.create.characterAria}
          />
        }
      >
        <span className="flex min-w-0 items-center gap-2">
          <PersonaAvatar persona={selected} size="sm" className="size-7 shrink-0" />
          <span className="min-w-0 truncate">{selected.name}</span>
        </span>
        <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="max-h-72 w-[min(20rem,calc(100vw-2rem))] overflow-y-auto"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>{copy.studio.create.characterAria}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={selected.id} onValueChange={onChange}>
            {all.map((persona) => (
              <DropdownMenuRadioItem
                key={persona.id}
                value={persona.id}
                closeOnClick
                className="min-h-11 items-center gap-2"
              >
                <PersonaAvatar persona={persona} size="sm" className="size-7 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{persona.name}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function StudioCreateDialog({
  open,
  kind,
  onOpenChange,
  folderId = null,
  context = null,
  initialPrompt,
  initialMode,
  initialModel,
}: StudioCreateDialogProps) {
  const formId = useId()
  const promptId = useId()
  const { get: getPersona } = usePersonas()
  const defaultPersonaId = useSettings((state) => state.defaultPersonaId)
  const defaultTier = useSettings((state) => state.defaultTier)
  const openGame = useStudioViewer((state) => state.openGame)
  const openCheatSheet = useStudioViewer((state) => state.openCheatSheet)
  const openVisual = useStudioViewer((state) => state.openVisual)
  const openFlashcard = useStudioViewer((state) => state.openFlashcard)

  const [prompt, setPrompt] = useState('')
  const [model, setModel] = useState<StudioModelChoice>('auto')
  const [mode, setMode] = useState<VisualMode>('nini')
  const [personaId, setPersonaId] = useState(defaultPersonaId)
  const [device, setDevice] = useState<StudioDeviceInfo>(() => detectStudioDevice())
  const [error, setError] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)
  const [stage, setStage] = useState<StreamStage>({ kind: 'thinking' })
  const abortRef = useRef<AbortController | null>(null)

  const create = copy.studio.create

  useEffect(() => {
    if (!open) return
    abortRef.current?.abort()
    abortRef.current = null
    setPrompt((initialPrompt ?? '').slice(0, LIMITS.studioPromptChars))
    setModel(initialModel ?? 'auto')
    setMode(initialMode ?? 'nini')
    setPersonaId(context?.personaId ?? defaultPersonaId)
    setDevice(detectStudioDevice())
    setError(null)
    setGenerating(false)
    setStage({ kind: 'thinking' })
  }, [open, kind, initialPrompt, initialMode, initialModel, context?.personaId, defaultPersonaId])

  useEffect(() => {
    if (!open) return
    return () => {
      abortRef.current?.abort()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const syncDevice = () => setDevice(detectStudioDevice())
    window.addEventListener('resize', syncDevice)
    window.addEventListener('orientationchange', syncDevice)
    return () => {
      window.removeEventListener('resize', syncDevice)
      window.removeEventListener('orientationchange', syncDevice)
    }
  }, [open])

  const stageProgress =
    stage.kind === 'building' || stage.kind === 'fixing'
      ? Math.min(95, Math.max(6, Math.round((stage.chars / EXPECTED_CHARS[kind]) * 100)))
      : stage.kind === 'verifying'
        ? 96
        : stage.kind === 'checking'
          ? 98
          : 0
  const stageText =
    stage.kind === 'thinking'
      ? create.stageThinking
      : stage.kind === 'building'
        ? create.stageBuilding
        : stage.kind === 'verifying'
          ? create.stageVerifying
          : stage.kind === 'fixing'
            ? create.stageFixing
            : create.stageChecking
  const selectedModel = copy.studio.models.options[model]
  const contextCount = context?.messages?.length ?? 0
  const contextMessage =
    context !== null && context !== undefined
      ? contextCount > 0
        ? create.contextChat.replace('{count}', String(contextCount))
        : create.contextChatEmpty
      : create.contextStudio

  const modelOptions = useMemo(
    () =>
      MODEL_ORDER.map((value) => ({
        value,
        label: copy.studio.models.options[value].label,
      })),
    [],
  )
  const modeOptions = useMemo(
    () =>
      MODE_ORDER.map((value) => ({
        value,
        label: copy.studio.create.modes[value].label,
        description: copy.studio.create.modes[value].description,
      })),
    [],
  )

  const closeWithoutSaving = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setGenerating(false)
    onOpenChange(false)
  }, [onOpenChange])

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (next) return
      closeWithoutSaving()
    },
    [closeWithoutSaving],
  )

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (generating) return
    const trimmed = prompt.trim().slice(0, LIMITS.studioPromptChars)
    if (!trimmed) {
      setError(create.promptRequired)
      return
    }
    setError(null)
    setGenerating(true)
    setStage({ kind: 'thinking' })
    const controller = new AbortController()
    abortRef.current = controller

    const onEvent = (streamEvent: StudioStreamEvent) => {
      if (controller.signal.aborted) return
      if (streamEvent.type === 'progress') {
        setStage((current) =>
          current.kind === 'fixing'
            ? { kind: 'fixing', chars: streamEvent.chars }
            : { kind: 'building', chars: streamEvent.chars },
        )
        return
      }
      if (streamEvent.type === 'stage') {
        setStage(
          streamEvent.stage === 'verifying'
            ? { kind: 'verifying' }
            : { kind: 'fixing', chars: 0 },
        )
        return
      }
      if (streamEvent.type === 'done') {
        setStage({ kind: 'checking' })
      }
    }

    const run = async () => {
      try {
        const settings = useSettings.getState()
        const tier: TierId = context?.tier ?? settings.defaultTier ?? defaultTier
        const persona = getPersona(
          kind === 'game'
            ? personaId
            : (context?.personaId ?? settings.defaultPersonaId ?? defaultPersonaId),
        )
        const base = await buildStudioBaseRequest({
          prompt: trimmed,
          model,
          tier,
          persona,
          threadId: context?.threadId ?? null,
          messages: context?.messages,
          notebookId: context?.notebookId ?? null,
          device,
        })
        if (controller.signal.aborted) return
        const traits = await recentStudioTraits(kind)
        if (controller.signal.aborted) return
        let deck: FlashcardDeckData | null = null
        let artifact: StudioArtifact | null = null
        if (kind === 'flashcard') {
          deck = await streamFlashcards(
            '/api/studio/flashcards',
            base,
            (streamEvent) => {
              if (controller.signal.aborted) return
              if (streamEvent.type === 'progress') {
                setStage({ kind: 'building', chars: streamEvent.chars })
                return
              }
              if (streamEvent.type === 'done') {
                setStage({ kind: 'checking' })
              }
            },
            controller.signal,
          )
        } else {
          artifact = await streamStudio(
            '/api/studio/generate',
            {
              ...base,
              kind,
              ...(kind === 'visual' ? { mode } : {}),
              ...traits,
            },
            onEvent,
            controller.signal,
          )
        }
        if (controller.signal.aborted) return
        const now = Date.now()
        const id = nanoid()
        const targetFolder = folderId ?? null
        const sourceThreadId =
          context?.threadId && SAFE_THREAD_ID.test(context.threadId)
            ? context.threadId
            : null

        abortRef.current = null
        setGenerating(false)
        onOpenChange(false)

        if (kind === 'flashcard') {
          if (!deck) throw new Error('missing flashcard deck')
          const record: FlashcardDeckRecord = {
            id,
            folderId: targetFolder,
            title: deck.title,
            topic: deck.topic,
            description: deck.description,
            cards: deck.cards,
            prompt: trimmed,
            personaId: persona.id,
            model,
            device: device.formFactor,
            sourceThreadId,
            createdAt: now,
            updatedAt: now,
          }
          const saved = await saveFlashcardDeck(record)
          if (saved) toast.success(create.savedFlashcard)
          openFlashcard(record)
          return
        }

        if (!artifact) throw new Error('missing studio artifact')
        const meta = metaFromArtifact(artifact)

        if (kind === 'game') {
          const record: GameRecord = {
            id,
            folderId: targetFolder,
            title: artifact.title,
            topic: artifact.topic,
            description: artifact.description,
            howToPlay: artifact.howToPlay ?? [],
            explanation: '',
            html: artifact.html,
            meta,
            prompt: trimmed,
            personaId: persona.id,
            personaName: persona.name,
            personaEmoji: persona.emoji,
            model,
            device: device.formFactor,
            sourceThreadId,
            revisions: 0,
            createdAt: now,
            updatedAt: now,
          }
          openGame(record)
          return
        }

        if (kind === 'cheatsheet') {
          const record: CheatSheetRecord = {
            id,
            folderId: targetFolder,
            title: artifact.title,
            topic: artifact.topic,
            html: artifact.html,
            meta,
            prompt: trimmed,
            personaId: persona.id,
            model,
            device: device.formFactor,
            sourceThreadId,
            createdAt: now,
            updatedAt: now,
          }
          openCheatSheet(record)
          return
        }

        const record: VisualRecord = {
          id,
          folderId: targetFolder,
          title: artifact.title,
          topic: artifact.topic,
          mode,
          html: artifact.html,
          meta,
          prompt: trimmed,
          personaId: persona.id,
          model,
          device: device.formFactor,
          sourceThreadId,
          createdAt: now,
          updatedAt: now,
        }
        openVisual(record)
      } catch (caught) {
        if (controller.signal.aborted || isAborted(caught)) return
        setGenerating(false)
        setError(errorMessage(caught))
        toast.error(create.failed)
      } finally {
        if (abortRef.current === controller) abortRef.current = null
      }
    }
    void run()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[calc(100dvh-1.25rem)] w-full max-w-[calc(100%-1.25rem)] flex-col gap-0 overflow-hidden rounded-xl p-0 sm:max-w-lg"
      >
        <DialogHeader className="flex shrink-0 flex-row items-start gap-3 border-b-2 border-foreground/80 bg-paper px-4 py-3.5 text-left sm:px-5">
          <span
            aria-hidden="true"
            className={cn(
              'mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 text-hl-ink shadow-ink',
              kindIconTile(kind),
            )}
          >
            {kindIcon(kind)}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <DialogTitle className="font-display text-lg leading-tight text-foreground">
              {generating ? create.generatingTitle : kindTitle(kind)}
            </DialogTitle>
            <DialogDescription className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {generating ? create.generatingHint : kindDescription(kind)}
            </DialogDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="size-11 shrink-0"
            aria-label={copy.common.close}
            onClick={closeWithoutSaving}
          >
            <XIcon aria-hidden="true" />
          </Button>
        </DialogHeader>

        {generating ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <div
              role="status"
              aria-live="polite"
              className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-y-auto px-5 py-10 text-center"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-14 items-center justify-center rounded-2xl border-2 border-foreground/80 shadow-ink',
                  kindIconTile(kind),
                )}
              >
                <LoaderCircleIcon className="size-6 animate-spin motion-reduce:animate-none" />
              </span>
              <p className="shimmer min-w-0 font-display text-lg leading-tight text-foreground wrap-break-word">
                {stageText}
              </p>
              {stage.kind === 'building' ||
              stage.kind === 'verifying' ||
              stage.kind === 'fixing' ||
              stage.kind === 'checking' ? (
                <div className="flex w-full max-w-xs min-w-0 flex-col gap-1.5">
                  <div
                    role="progressbar"
                    aria-label={create.progressAria}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={stageProgress}
                    className="h-2.5 w-full overflow-hidden rounded-full border-2 border-foreground/80 bg-background"
                  >
                    <div
                      className="h-full rounded-full bg-hl-1 transition-[width] duration-500 ease-out motion-reduce:transition-none"
                      style={{ width: `${stageProgress}%` }}
                    />
                  </div>
                  {stage.kind === 'building' || stage.kind === 'fixing' ? (
                    <p className="font-hand text-xs text-muted-foreground">
                      {create.charsWritten.replace('{count}', stage.chars.toLocaleString('en-IN'))}
                    </p>
                  ) : null}
                </div>
              ) : null}
              <p className="min-w-0 max-w-xs font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
                {create.generatingHint} {create.savedLocal}
              </p>
            </div>
            <div className="flex shrink-0 border-t border-border bg-popover px-4 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:px-5">
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 flex-1"
                onClick={closeWithoutSaving}
              >
                {create.cancel}
              </Button>
            </div>
          </div>
        ) : (
          <form
            id={formId}
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={handleSubmit}
          >
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
              <div className="flex min-w-0 flex-col gap-4">
                <p className="min-w-0 rounded-lg border border-dashed border-rule/70 bg-muted/30 px-3 py-2 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                  {contextMessage}
                </p>

                <Field data-invalid={Boolean(error && !prompt.trim())}>
                  <div className="flex min-w-0 items-center justify-between gap-2">
                    <FieldLabel htmlFor={promptId} className="min-w-0">
                      {create.promptLabel}
                    </FieldLabel>
                    <span
                      className="shrink-0 text-xs tabular-nums text-muted-foreground"
                      aria-hidden="true"
                    >
                      {create.promptCounter
                        .replace('{count}', String(prompt.length))
                        .replace('{max}', String(LIMITS.studioPromptChars))}
                    </span>
                  </div>
                  <Textarea
                    id={promptId}
                    value={prompt}
                    onChange={(event) => {
                      setPrompt(event.target.value.slice(0, LIMITS.studioPromptChars))
                      if (error) setError(null)
                    }}
                    maxLength={LIMITS.studioPromptChars}
                    rows={3}
                    placeholder={create.promptPlaceholder[kind]}
                    aria-label={create.promptAria}
                    aria-invalid={Boolean(error && !prompt.trim())}
                    className="min-h-24 text-base"
                  />
                  <FieldDescription>
                    {create.promptHint.replace('{max}', String(LIMITS.studioPromptChars))}
                  </FieldDescription>
                </Field>

                {kind === 'game' ? (
                  <Field>
                    <FieldLabel>{create.characterLabel}</FieldLabel>
                    <StudioPersonaSelect value={personaId} onChange={setPersonaId} />
                    <FieldDescription>{create.characterHint}</FieldDescription>
                  </Field>
                ) : null}

                {kind === 'visual' ? (
                  <Field>
                    <FieldLabel>{create.modeLabel}</FieldLabel>
                    <ChoiceGroup
                      value={mode}
                      onChange={setMode}
                      options={modeOptions}
                      ariaLabel={create.modeAria}
                      layout="cards"
                    />
                    <FieldDescription>
                      {mode === 'professional'
                        ? create.visualProfessionalHint
                        : copy.studio.create.modes.nini.description}
                    </FieldDescription>
                  </Field>
                ) : null}

                <Field>
                  <FieldLabel>{copy.studio.models.label}</FieldLabel>
                  <ChoiceGroup
                    value={model}
                    onChange={setModel}
                    options={modelOptions}
                    ariaLabel={copy.studio.models.aria}
                    layout="chips"
                    className="w-full"
                  />
                  <FieldDescription>{selectedModel.description}</FieldDescription>
                </Field>

                <div className="flex min-w-0 flex-wrap items-center gap-2 rounded-lg border border-border bg-card/60 px-3 py-2">
                  <span className="flex shrink-0 items-center gap-1.5 text-sm font-medium text-foreground">
                    {deviceIcon(device)}
                    {deviceLabel(device)}
                  </span>
                  <Badge variant="secondary" className="shrink-0 font-hand">
                    {copy.studio.device.badge[device.formFactor]}
                  </Badge>
                  <span className="min-w-0 flex-1 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                    {kind === 'visual'
                      ? copy.studio.device.visualHint
                      : device.formFactor === 'mobile' || device.formFactor === 'tablet'
                        ? copy.studio.device.mobileHint
                        : copy.studio.device.desktopHint}
                  </span>
                </div>

                {error ? (
                  <p
                    role="alert"
                    className="min-w-0 rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive wrap-break-word"
                  >
                    {error}
                  </p>
                ) : null}

                <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
                  {create.note[kind]} {create.savedLocal}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-col gap-2 border-t border-border bg-popover px-4 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:flex-row sm:justify-end sm:px-5">
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 sm:flex-1"
                onClick={closeWithoutSaving}
              >
                {copy.studio.common.cancel}
              </Button>
              <Button type="submit" className="min-h-11 sm:flex-1">
                {create.submit[kind]}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default StudioCreateDialog
