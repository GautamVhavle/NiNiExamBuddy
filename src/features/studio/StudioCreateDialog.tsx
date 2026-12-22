// Shared creation dialog for the three studio tools (mini game, cheat sheet,
// one-page visualisation) and flashcard decks. Collects the learner's prompt,
// model choice, optional character style and the auto-detected device, builds
// budgeted chat context, calls the studio API, saves the result locally and
// opens the viewer. The dialog is NiNi's workshop: paper prompt page,
// inspiration chips, a stage checklist mapped from real pipeline events, and
// a retry card on failure; phone uses a full-height Drawer, desktop a Dialog.
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  CheckIcon,
  ChevronDownIcon,
  Gamepad2Icon,
  LightbulbIcon,
  MonitorIcon,
  NotebookPenIcon,
  PresentationIcon,
  RefreshCwIcon,
  SmartphoneIcon,
  SquareStackIcon,
  TabletIcon,
  TriangleAlertIcon,
  XIcon,
} from 'lucide-react'
import { motion } from 'motion/react'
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
import { Mascot } from '@/components/brand/Mascot'
import { StudioModelLogo } from '@/components/brand/ModelLogo'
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
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@/components/ui/drawer'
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
import { useIsMobile } from '@/hooks/use-mobile'
import { errorMessage, isAborted, streamFlashcards, streamStudio } from '@/lib/api'
import type {
  CheatSheetRecord,
  FlashcardDeckRecord,
  GameRecord,
  StudioKind,
  VisualRecord,
} from '@/lib/db'
import { duration, haptic, spring, useMotionPrefs } from '@/lib/motion'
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

/** Ready stage stays visible briefly before the viewer opens. */
const READY_BEAT_MS = duration.slow * 1000

const RULED_PROMPT_IMAGE =
  'repeating-linear-gradient(to bottom, transparent 0, transparent calc(1.75rem - 1px), var(--rule) calc(1.75rem - 1px), var(--rule) 1.75rem)'

type StreamStage =
  | { kind: 'thinking' }
  | { kind: 'building'; chars: number }
  | { kind: 'verifying' }
  | { kind: 'fixing'; chars: number }
  | { kind: 'checking' }
  | { kind: 'ready' }

export type StudioWorkshopStageKey = 'idea' | 'building' | 'verifying' | 'fixing' | 'checking' | 'ready'

type WorkshopStageKey = StudioWorkshopStageKey

const WORKSHOP_STAGE_ORDER: Record<WorkshopStageKey, number> = {
  idea: 0,
  building: 1,
  verifying: 2,
  fixing: 3,
  checking: 4,
  ready: 5,
}

function streamStageKey(stage: StreamStage): WorkshopStageKey {
  return stage.kind === 'thinking' ? 'idea' : stage.kind
}

function workshopStages(
  kind: StudioKind,
  current: WorkshopStageKey,
  fixingSeen: boolean,
): readonly WorkshopStageKey[] {
  const showFix = fixingSeen || current === 'fixing'
  if (kind === 'flashcard') return ['idea', 'building', 'checking', 'ready']
  if (kind === 'game') {
    return showFix
      ? ['idea', 'building', 'fixing', 'checking', 'ready']
      : ['idea', 'building', 'checking', 'ready']
  }
  return showFix
    ? ['idea', 'building', 'verifying', 'fixing', 'checking', 'ready']
    : ['idea', 'building', 'verifying', 'checking', 'ready']
}

function workshopMaxStages(kind: StudioKind): 4 | 5 | 6 {
  if (kind === 'flashcard') return 4
  if (kind === 'game') return 5
  return 6
}

function workshopStageStatus(stage: WorkshopStageKey): string {
  const create = copy.studio.create
  if (stage === 'idea') return create.stageThinking
  if (stage === 'building') return create.stageBuilding
  if (stage === 'verifying') return create.stageVerifying
  if (stage === 'fixing') return create.stageFixing
  if (stage === 'checking') return create.stageChecking
  return create.stageDone
}

function waitForReadyBeat(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve()
      return
    }
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      signal.removeEventListener('abort', finish)
      resolve()
    }
    const timer = window.setTimeout(finish, READY_BEAT_MS)
    signal.addEventListener('abort', finish, { once: true })
  })
}

export type StudioWorkshopProgressProps = {
  kind: StudioKind
  stage: WorkshopStageKey
  chars?: number
  fixingSeen?: boolean
  className?: string
}

/**
 * Workshop progress theatre: live NiNi in creating mood plus the compact
 * stage checklist mapped from real pipeline events. Char counts are a quiet
 * visual detail; a single polite live region announces only stage changes.
 */
export function StudioWorkshopProgress({
  kind,
  stage,
  chars = 0,
  fixingSeen = false,
  className,
}: StudioWorkshopProgressProps) {
  const { reduced } = useMotionPrefs()
  const create = copy.studio.create
  const stages = workshopStages(kind, stage, fixingSeen)
  const maxStages = workshopMaxStages(kind)
  const minHeightClass =
    maxStages === 4 ? 'min-h-32' : maxStages === 5 ? 'min-h-40' : 'min-h-48'
  const charDetail =
    (stage === 'building' || stage === 'fixing') && chars > 0
      ? create.charsWritten.replace('{count}', chars.toLocaleString('en-IN'))
      : ''

  return (
    <div
      data-slot="studio-workshop-progress"
      data-stage={stage}
      data-kind={kind}
      className={cn('flex w-full max-w-xs min-w-0 flex-col items-center gap-4', className)}
    >
      <Mascot
        mood={stage === 'ready' ? 'celebrating' : 'creating'}
        size="lg"
        decorative
        className="size-14 border-2 border-foreground/80 shadow-ink after:border-foreground/80"
      />
      <div
        data-slot="studio-stage-checklist"
        className="w-full min-w-0 rounded-xl border-2 border-foreground/80 bg-paper p-3 text-left text-foreground shadow-ink"
      >
        <ol
          aria-label={create.stagesAria}
          className={cn('flex min-w-0 flex-col justify-start', minHeightClass)}
        >
          {stages.map((stageKey) => {
            const done = WORKSHOP_STAGE_ORDER[stageKey] < WORKSHOP_STAGE_ORDER[stage]
            const current = stageKey === stage
            const showCheck = done || (current && stageKey === 'ready')
            return (
              <li
                key={stageKey}
                aria-current={current ? 'step' : undefined}
                data-stage={stageKey}
                data-stage-state={done ? 'done' : current ? 'current' : 'pending'}
                className={cn(
                  'flex min-h-8 min-w-0 items-center gap-2.5 rounded-md px-1.5',
                  current && 'bg-hl-1/25',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-6 shrink-0 items-center justify-center rounded-full border-2',
                    showCheck
                      ? 'border-foreground/80 bg-hl-3 text-hl-ink'
                      : current
                        ? 'border-foreground/80 bg-paper text-primary'
                        : 'border-foreground/30 bg-paper/60',
                  )}
                >
                  {showCheck ? (
                    <motion.span
                      initial={reduced ? false : { opacity: 0, scale: 0.75 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={
                        reduced ? { duration: duration.instant } : spring.snappy
                      }
                      className="flex items-center justify-center"
                    >
                      <CheckIcon className="size-3.5" strokeWidth={3} />
                    </motion.span>
                  ) : current ? (
                    <span
                      className={cn(
                        'size-2 rounded-full bg-primary',
                        !reduced && 'animate-pulse motion-reduce:animate-none',
                      )}
                    />
                  ) : (
                    <span className="size-1.5 rounded-full bg-foreground/20" />
                  )}
                </span>
                <span
                  className={cn(
                    'min-w-0 flex-1 font-hand text-sm leading-tight wrap-break-word',
                    current || showCheck
                      ? 'font-bold text-foreground'
                      : done
                        ? 'font-bold text-foreground/85'
                        : 'text-muted-foreground',
                  )}
                >
                  {create.stages[stageKey]}
                </span>
              </li>
            )
          })}
        </ol>
        <p
          data-slot="studio-stage-detail"
          className="mt-2 min-h-5 min-w-0 text-center font-hand text-xs leading-snug text-muted-foreground wrap-break-word"
        >
          {stage === 'ready' ? create.stageDone : charDetail}
        </p>
      </div>
      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {workshopStageStatus(stage)}
      </p>
    </div>
  )
}

export type StudioWorkshopFailureCardProps = {
  message: string
  action?: ReactNode
  className?: string
}

/** Paper failure note with a mapped message and a retry action (forms keep their handlers). */
export function StudioWorkshopFailureCard({
  message,
  action,
  className,
}: StudioWorkshopFailureCardProps) {
  const create = copy.studio.create
  const detail = message.trim()
  return (
    <div
      role="alert"
      data-slot="studio-failed-card"
      className={cn(
        'relative min-w-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper px-3 py-3 pl-6 text-foreground shadow-ink',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-3 w-0.5 bg-margin"
      />
      <div className="flex min-w-0 items-start gap-2.5">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-2 text-hl-ink shadow-ink"
        >
          <TriangleAlertIcon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="min-w-0 font-hand text-sm leading-snug font-bold text-foreground wrap-break-word">
            {create.failed}
          </p>
          {detail && detail !== create.failed ? (
            <p className="min-w-0 text-sm leading-snug text-muted-foreground wrap-break-word">
              {detail}
            </p>
          ) : null}
          {action ? (
            <div className="mt-1.5 flex min-w-0 flex-wrap gap-2">{action}</div>
          ) : null}
        </div>
      </div>
    </div>
  )
}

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
  const isMobile = useIsMobile()
  const { get: getPersona } = usePersonas()
  const defaultPersonaId = useSettings((state) => state.defaultPersonaId)
  const defaultTier = useSettings((state) => state.defaultTier)
  const paperStyle = useSettings((state) => state.paperStyle)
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
  const [fixingSeen, setFixingSeen] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const failureRef = useRef<HTMLDivElement>(null)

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
    setFixingSeen(false)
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

  useEffect(() => {
    if (!error || !prompt.trim()) return
    failureRef.current?.scrollIntoView({ block: 'nearest' })
  }, [error, prompt])

  const currentWorkshopStage = streamStageKey(stage)
  const currentChars = stage.kind === 'building' || stage.kind === 'fixing' ? stage.chars : 0
  const promptInvalid = Boolean(error && !prompt.trim())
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
        leading: <StudioModelLogo model={value} size={24} />,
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
    setFixingSeen(false)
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
        if (streamEvent.stage === 'fixing') {
          setFixingSeen(true)
          setStage({ kind: 'fixing', chars: 0 })
        } else {
          setStage({ kind: 'verifying' })
        }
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
        setStage({ kind: 'ready' })
        haptic('success')
        await waitForReadyBeat(controller.signal)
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

  const headerTitle = generating ? create.generatingTitle : kindTitle(kind)
  const headerDescription = generating ? create.generatingHint : kindDescription(kind)
  const headerInner = (
    <>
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
        <p className="min-w-0 font-hand text-xs leading-none font-bold text-margin wrap-break-word">
          {create.workshopEyebrow}
        </p>
        {isMobile ? (
          <DrawerTitle className="min-w-0 font-display text-lg leading-tight text-foreground wrap-break-word">
            {headerTitle}
          </DrawerTitle>
        ) : (
          <DialogTitle className="min-w-0 font-display text-lg leading-tight text-foreground wrap-break-word">
            {headerTitle}
          </DialogTitle>
        )}
        {isMobile ? (
          <DrawerDescription className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
            {headerDescription}
          </DrawerDescription>
        ) : (
          <DialogDescription className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
            {headerDescription}
          </DialogDescription>
        )}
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
    </>
  )

  const footerBottom = isMobile
    ? 'pb-3'
    : 'pb-[max(env(safe-area-inset-bottom),0.75rem)]'

  const content = (
    <>
      {isMobile ? (
        <div className="flex shrink-0 flex-row items-start gap-3 border-b-2 border-foreground/80 bg-paper px-4 py-3.5 text-left">
          {headerInner}
        </div>
      ) : (
        <DialogHeader className="flex shrink-0 flex-row items-start gap-3 border-b-2 border-foreground/80 bg-paper px-4 py-3.5 text-left sm:px-5">
          {headerInner}
        </DialogHeader>
      )}

      {generating ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-y-auto overscroll-contain px-4 py-6 text-center sm:px-5">
            <StudioWorkshopProgress
              kind={kind}
              stage={currentWorkshopStage}
              chars={currentChars}
              fixingSeen={fixingSeen}
            />
            <p className="min-w-0 max-w-xs font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
              {create.savedLocal}
            </p>
          </div>
          <div
            className={cn(
              'flex shrink-0 border-t-2 border-foreground/80 bg-paper px-4 py-3 sm:px-5',
              footerBottom,
            )}
          >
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
        <form id={formId} className="flex min-h-0 flex-1 flex-col bg-paper" onSubmit={handleSubmit}>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
            <div className="flex min-w-0 flex-col gap-4">
              <p className="min-w-0 rounded-lg border border-dashed border-rule/70 bg-muted/30 px-3 py-2 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                {contextMessage}
              </p>

              <Field data-invalid={promptInvalid}>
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

                <div
                  data-slot="studio-inspiration"
                  className="flex min-w-0 flex-col gap-1.5"
                >
                  <p className="flex min-w-0 items-center gap-1.5 font-hand text-xs font-bold text-muted-foreground">
                    <LightbulbIcon
                      aria-hidden="true"
                      className="size-3.5 shrink-0 text-margin"
                    />
                    <span className="min-w-0 wrap-break-word">
                      {copy.studio.inspiration.label}
                    </span>
                  </p>
                  <div className="flex min-w-0 flex-wrap items-start gap-2">
                    {copy.studio.inspiration[kind].map((idea) => (
                      <Button
                        key={idea}
                        type="button"
                        variant="tab"
                        aria-controls={promptId}
                        className="h-auto min-h-11 w-full min-w-0 max-w-full shrink justify-start gap-1.5 px-3 py-1.5 text-left font-hand text-xs leading-snug whitespace-normal sm:w-auto sm:max-w-64 sm:text-sm"
                        onClick={() => {
                          setPrompt(idea.slice(0, LIMITS.studioPromptChars))
                          if (error) setError(null)
                        }}
                      >
                        <span className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">
                          {idea}
                        </span>
                      </Button>
                    ))}
                  </div>
                </div>

                <div
                  data-slot="studio-prompt-paper"
                  className={cn(
                    'relative overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper shadow-ink transition-[border-color,box-shadow] duration-150 ease-out focus-within:border-ring focus-within:ring-3 focus-within:ring-ring motion-reduce:transition-none',
                    promptInvalid && 'border-destructive',
                  )}
                  style={
                    paperStyle === 'ruled'
                      ? {
                          backgroundImage: RULED_PROMPT_IMAGE,
                          backgroundPositionY: '0.75rem',
                        }
                      : undefined
                  }
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-7 w-0.5 bg-margin"
                  />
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
                    aria-invalid={promptInvalid}
                    className="relative min-h-24 resize-none border-0 bg-transparent py-3 pr-3 pl-10 font-sans text-base leading-7 text-foreground shadow-none placeholder:text-muted-foreground focus-visible:border-transparent focus-visible:ring-0 aria-invalid:border-transparent aria-invalid:ring-0 dark:bg-transparent"
                  />
                </div>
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
                prompt.trim() ? (
                  <div ref={failureRef} className="min-w-0">
                    <StudioWorkshopFailureCard
                      message={error}
                      action={
                        <Button type="submit" variant="outline" className="min-h-11">
                          <RefreshCwIcon aria-hidden="true" />
                          {copy.studio.common.retry}
                        </Button>
                      }
                    />
                  </div>
                ) : (
                  <p
                    role="alert"
                    className="min-w-0 rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive wrap-break-word"
                  >
                    {error}
                  </p>
                )
              ) : null}

              <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
                {create.note[kind]} {create.savedLocal}
              </p>
            </div>
          </div>

          <div
            className={cn(
              'flex shrink-0 flex-col gap-2 border-t-2 border-foreground/80 bg-paper px-4 py-3 sm:flex-row sm:justify-end sm:px-5',
              footerBottom,
            )}
          >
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
    </>
  )

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange} showSwipeHandle>
        <DrawerContent className="h-dvh max-h-dvh rounded-t-2xl! border-t-2! border-foreground/80 bg-paper text-foreground [--drawer-bleed-background:var(--color-paper)]">
          {content}
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[calc(100dvh-1.25rem)] w-full max-w-[calc(100%-1.25rem)] flex-col gap-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper p-0 text-foreground shadow-ink ring-0 sm:max-w-lg"
      >
        {content}
      </DialogContent>
    </Dialog>
  )
}

export default StudioCreateDialog
