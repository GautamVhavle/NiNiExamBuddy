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
  FileTextIcon,
  FileUpIcon,
  ListChecksIcon,
  LoaderCircleIcon,
  MinusIcon,
  PlusIcon,
  XIcon,
} from 'lucide-react'
import { nanoid } from 'nanoid'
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
import { DocExtractError, docMaxMb, documentKindOf, extractDocument } from '@/features/study/extract'
import { chunkDocument } from '@/features/study/chunk'
import { usePersonas } from '@/features/personas/usePersonas'
import { errorMessage } from '@/lib/api'
import type { StudyDoc } from '@/lib/db'
import { getThread } from '@/lib/repos/threads'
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

/** Legacy compact config form (kept for the kitchen sink sample). */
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
  const difficultyOptions = useMemo(
    () =>
      DIFFICULTY_ORDER.map((value) => ({
        value,
        label: copy.quiz.difficulties[value],
      })),
    [],
  )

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
        <p className="text-sm font-medium text-foreground">{copy.quiz.difficultyLabel}</p>
        <ChoiceGroup
          value={difficulty}
          onChange={onDifficultyChange}
          options={difficultyOptions}
          ariaLabel={copy.quiz.difficultyLabel}
          layout="chips"
          className="w-full"
        />
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <p id={countLabelId} className="text-sm font-medium text-foreground">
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
            className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2 text-center font-mono text-sm text-foreground tabular-nums"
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

      <div className="flex min-w-0 flex-col gap-1.5">
        <Label htmlFor={topicId} className="text-sm font-medium text-foreground">
          {copy.quiz.topicLabel}
        </Label>
        <Input
          id={topicId}
          value={topic}
          onChange={(event) => onTopicChange(event.target.value.slice(0, LIMITS.quizTopicChars))}
          placeholder={copy.quiz.topicPlaceholder}
          maxLength={LIMITS.quizTopicChars}
          autoComplete="off"
          className="h-11 min-h-11 text-base"
        />
        <p className="min-w-0 text-xs leading-snug text-muted-foreground">
          {copy.quiz.topicHint}
        </p>
      </div>

      {focusConcepts && focusConcepts.length > 0 ? (
        <p className="min-w-0 rounded-md border border-dashed border-border bg-muted/40 px-2.5 py-2 font-hand text-xs text-muted-foreground wrap-break-word">
          {copy.quiz.focusHint.replace('{concepts}', focusConcepts.slice(0, 5).join(', '))}
        </p>
      ) : null}

      {contextLabel ? (
        <p className="min-w-0 rounded-md border border-dashed border-border bg-muted/40 px-2.5 py-2 font-hand text-xs text-muted-foreground wrap-break-word">
          {copy.quiz.docContextHint.replace('{name}', contextLabel)}
        </p>
      ) : null}

      <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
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
        <Button type="submit" className="min-h-11 flex-1">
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
    if (error.code === 'unreadable') return copy.quiz.uploadUnreadable
  }
  return copy.quiz.uploadError
}

type UploadState = 'idle' | 'parsing' | 'ready' | 'error'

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
  const [upload, setUpload] = useState<QuizUploadContext | null>(null)
  const [uploadName, setUploadName] = useState('')
  const [uploadState, setUploadState] = useState<UploadState>('idle')
  const [uploadError, setUploadError] = useState<string | null>(null)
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
    setUpload(null)
    setUploadName('')
    setUploadState('idle')
    setUploadError(null)
    setFormError(null)
    setStarting(false)
  }, [])

  const closeFlow = useCallback(() => {
    resetTransient()
    applyFlowOpen(false)
  }, [applyFlowOpen, resetTransient])

  const openConfig = useCallback(() => {
    resetTransient()
    applyFlowOpen(true)
  }, [applyFlowOpen, resetTransient])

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

  const handleFile = useCallback(async (file: File | null) => {
    uploadAbortRef.current?.abort()
    uploadAbortRef.current = null
    setFormError(null)
    if (!file) {
      setUpload(null)
      setUploadName('')
      setUploadState('idle')
      setUploadError(null)
      return
    }
    const kind = documentKindOf(file)
    if (!kind) {
      setUploadState('error')
      setUploadError(copy.quiz.uploadUnsupported)
      setUpload(null)
      setUploadName(file.name)
      return
    }
    if (file.size > LIMITS.docMaxBytes) {
      setUploadState('error')
      setUploadError(copy.quiz.uploadTooBig.replace('{mb}', docMaxMb()))
      setUpload(null)
      setUploadName(file.name)
      return
    }
    const controller = new AbortController()
    uploadAbortRef.current = controller
    setUploadState('parsing')
    setUploadError(null)
    setUpload(null)
    setUploadName(file.name)
    try {
      const extracted = await extractDocument(file, { signal: controller.signal })
      if (controller.signal.aborted) return
      if (extracted.needsOcr || extracted.text.trim().length === 0) {
        setUploadState('error')
        setUploadError(copy.quiz.uploadScanned)
        return
      }
      const ephemeral: StudyDoc = {
        id: `quiz-upload-${nanoid()}`,
        notebookId: null,
        threadId: null,
        name: file.name,
        kind: extracted.kind,
        bytes: file.size,
        ...(typeof extracted.pages === 'number' ? { pages: extracted.pages } : {}),
        text: extracted.text,
        needsOcr: false,
        createdAt: Date.now(),
      }
      const chunks = chunkDocument(ephemeral, extracted.pageTexts)
      if (chunks.length === 0) {
        setUploadState('error')
        setUploadError(copy.quiz.uploadEmpty)
        return
      }
      setUpload({
        name: file.name,
        chunks: chunks.slice(0, CONTEXT_MAX_CHUNKS),
        ...(typeof extracted.pages === 'number' ? { pages: extracted.pages } : {}),
        chars: extracted.text.length,
      })
      setUploadState('ready')
      setUploadError(null)
    } catch (caught) {
      if (controller.signal.aborted) return
      setUploadState('error')
      setUploadError(fileUploadErrorMessage(caught))
      setUpload(null)
    } finally {
      if (uploadAbortRef.current === controller) uploadAbortRef.current = null
    }
  }, [])

  const handleSubmit = useCallback(() => {
    if (starting) return
    if (uploadState === 'parsing') return
    const topicValue = topic.trim()
    const promptValue = prompt.trim()
    if (source === 'general' && !upload && !topicValue && !promptValue) {
      setFormError(copy.quiz.needSource)
      return
    }
    setFormError(null)
    setStarting(true)
    const draftId = nanoid()
    // Open the tab inside the click gesture so popup blockers allow it.
    const tab = window.open(`/quiz?draft=${encodeURIComponent(draftId)}`, '_blank')
    if (!tab) {
      setFormError(copy.quiz.popupBlocked)
      setStarting(false)
      return
    }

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
          uploaded: upload,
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
        setFormError(message)
        setStarting(false)
      }
    })()
  }, [
    starting,
    uploadState,
    source,
    upload,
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

  const difficultyOptions = useMemo(
    () =>
      DIFFICULTY_ORDER.map((value) => ({
        value,
        label: copy.quiz.difficulties[value],
      })),
    [],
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
      <ListChecksIcon aria-hidden="true" />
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
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 shrink-0 gap-1.5 px-2.5 sm:min-h-8"
          aria-label={copy.quiz.launcherTitle}
          onClick={openConfig}
        >
          {triggerContent}
        </Button>
      ) : null}

      <Dialog open={flowOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent
          showCloseButton={false}
          className="flex max-h-[calc(100dvh-1.25rem)] w-full max-w-[calc(100%-1.25rem)] flex-col gap-0 overflow-hidden rounded-xl p-0 sm:max-w-lg"
        >
          <DialogHeader className="flex shrink-0 flex-row items-start gap-3 border-b-2 border-foreground/80 bg-paper px-4 py-3.5 text-left sm:px-5">
            <span
              aria-hidden="true"
              className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink"
            >
              <ListChecksIcon className="size-5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <DialogTitle className="font-display text-lg leading-tight text-foreground">
                {copy.quiz.launcherTitle}
              </DialogTitle>
              <DialogDescription className="font-hand text-xs leading-snug text-muted-foreground">
                {copy.quiz.setupDescription}
              </DialogDescription>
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
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
              <div className="flex min-w-0 flex-col gap-4">
                <p
                  data-slot="quiz-setup-context"
                  className="min-w-0 rounded-lg border border-dashed border-rule/70 bg-muted/30 px-3 py-2 font-hand text-xs leading-snug text-muted-foreground wrap-break-word"
                >
                  {contextMessage}
                </p>

                {allowUpload ? (
                  <section className="flex min-w-0 flex-col gap-2">
                    <p className="text-sm font-medium text-foreground">{copy.quiz.uploadTitle}</p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={DOC_ACCEPT}
                      className="sr-only"
                      tabIndex={-1}
                      aria-hidden="true"
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null
                        event.target.value = ''
                        void handleFile(file)
                      }}
                    />
                    <div
                      data-slot="quiz-upload"
                      data-state={uploadState}
                      className={cn(
                        'flex min-w-0 flex-col gap-2 rounded-lg border-2 border-dashed border-rule/80 bg-background/60 px-3 py-3',
                        uploadState === 'error' && 'border-destructive/70 bg-destructive/5',
                      )}
                    >
                      {uploadState === 'parsing' ? (
                        <div className="flex min-w-0 items-center gap-2">
                          <LoaderCircleIcon
                            aria-hidden="true"
                            className="size-5 shrink-0 animate-spin text-primary motion-reduce:animate-none"
                          />
                          <div className="flex min-w-0 flex-1 flex-col">
                            <span className="min-w-0 truncate text-sm font-medium text-foreground">
                              {uploadName}
                            </span>
                            <span className="font-hand text-xs text-muted-foreground">
                              {copy.quiz.uploadParsing}
                            </span>
                          </div>
                        </div>
                      ) : uploadState === 'ready' && upload ? (
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="flex size-9 shrink-0 items-center justify-center rounded-md border border-rule/70 bg-sticky text-foreground"
                          >
                            <FileTextIcon className="size-4" />
                          </span>
                          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="min-w-0 truncate text-sm font-medium text-foreground">
                              {copy.quiz.uploadParsed.replace('{name}', upload.name)}
                            </span>
                            <span className="font-hand text-xs text-muted-foreground">
                              {typeof upload.pages === 'number'
                                ? copy.quiz.uploadParsedMeta
                                    .replace('{pages}', String(upload.pages))
                                    .replace('{chars}', String(upload.chars))
                                : copy.quiz.uploadParsedChars.replace(
                                    '{chars}',
                                    String(upload.chars),
                                  )}
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="min-h-11 shrink-0 px-2"
                            onClick={() => {
                              setUpload(null)
                              setUploadName('')
                              setUploadState('idle')
                              setUploadError(null)
                            }}
                          >
                            {copy.quiz.uploadRemove}
                          </Button>
                        </div>
                      ) : (
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="flex size-9 shrink-0 items-center justify-center rounded-md border border-rule/70 bg-muted/40 text-muted-foreground"
                          >
                            <FileUpIcon className="size-4" />
                          </span>
                          <div className="min-w-0 flex-1 flex-col gap-0.5">
                            {uploadName && uploadState === 'error' ? (
                              <span className="min-w-0 truncate text-sm font-medium text-foreground">
                                {uploadName}
                              </span>
                            ) : null}
                            <span className="font-hand text-xs text-muted-foreground">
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
                            {uploadName && uploadState === 'error'
                              ? copy.quiz.uploadReplace
                              : copy.quiz.uploadCta}
                          </Button>
                        </div>
                      )}
                      {uploadError ? (
                        <p role="alert" className="text-xs font-medium text-destructive wrap-break-word">
                          {uploadError}
                        </p>
                      ) : null}
                    </div>
                    <p className="font-hand text-xs text-muted-foreground">
                      {copy.quiz.uploadPrivacy}
                    </p>
                  </section>
                ) : null}

                <div className="grid min-w-0 gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <p className="text-sm font-medium text-foreground">{copy.quiz.difficultyLabel}</p>
                    <ChoiceGroup
                      value={difficulty}
                      onChange={setDifficulty}
                      options={difficultyOptions}
                      ariaLabel={copy.quiz.difficultyLabel}
                      layout="chips"
                      className="w-full"
                    />
                  </div>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <p id={countLabelId} className="text-sm font-medium text-foreground">
                      {copy.quiz.countLabel}
                    </p>
                    <div
                      role="group"
                      aria-labelledby={countLabelId}
                      className="flex min-w-0 items-center gap-2 sm:w-44"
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
                        className="min-w-0 flex-1 rounded-lg border border-input bg-background px-2 py-2 text-center font-mono text-sm text-foreground tabular-nums"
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
                </div>

                <div className="flex min-w-0 flex-col gap-1.5">
                  <Label htmlFor={topicId} className="text-sm font-medium text-foreground">
                    {copy.quiz.topicLabel}
                  </Label>
                  <Input
                    id={topicId}
                    value={topic}
                    onChange={(event) => {
                      setTopic(event.target.value.slice(0, LIMITS.quizTopicChars))
                      setFormError(null)
                    }}
                    placeholder={copy.quiz.topicPlaceholder}
                    maxLength={LIMITS.quizTopicChars}
                    autoComplete="off"
                    className="h-11 min-h-11 text-base"
                  />
                  <p className="min-w-0 text-xs leading-snug text-muted-foreground">
                    {copy.quiz.topicHint}
                  </p>
                </div>

                <div className="flex min-w-0 flex-col gap-1.5">
                  <div className="flex min-w-0 items-end justify-between gap-2">
                    <Label htmlFor={promptId} className="text-sm font-medium text-foreground">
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
                    className="min-h-16 text-base"
                  />
                  <p className="min-w-0 text-xs leading-snug text-muted-foreground">
                    {copy.quiz.promptHint.replace('{max}', String(LIMITS.quizPromptChars))}
                  </p>
                </div>

                <Collapsible
                  open={advancedOpen}
                  onOpenChange={(next) => setAdvancedOpen(Boolean(next))}
                  className="min-w-0 rounded-lg border border-border bg-background/50"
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
                        'size-4 shrink-0 text-muted-foreground transition-transform',
                        advancedOpen && 'rotate-180',
                      )}
                    />
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="flex min-w-0 flex-col gap-4 border-t border-border px-3 py-3">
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
                          className="mt-1 shrink-0"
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
                            className="mt-1 shrink-0"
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
                        <p className="min-w-0 rounded-md border border-dashed border-border bg-muted/40 px-2.5 py-2 font-hand text-xs text-muted-foreground wrap-break-word">
                          {copy.quiz.focusHint.replace('{concepts}', focusPreview.join(', '))}
                        </p>
                      ) : null}
                    </div>
                  </CollapsibleContent>
                </Collapsible>

                {formError ? (
                  <p
                    role="alert"
                    className="min-w-0 rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive wrap-break-word"
                  >
                    {formError}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 flex-col gap-2 border-t border-border bg-popover px-4 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:flex-row sm:px-5">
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
                className="min-h-11 flex-1"
                disabled={starting || uploadState === 'parsing'}
              >
                {starting ? (
                  <LoaderCircleIcon
                    aria-hidden="true"
                    className="animate-spin motion-reduce:animate-none"
                  />
                ) : null}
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
