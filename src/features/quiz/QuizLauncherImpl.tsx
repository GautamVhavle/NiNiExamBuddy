// src/features/quiz/QuizLauncherImpl.tsx, quiz setup dialog + new-tab exam launch.
// Every trigger (chat header general quiz, chat tools quiz, Library doc quiz and
// Progress concept quiz) opens the same centered dialog. On submit a blank exam
// tab is opened synchronously (so popup blockers allow it), the request is built
// locally from IndexedDB/chat/upload context and written to a temporary
// localStorage draft, and the exam tab takes over at /quiz?draft=<id>.
import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { Ref } from 'react'
import {
  ChevronDownIcon,
  ClipboardPenLineIcon,
  FileTextIcon,
  FileUpIcon,
  FolderOpenIcon,
  LoaderCircleIcon,
  MinusIcon,
  PlayIcon,
  PlusIcon,
  XIcon,
} from 'lucide-react'
import { nanoid } from 'nanoid'
import { toast } from 'sonner'
import { cn } from 'cn'
import { LIMITS, CONTEXT_MAX_CHUNKS } from '@shared/limits'
import type {
  ContextChunk,
  NiniUIMessage,
  QuizDifficulty,
  QuizQuestionStyle,
  TierId,
} from '@shared/types'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { copy } from '@/copy'
import { ChoiceGroup } from '@/features/settings/ChoiceGroup'
import type { ChoiceOption } from '@/features/settings/ChoiceGroup'
import { DocExtractError, docMaxMb, documentKindOf, extractDocument } from '@/features/study/extract'
import { chunkDocument } from '@/features/study/chunk'
import { usePersonas } from '@/features/personas/usePersonas'
import { errorMessage } from '@/lib/api'
import type { Notebook, StudyDoc } from '@/lib/db'
import { listDocs } from '@/lib/repos/docs'
import { listNotebooks } from '@/lib/repos/notebooks'
import { getThread } from '@/lib/repos/threads'
import { FolderBrowser } from '@/features/study/FolderBrowser'
import { useSettings } from '@/stores/settings'
import type { QuizDraftSource, QuizSetupConfig, QuizUploadContext } from './draft'
import {
  buildQuizLaunchDraft,
  removeQuizDraft,
  writeQuizDraft,
  writeQuizDraftError,
} from './draft'
import {
  clampQuizCount,
  collectFocusConcepts,
  loadThreadMessages,
} from './quiz-context'
import { QUIZ_TAB_ID, quizToastId, useQuizStatus } from './quiz-status'

export type QuizLauncherHandle = {
  /** Opens the centered setup dialog (header trigger, chat tools, Library, Progress). */
  openConfig: () => void
  /** Closes the setup dialog. */
  close: () => void
}

export type QuizCompletedEvent = {
  threadId: string
  markerText: string
  quiz: unknown
  score: number
  total: number
  percent: number
}

export type QuizLauncherProps = {
  /** Thread for transcript, focus concepts and saved records. */
  threadId: string
  tier?: TierId
  personaId?: string
  /** Live chat messages when the launcher is mounted from ChatView. */
  messages?: readonly NiniUIMessage[]
  /** Library: doc whose chunks become quiz context. */
  doc?: StudyDoc | null
  /** Prebuilt context (alternative to doc). */
  context?: readonly ContextChunk[]
  initialTopic?: string
  /** Ensure a real thread exists before writing the draft (preview ids). */
  ensureThread?: () => Promise<string | null> | string | null
  /** Kept for callers; re-explain now happens from the exam tab. */
  onReExplain?: (text: string) => void
  /** Kept for callers; completion is persisted and broadcast by the exam tab. */
  onQuizCompleted?: (event: QuizCompletedEvent) => void | Promise<void>
  onOpenChange?: (open: boolean) => void
  showTrigger?: boolean
  className?: string
  /** `general` = topic/prompt/file at top; `chat` = tools menu, context from this chat. */
  variant?: 'general' | 'chat'
  ref?: Ref<QuizLauncherHandle>
}

const DIFFICULTY_ORDER: readonly QuizDifficulty[] = [
  'aasan',
  'theek-thaak',
  'dimaag-hila-de',
]

const STYLE_ORDER: readonly QuizQuestionStyle[] = ['balanced', 'concept', 'numerical']

const DIFFICULTY_OPTIONS: readonly ChoiceOption<QuizDifficulty>[] = DIFFICULTY_ORDER.map(
  (value) => ({
    value,
    label: copy.quiz.difficulties[value],
    description: copy.quiz.difficultyHints[value],
  }),
)

/** Kalam red-ink labels for the exam form sections. */
const FORM_LABEL_CLASS = 'font-hand text-[0.68rem] font-bold tracking-wide text-margin uppercase'

/** ChoiceGroup cards restyled as 2 px ink paper cards. */
const DIFFICULTY_GROUP_CLASS =
  'w-full items-stretch [&_[data-slot=toggle-group-item]]:border-2 [&_[data-slot=toggle-group-item]]:border-foreground/80 [&_[data-slot=toggle-group-item][data-pressed]]:border-primary'

const DOC_ACCEPT =
  '.pdf,.docx,.txt,.md,application/pdf,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export type QuizConfigFormProps = {
  difficulty: QuizDifficulty
  onDifficultyChange: (value: QuizDifficulty) => void
  count: number
  onCountChange: (value: number) => void
  topic: string
  onTopicChange: (value: string) => void
  focusConcepts?: readonly string[]
  contextLabel?: string
  onSubmit: () => void
  onCancel?: () => void
  submitLabel?: string
  className?: string
}

/** Compact exam-form preview (kept for the kitchen sink sample). */
export function QuizConfigForm({
  difficulty,
  onDifficultyChange,
  count,
  onCountChange,
  topic,
  onTopicChange,
  focusConcepts,
  contextLabel,
  onSubmit,
  onCancel,
  submitLabel,
  className,
}: QuizConfigFormProps) {
  const countLabelId = useId()
  const topicId = useId()

  return (
    <form
      data-slot="quiz-config"
      className={cn('flex min-w-0 flex-col gap-4', className)}
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <div className="flex min-w-0 flex-col gap-1.5">
        <Label htmlFor={topicId} className={FORM_LABEL_CLASS}>
          {copy.quiz.subjectLabel}
        </Label>
        <Input
          id={topicId}
          value={topic}
          onChange={(event) => onTopicChange(event.target.value.slice(0, LIMITS.quizTopicChars))}
          placeholder={copy.quiz.topicPlaceholder}
          maxLength={LIMITS.quizTopicChars}
          autoComplete="off"
          title={topic || undefined}
          className="h-11 min-h-11 border-2 border-foreground/80 bg-paper text-base"
        />
        <p className="min-w-0 text-xs leading-snug text-muted-foreground">
          {copy.quiz.topicHint}
        </p>
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <p className={FORM_LABEL_CLASS}>{copy.quiz.difficultyLabel}</p>
        <ChoiceGroup
          value={difficulty}
          onChange={onDifficultyChange}
          options={DIFFICULTY_OPTIONS}
          ariaLabel={copy.quiz.difficultyLabel}
          layout="cards"
          columns={3}
          className={DIFFICULTY_GROUP_CLASS}
        />
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <p id={countLabelId} className={FORM_LABEL_CLASS}>
          {copy.quiz.countLabel}
        </p>
        <div
          role="group"
          aria-labelledby={countLabelId}
          className="flex min-w-0 items-center gap-2"
        >
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            className="size-11 shrink-0"
            aria-label={copy.quiz.countDecrease}
            disabled={count <= LIMITS.quizCount.min}
            onClick={() => onCountChange(clampQuizCount(count - 1))}
          >
            <MinusIcon aria-hidden="true" />
          </Button>
          <output
            aria-live="polite"
            className="min-w-0 flex-1 rounded-lg border-2 border-foreground/80 bg-paper px-3 py-2 text-center font-mono text-sm text-foreground tabular-nums"
          >
            {copy.quiz.countValue.replace('{count}', String(count))}
          </output>
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            className="size-11 shrink-0"
            aria-label={copy.quiz.countIncrease}
            disabled={count >= LIMITS.quizCount.max}
            onClick={() => onCountChange(clampQuizCount(count + 1))}
          >
            <PlusIcon aria-hidden="true" />
          </Button>
        </div>
      </div>

      {focusConcepts && focusConcepts.length > 0 ? (
        <p className="min-w-0 rounded-lg border-2 border-dashed border-rule/70 bg-background/40 px-2.5 py-2 font-hand text-xs text-muted-foreground wrap-break-word">
          {copy.quiz.focusHint.replace('{concepts}', focusConcepts.slice(0, 5).join(', '))}
        </p>
      ) : null}

      {contextLabel ? (
        <p className="min-w-0 rounded-lg border-2 border-dashed border-rule/70 bg-background/40 px-2.5 py-2 font-hand text-xs text-muted-foreground wrap-break-word">
          {copy.quiz.docContextHint.replace('{name}', contextLabel)}
        </p>
      ) : null}

      <div className="flex min-w-0 flex-col gap-2 border-t-2 border-dashed border-rule/70 pt-4 sm:flex-row sm:items-center">
        {onCancel ? (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 sm:flex-1"
            onClick={onCancel}
          >
            {copy.quiz.cancel}
          </Button>
        ) : null}
        <Button type="submit" className="min-h-11 flex-1 gap-1.5">
          <PlayIcon aria-hidden="true" />
          {submitLabel ?? copy.quiz.start}
        </Button>
      </div>
    </form>
  )
}

function fileUploadErrorMessage(error: unknown): string {
  if (error instanceof DocExtractError) {
    if (error.code === 'too-large') return copy.quiz.uploadTooBig.replace('{mb}', docMaxMb())
    if (error.code === 'unsupported') return copy.quiz.uploadUnsupported
    if (error.code === 'empty') return copy.quiz.uploadEmpty
    if (error.code === 'unreadable') return copy.quiz.uploadUnreadable
    if (error.code === 'timeout') return copy.quiz.uploadTimeout
  }
  return copy.quiz.uploadError
}

type UploadEntry = {
  id: string
  name: string
  status: 'parsing' | 'ready' | 'error'
  error?: string
  context?: QuizUploadContext
  pages?: number
  chars?: number
}

export function QuizLauncher({
  threadId,
  tier: tierProp,
  personaId,
  messages: messagesProp,
  doc = null,
  context: contextProp,
  initialTopic,
  ensureThread,
  onOpenChange,
  showTrigger = true,
  className,
  variant = 'general',
  ref,
}: QuizLauncherProps) {
  const { get: getPersona } = usePersonas()
  const formId = useId()
  const topicId = useId()
  const promptId = useId()
  const countLabelId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const topicInputRef = useRef<HTMLInputElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const uploadAbortRef = useRef<AbortController | null>(null)

  const [flowOpen, setFlowOpen] = useState(false)
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('theek-thaak')
  const [count, setCount] = useState<number>(LIMITS.quizCount.default)
  const [topic, setTopic] = useState(initialTopic ?? '')
  const [prompt, setPrompt] = useState('')
  const [style, setStyle] = useState<QuizQuestionStyle>('balanced')
  const [chitsEnabled, setChitsEnabled] = useState(true)
  const [focusWeak, setFocusWeak] = useState(variant === 'chat')
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [uploadEntries, setUploadEntries] = useState<UploadEntry[]>([])
  const [selectedStashIds, setSelectedStashIds] = useState<Set<string>>(new Set())
  const [stashPanelOpen, setStashPanelOpen] = useState(false)
  const [stashLoading, setStashLoading] = useState(false)
  const [stashError, setStashError] = useState<string | null>(null)
  const [stashDocs, setStashDocs] = useState<StudyDoc[]>([])
  const [stashNotebooks, setStashNotebooks] = useState<Notebook[]>([])
  const [formError, setFormError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const [chatMessageCount, setChatMessageCount] = useState<number | null>(null)
  const [focusPreview, setFocusPreview] = useState<string[]>([])

  const source: QuizDraftSource =
    doc !== null ? 'doc' : variant === 'chat' ? 'chat' : initialTopic ? 'concept' : 'general'
  const allowUpload = variant === 'general' && doc === null && contextProp === undefined

  const applyFlowOpen = useCallback(
    (next: boolean) => {
      setFlowOpen(next)
      onOpenChange?.(next)
    },
    [onOpenChange],
  )

  const resetTransient = useCallback(() => {
    uploadAbortRef.current?.abort()
    uploadAbortRef.current = null
    setUploadEntries([])
    setSelectedStashIds(new Set())
    setStashPanelOpen(false)
    setStashLoading(false)
    setStashError(null)
    setStashDocs([])
    setStashNotebooks([])
    setFormError(null)
    setStarting(false)
  }, [])

  const closeFlow = useCallback(() => {
    resetTransient()
    applyFlowOpen(false)
  }, [applyFlowOpen, resetTransient])

  const openConfig = useCallback(() => {
    const active = document.activeElement
    returnFocusRef.current =
      active instanceof HTMLElement && active !== document.body ? active : triggerRef.current
    resetTransient()
    applyFlowOpen(true)
  }, [applyFlowOpen, resetTransient])

  const resolveFinalFocus = useCallback(() => {
    const target = returnFocusRef.current
    if (target && target.isConnected) return target
    if (triggerRef.current?.isConnected) return triggerRef.current
    return true
  }, [])

  useImperativeHandle(ref, () => ({ openConfig, close: closeFlow }), [closeFlow, openConfig])

  useEffect(
    () => () => {
      uploadAbortRef.current?.abort()
    },
    [],
  )

  useEffect(() => {
    if (!flowOpen) return
    let active = true
    void (async () => {
      try {
        const storedMessages = await loadThreadMessages(threadId, messagesProp)
        const turns = storedMessages.filter(
          (message) => message.role === 'user' || message.role === 'assistant',
        ).length
        const thread = await getThread(threadId)
        const concepts =
          variant === 'chat' || focusWeak
            ? await collectFocusConcepts(threadId, thread, storedMessages)
            : []
        if (!active) return
        setChatMessageCount(turns)
        setFocusPreview(concepts.slice(0, 5))
      } catch {
        if (active) {
          setChatMessageCount((current) => current ?? 0)
          setFocusPreview([])
        }
      }
    })()
    return () => {
      active = false
    }
  }, [flowOpen, threadId, messagesProp, variant, focusWeak])

  const handleFiles = useCallback(async (files: File[]) => {
    if (files.length === 0) return
    setFormError(null)
    uploadAbortRef.current?.abort()
    const controller = new AbortController()
    uploadAbortRef.current = controller
    const append = (entry: UploadEntry) => {
      setUploadEntries((current) => [...current, entry])
    }
    const patchEntry = (id: string, patch: Partial<UploadEntry>) => {
      setUploadEntries((current) =>
        current.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
      )
    }

    for (const file of files) {
      if (controller.signal.aborted) return
      const entryId = nanoid()
      const name = file.name.trim() || copy.attachments.fileFallback
      const kind = documentKindOf(file)
      if (!kind) {
        append({ id: entryId, name, status: 'error', error: copy.quiz.uploadUnsupported })
        continue
      }
      if (file.size > LIMITS.docMaxBytes) {
        append({
          id: entryId,
          name,
          status: 'error',
          error: copy.quiz.uploadTooBig.replace('{mb}', docMaxMb()),
        })
        continue
      }
      append({ id: entryId, name, status: 'parsing' })
      try {
        const extracted = await extractDocument(file, { signal: controller.signal })
        if (controller.signal.aborted) return
        if (extracted.needsOcr) {
          patchEntry(entryId, { status: 'error', error: copy.quiz.uploadScanned })
          continue
        }
        if (extracted.text.trim().length === 0) {
          patchEntry(entryId, { status: 'error', error: copy.quiz.uploadEmpty })
          continue
        }
        const ephemeral: StudyDoc = {
          id: `quiz-upload-${nanoid()}`,
          notebookId: null,
          threadId: null,
          name,
          kind: extracted.kind,
          bytes: file.size,
          ...(typeof extracted.pages === 'number' ? { pages: extracted.pages } : {}),
          text: extracted.text,
          needsOcr: false,
          createdAt: Date.now(),
        }
        const chunks = chunkDocument(ephemeral, extracted.pageTexts)
        if (chunks.length === 0) {
          patchEntry(entryId, { status: 'error', error: copy.quiz.uploadEmpty })
          continue
        }
        const context: QuizUploadContext = {
          name,
          chunks: chunks.slice(0, CONTEXT_MAX_CHUNKS),
          ...(typeof extracted.pages === 'number' ? { pages: extracted.pages } : {}),
          chars: extracted.text.length,
        }
        patchEntry(entryId, {
          status: 'ready',
          context,
          ...(typeof extracted.pages === 'number' ? { pages: extracted.pages } : {}),
          chars: extracted.text.length,
        })
      } catch (caught) {
        if (controller.signal.aborted) return
        patchEntry(entryId, { status: 'error', error: fileUploadErrorMessage(caught) })
      }
    }
    if (uploadAbortRef.current === controller) uploadAbortRef.current = null
  }, [])

  const removeUploadEntry = useCallback((id: string) => {
    setUploadEntries((current) => current.filter((entry) => entry.id !== id))
    setFormError(null)
  }, [])

  const openStashBrowser = useCallback(() => {
    setStashPanelOpen(true)
    setStashLoading(true)
    setStashError(null)
    void Promise.all([listDocs(), listNotebooks()])
      .then(([docs, notebooks]) => {
        setStashDocs(docs)
        setStashNotebooks(notebooks)
      })
      .catch(() => setStashError(copy.quiz.stashLoadFailed))
      .finally(() => setStashLoading(false))
  }, [])

  const toggleStashDoc = useCallback((doc: StudyDoc) => {
    setSelectedStashIds((current) => {
      const next = new Set(current)
      if (next.has(doc.id)) next.delete(doc.id)
      else next.add(doc.id)
      return next
    })
    setFormError(null)
  }, [])

  const uploadingParsing = uploadEntries.some((entry) => entry.status === 'parsing')
  const readyUploads = uploadEntries.flatMap((entry) =>
    entry.status === 'ready' && entry.context ? [entry.context] : [],
  )
  const selectedStashDocs = stashDocs.filter((doc) => selectedStashIds.has(doc.id))

  const handleSubmit = useCallback(() => {
    if (starting) return
    if (uploadingParsing) return
    const topicValue = topic.trim()
    const promptValue = prompt.trim()
    if (
      source === 'general' &&
      readyUploads.length === 0 &&
      selectedStashDocs.length === 0 &&
      !topicValue &&
      !promptValue
    ) {
      setFormError(copy.quiz.needSource)
      return
    }
    setFormError(null)
    setStarting(true)
    const draftId = nanoid()
    // Open the tab inside the click gesture so popup blockers allow it.
    const tab = window.open(
      `/quiz?draft=${encodeURIComponent(draftId)}&opener=${encodeURIComponent(QUIZ_TAB_ID)}`,
      '_blank',
    )
    if (!tab) {
      setFormError(copy.quiz.popupBlocked)
      setStarting(false)
      return
    }
    // The original tab keeps a live status while the exam tab builds the paper,
    // and can update it (or notify) when the exam tab broadcasts progress.
    useQuizStatus.getState().begin(draftId)
    toast.loading(copy.quiz.examOpenedToast, {
      id: quizToastId(draftId),
      description: copy.quiz.examOpenedHint,
    })

    const config: QuizSetupConfig = {
      difficulty,
      count: clampQuizCount(count),
      topic: topicValue,
      prompt: promptValue,
      style,
      chitsEnabled,
      focusWeak: variant === 'chat' ? focusWeak : source === 'chat' ? focusWeak : false,
    }
    void (async () => {
      try {
        const targetThreadId = ensureThread ? (await ensureThread()) ?? threadId : threadId
        const thread = await getThread(targetThreadId)
        const settings = useSettings.getState()
        const resolvedPersonaId = personaId ?? thread?.personaId ?? settings.defaultPersonaId
        const person = getPersona(resolvedPersonaId)
        const tier = tierProp
        const draft = await buildQuizLaunchDraft({
          id: draftId,
          source,
          config,
          threadId: targetThreadId,
          ...(tier ? { tier } : {}),
          persona: person,
          ...(messagesProp ? { messages: messagesProp } : {}),
          doc,
          ...(contextProp ? { context: contextProp } : {}),
          uploads: readyUploads,
          stashDocs: selectedStashDocs,
        })
        if (!writeQuizDraft(draftId, draft)) {
          removeQuizDraft(draftId)
          tab.close()
          throw new Error(copy.quiz.storageFailed)
        }
        resetTransient()
        setFlowOpen(false)
        onOpenChange?.(false)
      } catch (caught) {
        const message = caught instanceof Error ? caught.message : errorMessage(caught)
        writeQuizDraftError(draftId, message)
        try {
          tab.close()
        } catch {
          // tab may already be closed
        }
        useQuizStatus.getState().update(draftId, { phase: 'error', message })
        toast.error(copy.quiz.statusErrorToast, {
          id: quizToastId(draftId),
          description: message,
        })
        window.setTimeout(() => {
          const pending = useQuizStatus.getState().pending
          if (pending?.draftId === draftId && pending.phase === 'error') {
            useQuizStatus.getState().clear(draftId)
          }
        }, 8_000)
        setFormError(message)
        setStarting(false)
      }
    })()
  }, [
    starting,
    uploadingParsing,
    readyUploads,
    selectedStashDocs,
    source,
    topic,
    prompt,
    difficulty,
    count,
    style,
    chitsEnabled,
    focusWeak,
    variant,
    personaId,
    ensureThread,
    threadId,
    getPersona,
    tierProp,
    messagesProp,
    doc,
    contextProp,
    resetTransient,
    onOpenChange,
  ])

  const handleDialogOpenChange = useCallback(
    (next: boolean) => {
      if (next) {
        openConfig()
        return
      }
      if (starting) return
      closeFlow()
    },
    [closeFlow, openConfig, starting],
  )

  const styleOptions = useMemo(
    () =>
      STYLE_ORDER.map((value) => ({
        value,
        label: copy.quiz.styles[value],
      })),
    [],
  )

  const contextMessage =
    variant === 'chat'
      ? chatMessageCount !== null && chatMessageCount > 0
        ? copy.quiz.chatContextHint.replace('{count}', String(chatMessageCount))
        : copy.quiz.chatContextEmptyHint
      : doc
        ? copy.quiz.docQuizHint.replace('{name}', doc.name)
        : contextProp
          ? copy.quiz.docQuizHint.replace('{name}', 'notes')
          : source === 'concept' && initialTopic
            ? copy.quiz.conceptContextHint.replace('{name}', initialTopic)
            : copy.quiz.generalContextHint

  const triggerContent = (
    <>
      <ClipboardPenLineIcon aria-hidden="true" />
      <span className="hidden sm:inline">{copy.quiz.launcherTitle}</span>
      <span className="sm:hidden">{copy.quiz.headerCta}</span>
    </>
  )

  return (
    <div
      data-slot="quiz-launcher"
      className={cn('inline-flex min-w-0 shrink-0 items-center', className)}
    >
      {showTrigger ? (
        <Button
          ref={triggerRef}
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 min-w-11 shrink-0 gap-1.5 border-2 border-foreground/80 bg-paper px-2.5 text-foreground shadow-ink pointer-fine:min-h-8 pointer-fine:hover:translate-x-[2px] pointer-fine:hover:translate-y-[2px] pointer-fine:hover:shadow-none active:translate-x-0.5 active:translate-y-0.5 active:shadow-none motion-reduce:transform-none motion-reduce:transition-none"
          data-motion-still="true"
          aria-label={copy.quiz.launcherTitle}
          onClick={openConfig}
        >
          {triggerContent}
        </Button>
      ) : null}

      <Dialog open={flowOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent
          showCloseButton={false}
          initialFocus={(openType) => (openType === 'touch' ? null : topicInputRef.current)}
          finalFocus={resolveFinalFocus}
          className="flex max-h-[calc(100dvh-1.25rem)] w-full max-w-[calc(100%-1.25rem)] flex-col gap-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper p-0 text-foreground shadow-ink ring-0 sm:max-w-lg"
        >
          <DialogHeader className="flex shrink-0 flex-col gap-2 border-b-2 border-foreground/80 bg-paper px-4 py-3.5 text-left sm:px-5">
            <div className="flex min-w-0 items-start gap-3">
              <span
                aria-hidden="true"
                className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink"
              >
                <ClipboardPenLineIcon className="size-5" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="font-hand text-[0.65rem] leading-none font-bold tracking-wide text-margin uppercase">
                  {copy.quiz.formEyebrow}
                </p>
                <DialogTitle className="min-w-0 font-display text-lg leading-tight text-foreground wrap-break-word">
                  {copy.quiz.launcherTitle}
                </DialogTitle>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="size-11 shrink-0"
                aria-label={copy.common.close}
                disabled={starting}
                onClick={closeFlow}
              >
                <XIcon aria-hidden="true" />
              </Button>
            </div>
            <DialogDescription className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {copy.quiz.setupDescription}
            </DialogDescription>
          </DialogHeader>

          <form
            id={formId}
            data-slot="quiz-setup-form"
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(event) => {
              event.preventDefault()
              handleSubmit()
            }}
          >
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-paper px-4 py-4 sm:px-5">
              <div className="flex min-w-0 flex-col gap-5">
                <div data-slot="quiz-setup-subject" className="flex min-w-0 flex-col gap-1.5">
                  <Label htmlFor={topicId} className={FORM_LABEL_CLASS}>
                    {copy.quiz.subjectLabel}
                  </Label>
                  <Input
                    ref={topicInputRef}
                    id={topicId}
                    value={topic}
                    onChange={(event) => {
                      setTopic(event.target.value.slice(0, LIMITS.quizTopicChars))
                      setFormError(null)
                    }}
                    placeholder={copy.quiz.topicPlaceholder}
                    maxLength={LIMITS.quizTopicChars}
                    autoComplete="off"
                    title={topic || undefined}
                    className="h-11 min-h-11 border-2 border-foreground/80 bg-paper text-base"
                  />
                  <p className="min-w-0 text-xs leading-snug text-muted-foreground">
                    {copy.quiz.topicHint}
                  </p>
                </div>

                <p
                  data-slot="quiz-setup-context"
                  className="min-w-0 rounded-lg border-2 border-dashed border-rule/70 bg-background/40 px-3 py-2 font-hand text-xs leading-snug text-muted-foreground wrap-break-word"
                >
                  {contextMessage}
                </p>

                <div className="flex min-w-0 flex-col gap-1.5">
                  <p className={FORM_LABEL_CLASS}>{copy.quiz.difficultyLabel}</p>
                  <ChoiceGroup
                    value={difficulty}
                    onChange={setDifficulty}
                    options={DIFFICULTY_OPTIONS}
                    ariaLabel={copy.quiz.difficultyLabel}
                    layout="cards"
                    columns={3}
                    className={DIFFICULTY_GROUP_CLASS}
                  />
                </div>

                <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg border-2 border-dashed border-rule/70 bg-background/40 px-3 py-2">
                  <p id={countLabelId} className={FORM_LABEL_CLASS}>
                    {copy.quiz.countLabel}
                  </p>
                  <div
                    role="group"
                    aria-labelledby={countLabelId}
                    className="flex min-w-0 items-center gap-2"
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-lg"
                      className="size-11 shrink-0"
                      aria-label={copy.quiz.countDecrease}
                      disabled={count <= LIMITS.quizCount.min}
                      onClick={() => setCount((value) => clampQuizCount(value - 1))}
                    >
                      <MinusIcon aria-hidden="true" />
                    </Button>
                    <output
                      aria-live="polite"
                      className="inline-flex h-11 w-14 items-center justify-center rounded-lg border-2 border-foreground/80 bg-paper px-2 font-mono text-sm text-foreground tabular-nums"
                    >
                      {count}
                    </output>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-lg"
                      className="size-11 shrink-0"
                      aria-label={copy.quiz.countIncrease}
                      disabled={count >= LIMITS.quizCount.max}
                      onClick={() => setCount((value) => clampQuizCount(value + 1))}
                    >
                      <PlusIcon aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                <div className="flex min-w-0 flex-col gap-1.5">
                  <div className="flex min-w-0 items-end justify-between gap-2">
                    <Label htmlFor={promptId} className={FORM_LABEL_CLASS}>
                      {copy.quiz.promptLabel}
                    </Label>
                    <span
                      aria-hidden="true"
                      className="shrink-0 font-mono text-[0.7rem] text-muted-foreground tabular-nums"
                    >
                      {copy.quiz.promptCounter
                        .replace('{count}', String(prompt.length))
                        .replace('{max}', String(LIMITS.quizPromptChars))}
                    </span>
                  </div>
                  <Textarea
                    id={promptId}
                    value={prompt}
                    onChange={(event) => {
                      setPrompt(event.target.value.slice(0, LIMITS.quizPromptChars))
                      setFormError(null)
                    }}
                    placeholder={copy.quiz.promptPlaceholder}
                    maxLength={LIMITS.quizPromptChars}
                    rows={2}
                    aria-label={copy.quiz.promptAria}
                    className="min-h-16 border-2 border-foreground/80 bg-paper text-base"
                  />
                  <p className="min-w-0 text-xs leading-snug text-muted-foreground">
                    {copy.quiz.promptHint.replace('{max}', String(LIMITS.quizPromptChars))}
                  </p>
                </div>

                {allowUpload ? (
                  <>
                    <section className="flex min-w-0 flex-col gap-2 border-t-2 border-dashed border-rule/70 pt-4">
                      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <p className={FORM_LABEL_CLASS}>
                            {copy.quiz.uploadTitle}
                          </p>
                          <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                            {copy.quiz.uploadMultipleHint}
                          </p>
                        </div>
                        {uploadEntries.length > 0 ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="min-h-11 shrink-0 px-3"
                            disabled={uploadingParsing}
                            onClick={() => fileInputRef.current?.click()}
                          >
                            <PlusIcon data-icon="inline-start" aria-hidden="true" />
                            {copy.quiz.uploadAddMore}
                          </Button>
                        ) : null}
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept={DOC_ACCEPT}
                        multiple
                        className="sr-only"
                        tabIndex={-1}
                        aria-hidden="true"
                        onChange={(event) => {
                          const files = Array.from(event.target.files ?? [])
                          event.target.value = ''
                          void handleFiles(files)
                        }}
                      />
                      {uploadEntries.length === 0 ? (
                        <div
                          data-slot="quiz-upload"
                          data-state="idle"
                          className="flex min-w-0 flex-wrap items-center gap-2 rounded-lg border-2 border-dashed border-rule/80 bg-background/40 px-3 py-3"
                        >
                          <span
                            aria-hidden="true"
                            className="flex size-9 shrink-0 items-center justify-center rounded-md border border-rule/70 bg-muted/40 text-muted-foreground"
                          >
                            <FileUpIcon className="size-4" />
                          </span>
                          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                              {copy.quiz.uploadHint.replace('{mb}', docMaxMb())}
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="min-h-11 shrink-0 px-3"
                            onClick={() => fileInputRef.current?.click()}
                          >
                            {copy.quiz.uploadCta}
                          </Button>
                        </div>
                      ) : (
                        <ul data-slot="quiz-upload" className="flex min-w-0 flex-col gap-2">
                          {uploadEntries.map((entry) => (
                            <li
                              key={entry.id}
                              data-state={entry.status}
                              className={cn(
                                'flex min-w-0 items-center gap-2 rounded-lg border-2 border-foreground/80 bg-paper px-2.5 py-2',
                                entry.status === 'error' && 'border-destructive/60 bg-destructive/5',
                              )}
                            >
                              <span
                                aria-hidden="true"
                                className={cn(
                                  'flex size-9 shrink-0 items-center justify-center rounded-md border border-rule/70',
                                  entry.status === 'error'
                                    ? 'bg-destructive/10 text-destructive'
                                    : entry.status === 'ready'
                                      ? 'bg-sticky text-foreground'
                                      : 'bg-muted/40 text-muted-foreground',
                                )}
                              >
                                {entry.status === 'parsing' ? (
                                  <LoaderCircleIcon className="size-4 animate-spin motion-reduce:animate-none" />
                                ) : (
                                  <FileTextIcon className="size-4" />
                                )}
                              </span>
                              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                                <span
                                  className="min-w-0 truncate text-sm font-medium text-foreground"
                                  title={entry.name}
                                >
                                  {entry.name}
                                </span>
                                {entry.status === 'parsing' ? (
                                  <span className="font-hand text-xs text-muted-foreground">
                                    {copy.quiz.uploadParsing}
                                  </span>
                                ) : entry.status === 'error' ? (
                                  <span className="min-w-0 text-xs font-medium text-destructive wrap-break-word">
                                    {entry.error ?? copy.quiz.uploadEntryError}
                                  </span>
                                ) : typeof entry.pages === 'number' ? (
                                  <span className="font-hand text-xs text-muted-foreground">
                                    {copy.quiz.uploadParsedMeta
                                      .replace('{pages}', String(entry.pages))
                                      .replace('{chars}', String(entry.chars ?? 0))}
                                  </span>
                                ) : (
                                  <span className="font-hand text-xs text-muted-foreground">
                                    {copy.quiz.uploadParsedChars.replace(
                                      '{chars}',
                                      String(entry.chars ?? 0),
                                    )}
                                  </span>
                                )}
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-lg"
                                className="size-11 shrink-0"
                                aria-label={copy.quiz.uploadRemoveAria.replace('{name}', entry.name)}
                                disabled={starting}
                                onClick={() => removeUploadEntry(entry.id)}
                              >
                                <XIcon aria-hidden="true" />
                              </Button>
                            </li>
                          ))}
                        </ul>
                      )}
                      <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
                        {copy.quiz.uploadPrivacy}
                      </p>
                    </section>

                    <section className="flex min-w-0 flex-col gap-2 rounded-lg border-2 border-dashed border-rule/70 bg-background/40 p-3">
                      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <p className={FORM_LABEL_CLASS}>
                            {copy.quiz.stashSectionTitle}
                          </p>
                          <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                            {copy.quiz.stashPickHint}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="min-h-11 shrink-0 px-3"
                          onClick={() => {
                            if (stashPanelOpen) setStashPanelOpen(false)
                            else openStashBrowser()
                          }}
                        >
                          <FolderOpenIcon data-icon="inline-start" aria-hidden="true" />
                          {stashPanelOpen
                            ? copy.quiz.stashDone
                            : selectedStashDocs.length > 0
                              ? copy.quiz.stashChangeButton
                              : copy.quiz.stashPickButton}
                        </Button>
                      </div>

                      {selectedStashDocs.length > 0 ? (
                        <div className="flex min-w-0 flex-col gap-1">
                          <span className="font-hand text-xs font-bold text-muted-foreground">
                            {copy.quiz.stashSelectedCount.replace(
                              '{n}',
                              String(selectedStashDocs.length),
                            )}
                          </span>
                          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                            {selectedStashDocs.map((doc) => (
                              <button
                                key={doc.id}
                                type="button"
                                onClick={() => toggleStashDoc(doc)}
                                aria-label={copy.quiz.stashRemoveAria.replace('{name}', doc.name)}
                                className="inline-flex min-h-11 max-w-full min-w-0 items-center gap-1.5 rounded-full border border-primary/40 bg-accent px-3 text-xs font-medium text-accent-foreground outline-none transition-colors hover:bg-accent/80 focus-visible:ring-3 focus-visible:ring-ring"
                              >
                                <span className="min-w-0 max-w-52 truncate" title={doc.name}>
                                  {doc.name}
                                </span>
                                <XIcon aria-hidden="true" className="size-3.5 shrink-0" />
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {stashPanelOpen ? (
                        <div className="flex h-64 min-h-0 min-w-0 flex-col rounded-lg border-2 border-foreground/80 bg-paper p-2 sm:h-72">
                          {stashLoading ? (
                            <div
                              role="status"
                              className="flex min-h-0 flex-1 items-center justify-center gap-2 text-sm text-muted-foreground"
                            >
                              <LoaderCircleIcon
                                aria-hidden="true"
                                className="size-4 animate-spin motion-reduce:animate-none"
                              />
                              {copy.stash.loading}
                            </div>
                          ) : stashError ? (
                            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 text-center">
                              <p
                                role="alert"
                                className="min-w-0 text-sm text-destructive wrap-break-word"
                              >
                                {stashError}
                              </p>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="min-h-11 px-3"
                                onClick={openStashBrowser}
                              >
                                {copy.library.retry}
                              </Button>
                            </div>
                          ) : stashDocs.length === 0 && stashNotebooks.length === 0 ? (
                            <p className="flex min-h-0 flex-1 items-center justify-center px-4 text-center text-sm text-muted-foreground wrap-break-word">
                              {copy.quiz.stashNoDocs}
                            </p>
                          ) : (
                            <FolderBrowser
                              className="min-h-0 flex-1"
                              notebooks={stashNotebooks}
                              docs={stashDocs}
                              selectedDocIds={selectedStashIds}
                              onToggleDoc={toggleStashDoc}
                              listLabel={copy.stash.filesAria}
                              emptyTitle={copy.stash.emptyTitle}
                              emptyHint={copy.quiz.stashNoDocs}
                            />
                          )}
                        </div>
                      ) : null}
                    </section>
                  </>
                ) : null}

                <Collapsible
                  open={advancedOpen}
                  onOpenChange={(next) => setAdvancedOpen(Boolean(next))}
                  className="min-w-0 rounded-lg border-2 border-dashed border-rule/70 bg-background/40"
                >
                  <CollapsibleTrigger
                    render={
                      <button
                        type="button"
                        className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
                      />
                    }
                  >
                    <span className="min-w-0 flex-1 flex-col">
                      <span className="block text-sm font-medium text-foreground">
                        {copy.quiz.advancedToggle}
                      </span>
                      <span className="block font-hand text-xs text-muted-foreground">
                        {copy.quiz.advancedSummary}
                      </span>
                    </span>
                    <ChevronDownIcon
                      aria-hidden="true"
                      className={cn(
                        'size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none',
                        advancedOpen && 'rotate-180',
                      )}
                    />
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="flex min-w-0 flex-col gap-4 border-t-2 border-dashed border-rule/70 px-3 py-3">
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="text-sm font-medium text-foreground">
                            {copy.quiz.chitsLabel}
                          </span>
                          <span className="font-hand text-xs leading-snug text-muted-foreground">
                            {copy.quiz.chitsHint}
                          </span>
                        </div>
                        <Switch
                          checked={chitsEnabled}
                          onCheckedChange={setChitsEnabled}
                          aria-label={copy.quiz.chitsLabel}
                          className="mt-1 shrink-0 after:-inset-x-3 after:-inset-y-3.5"
                        />
                      </div>

                      {variant === 'chat' ? (
                        <div className="flex min-w-0 items-start justify-between gap-3">
                          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="text-sm font-medium text-foreground">
                              {copy.quiz.focusWeakLabel}
                            </span>
                            <span className="font-hand text-xs leading-snug text-muted-foreground">
                              {copy.quiz.focusWeakHint}
                            </span>
                          </div>
                          <Switch
                            checked={focusWeak}
                            onCheckedChange={setFocusWeak}
                            aria-label={copy.quiz.focusWeakLabel}
                            className="mt-1 shrink-0 after:-inset-x-3 after:-inset-y-3.5"
                          />
                        </div>
                      ) : null}

                      <div className="flex min-w-0 flex-col gap-1.5">
                        <span className="text-sm font-medium text-foreground">
                          {copy.quiz.styleLabel}
                        </span>
                        <ChoiceGroup
                          value={style}
                          onChange={setStyle}
                          options={styleOptions}
                          ariaLabel={copy.quiz.styleLabel}
                          layout="chips"
                          className="w-full"
                        />
                        <span className="font-hand text-xs leading-snug text-muted-foreground">
                          {copy.quiz.styleHint}
                        </span>
                      </div>

                      {variant === 'chat' && focusWeak && focusPreview.length > 0 ? (
                        <p className="min-w-0 rounded-lg border-2 border-dashed border-rule/70 bg-paper px-2.5 py-2 font-hand text-xs text-muted-foreground wrap-break-word">
                          {copy.quiz.focusHint.replace('{concepts}', focusPreview.join(', '))}
                        </p>
                      ) : null}
                    </div>
                  </CollapsibleContent>
                </Collapsible>

                {formError ? (
                  <p
                    role="alert"
                    className="min-w-0 rounded-lg border-2 border-destructive/50 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive wrap-break-word"
                  >
                    {formError}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 flex-col gap-2 border-t-2 border-foreground/80 bg-paper px-4 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:flex-row sm:items-center sm:px-5">
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 sm:flex-1"
                disabled={starting}
                onClick={closeFlow}
              >
                {copy.quiz.cancel}
              </Button>
              <Button
                type="submit"
                className="min-h-11 flex-1 gap-1.5"
                disabled={starting || uploadingParsing}
              >
                {starting ? (
                  <LoaderCircleIcon
                    aria-hidden="true"
                    className="animate-spin motion-reduce:animate-none"
                  />
                ) : (
                  <PlayIcon aria-hidden="true" />
                )}
                {starting ? copy.quiz.openingTab : copy.quiz.start}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default QuizLauncher
