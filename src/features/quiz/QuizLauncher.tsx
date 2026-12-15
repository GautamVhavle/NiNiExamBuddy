// src/features/quiz/QuizLauncher.tsx — quiz launcher + config (header Popover on
// desktop, bottom Drawer on phones, Dialog for Library) → requestQuiz → QuizSheet.
// focusConcepts = shaky concepts from this thread first, then other shaky
// concepts and thread concepts; transcript is the latest 12k chars of the chat;
// Library passes a StudyDoc whose chunks become `context`. On completion the
// launcher saves the QuizRecord, updates concept mastery (§8), adds struggle
// memories when memoryEnabled, and inserts the quiz-done ThreadMarker.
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
import { ListChecksIcon, MinusIcon, PlusIcon } from 'lucide-react'
import { cn } from 'cn'
import { CONTEXT_MAX_CHUNKS, LIMITS } from '@shared/limits'
import { TIERS } from '@shared/tiers'
import { estimateTokens } from '@shared/tokens'
import type {
  ContextChunk,
  NiniUIMessage,
  Quiz,
  QuizDifficulty,
  QuizRequestBody,
  TierId,
} from '@shared/types'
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
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover'
import { copy, pickLine } from '@/copy'
import { createMarkerMessage } from '@/features/chat/persist'
import { ChoiceGroup } from '@/features/settings/ChoiceGroup'
import { usePersonas } from '@/features/personas/usePersonas'
import { useIsMobile } from '@/hooks/use-mobile'
import { errorMessage, requestQuiz } from '@/lib/api'
import type { StudyDoc, Thread } from '@/lib/db'
import { listConcepts, upsertConcept } from '@/lib/repos/concepts'
import { getDocChunks } from '@/lib/repos/docs'
import { addMemory, listMemories } from '@/lib/repos/memories'
import { loadMessages, upsertMessage } from '@/lib/repos/messages'
import { saveQuizRecord } from '@/lib/repos/quizzes'
import { getThread, updateThread } from '@/lib/repos/threads'
import { selectSoulPayload } from '@/features/memory/select'
import { searchStudyMaterial } from '@/features/study/search'
import { useSettings } from '@/stores/settings'
import { resolveQuizConcept } from './concept-match'
import { QuizSheet } from './QuizSheet'
import { formatQuizScore, rankBandFor } from './QuizReportCard'
import type { QuizRunSummary } from './useQuizRun'

export type QuizLauncherHandle = {
  /** Opens the launcher config (header button, SuggestionChips, Library seam). */
  openConfig: () => void
  /** Closes the whole flow (launcher config / quiz sheet). */
  close: () => void
}

export type QuizCompletedEvent = QuizRunSummary & {
  threadId: string
  markerText: string
}

export type QuizLauncherProps = {
  /** Thread for transcript, focus concepts and saved records (preview id for Library). */
  threadId: string
  tier?: TierId
  personaId?: string
  /** Live messages (chat) for transcript + focus concepts; loads Dexie when omitted. */
  messages?: readonly NiniUIMessage[]
  /** Library: doc whose chunks become `context`. */
  doc?: StudyDoc | null
  /** Prebuilt context (alternative to doc) sent as `context`. */
  context?: readonly ContextChunk[]
  initialTopic?: string
  /** Ensure a real thread exists before saving record/marker (Library creates/links one). */
  ensureThread?: () => Promise<string | null> | string | null
  /** Posts the *Galtiyan samjha* message into the chat (ChatView handleSend). */
  onReExplain?: (text: string) => void
  /** ChatView inserts the live quiz-done marker; omitted → launcher persists it. */
  onQuizCompleted?: (event: QuizCompletedEvent) => void | Promise<void>
  /** Library clears its doc selection when the flow closes. */
  onOpenChange?: (open: boolean) => void
  /** Render the header [Quiz] trigger + Popover (AppHeader quiz slot). */
  showTrigger?: boolean
  className?: string
  ref?: Ref<QuizLauncherHandle>
}

const DIFFICULTY_ORDER: readonly QuizDifficulty[] = [
  'aasan',
  'theek-thaak',
  'dimaag-hila-de',
]

const QUIZ_CONTEXT_TOKEN_CAP = 12_000

type QuizConfigValues = {
  difficulty: QuizDifficulty
  count: number
  topic: string
}

function clampQuizCount(value: number): number {
  const rounded = Number.isFinite(value) ? Math.round(value) : LIMITS.quizCount.default
  return Math.min(LIMITS.quizCount.max, Math.max(LIMITS.quizCount.min, rounded))
}

function lastUserText(messages: readonly NiniUIMessage[]): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (!message || message.role !== 'user') continue
    const texts: string[] = []
    for (const part of message.parts) {
      if (part.type === 'text' && part.text.trim().length > 0) texts.push(part.text.trim())
    }
    if (texts.length > 0) return texts.join(' ').trim()
  }
  return ''
}

function buildTranscript(messages: readonly NiniUIMessage[]): string {
  const lines: string[] = []
  for (const message of messages) {
    if (message.role !== 'user' && message.role !== 'assistant') continue
    const texts: string[] = []
    for (const part of message.parts) {
      if (part.type === 'text' && part.text.trim().length > 0) texts.push(part.text.trim())
    }
    if (texts.length === 0) continue
    lines.push(`${message.role === 'user' ? 'User' : 'Assistant'}: ${texts.join(' ')}`)
  }
  const cleaned = lines.join('\n').replace(/[<>]/g, '').replace(/[ \t]+/g, ' ').trim()
  return cleaned.length > LIMITS.transcriptChars
    ? cleaned.slice(-LIMITS.transcriptChars)
    : cleaned
}

async function loadThreadMessages(
  threadId: string,
  live?: readonly NiniUIMessage[],
): Promise<NiniUIMessage[]> {
  if (live !== undefined) return [...live]
  const stored = await loadMessages(threadId)
  return stored.map((row) => {
    const clean: NiniUIMessage = { id: row.id, role: row.role, parts: row.parts }
    if (row.metadata !== undefined) clean.metadata = row.metadata
    return clean
  })
}

/** Shaky concepts from this thread first, then global shaky, then thread concepts. */
async function collectFocusConcepts(
  threadId: string,
  thread: Thread | null,
  messages: readonly NiniUIMessage[],
): Promise<string[]> {
  const out: string[] = []
  const seen = new Set<string>()
  const push = (raw: unknown): void => {
    if (typeof raw !== 'string') return
    const value = raw.trim().replace(/\s+/g, ' ').slice(0, LIMITS.soul.examGoal)
    const key = value.toLowerCase()
    if (!value || seen.has(key) || out.length >= LIMITS.soul.listItems) return
    seen.add(key)
    out.push(value)
  }

  const concepts = await listConcepts()
  const shaky = concepts.filter((concept) => concept.status === 'shaky')
  for (const concept of shaky) {
    if (concept.lastThreadId === threadId) push(concept.name)
  }
  for (const concept of shaky) push(concept.name)
  for (const name of thread?.memory?.concepts ?? []) push(name)
  for (const name of thread?.memory?.struggles ?? []) push(name)
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (!message || message.role !== 'assistant') continue
    for (const part of message.parts) {
      if (part.type === 'data-concept') push(part.data.name)
    }
  }
  return out
}

async function loadDocContext(doc: StudyDoc, tokenBudget: number): Promise<ContextChunk[]> {
  const chunks = await getDocChunks(doc.id)
  const docName = doc.name.slice(0, 255)
  const out: ContextChunk[] = []
  let used = 0
  for (const chunk of chunks) {
    if (out.length >= CONTEXT_MAX_CHUNKS) break
    const text = chunk.text.trim().slice(0, LIMITS.chunkChars * 4)
    if (text.length === 0) continue
    const ref = `S${out.length + 1}`
    const header = chunk.locator
      ? `[${ref}] ${docName} ${chunk.locator}`
      : `[${ref}] ${docName}`
    const cost = estimateTokens(`${header}\n${text}`)
    if (out.length > 0 && used + cost > tokenBudget) break
    const contextChunk: ContextChunk = { ref, docName, text }
    if (chunk.locator) contextChunk.locator = chunk.locator
    out.push(contextChunk)
    used += cost
  }
  return out
}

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

/** Launcher config form (exported for the kitchen sink sample). */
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
          onChange={(event) => onTopicChange(event.target.value.slice(0, LIMITS.memory.text))}
          placeholder={copy.quiz.topicPlaceholder}
          maxLength={LIMITS.memory.text}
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

export function QuizLauncher({
  threadId,
  tier: tierProp,
  personaId: personaIdProp,
  messages: messagesProp,
  doc = null,
  context: contextProp,
  initialTopic,
  ensureThread,
  onReExplain,
  onQuizCompleted,
  onOpenChange,
  showTrigger = true,
  className,
  ref,
}: QuizLauncherProps) {
  const isMobile = useIsMobile()
  const { get: getPersona } = usePersonas()

  const [difficulty, setDifficulty] = useState<QuizDifficulty>('theek-thaak')
  const [count, setCount] = useState<number>(LIMITS.quizCount.default)
  const [topic, setTopic] = useState(initialTopic ?? '')
  const [flowOpen, setFlowOpen] = useState(false)
  const [phase, setPhase] = useState<'config' | 'loading' | 'error' | 'ready'>('config')
  const [quiz, setQuiz] = useState<Quiz | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [focusPreview, setFocusPreview] = useState<string[]>([])

  const phaseRef = useRef(phase)
  const flowOpenRef = useRef(flowOpen)
  const abortRef = useRef<AbortController | null>(null)
  const focusUsedRef = useRef<string[]>([])
  const lastConfigRef = useRef<QuizConfigValues>({
    difficulty: 'theek-thaak',
    count: LIMITS.quizCount.default,
    topic: initialTopic ?? '',
  })

  const applyPhase = useCallback((next: 'config' | 'loading' | 'error' | 'ready') => {
    phaseRef.current = next
    setPhase(next)
  }, [])

  const applyFlowOpen = useCallback(
    (next: boolean) => {
      if (flowOpenRef.current === next) return
      flowOpenRef.current = next
      setFlowOpen(next)
      onOpenChange?.(next)
    },
    [onOpenChange],
  )

  const closeFlow = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    applyFlowOpen(false)
  }, [applyFlowOpen])

  const openConfig = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    if (phaseRef.current !== 'config') {
      applyPhase('config')
      setQuiz(null)
      setError(null)
    }
    applyFlowOpen(true)
  }, [applyFlowOpen, applyPhase])

  const cancelLoading = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    applyPhase('config')
    applyFlowOpen(false)
  }, [applyFlowOpen, applyPhase])

  useImperativeHandle(ref, () => ({ openConfig, close: closeFlow }), [closeFlow, openConfig])

  useEffect(
    () => () => {
      abortRef.current?.abort()
    },
    [],
  )

  // Preview shaky concepts for the config helper line whenever config opens.
  useEffect(() => {
    if (!flowOpen || phase !== 'config') return
    let active = true
    void (async () => {
      try {
        const messages = await loadThreadMessages(threadId, messagesProp)
        const thread = await getThread(threadId)
        const concepts = await collectFocusConcepts(threadId, thread, messages)
        if (active) setFocusPreview(concepts.slice(0, 5))
      } catch {
        if (active) setFocusPreview([])
      }
    })()
    return () => {
      active = false
    }
  }, [flowOpen, phase, threadId, messagesProp])

  const buildRequestBody = useCallback(
    async (config: QuizConfigValues): Promise<QuizRequestBody> => {
      const thread = await getThread(threadId)
      const settings = useSettings.getState()
      const tier = tierProp ?? thread?.tier ?? settings.defaultTier
      const personaId = personaIdProp ?? thread?.personaId ?? settings.defaultPersonaId
      const persona = getPersona(personaId)
      const messages = await loadThreadMessages(threadId, messagesProp)
      const topicValue = config.topic.trim().slice(0, LIMITS.memory.text)
      const focusConcepts = await collectFocusConcepts(threadId, thread, messages)
      const soulQuery = topicValue || lastUserText(messages) || focusConcepts.join(' ') || 'quiz'
      const soul = await selectSoulPayload({
        query: soulQuery,
        budget: TIERS[tier].budgets.soulTokens,
      })

      const tokenBudget = Math.min(TIERS[tier].budgets.contextTokens, QUIZ_CONTEXT_TOKEN_CAP)
      let context: ContextChunk[]
      if (contextProp) {
        context = [...contextProp]
      } else if (doc) {
        context = await loadDocContext(doc, tokenBudget)
      } else {
        const query = topicValue || focusConcepts.join(' ') || lastUserText(messages)
        context = await searchStudyMaterial({
          threadId,
          notebookId: thread?.notebookId ?? null,
          query,
          pinnedDocIds: [],
          tokenBudget,
        })
      }

      const body: QuizRequestBody = {
        threadId,
        tier,
        persona,
        soul,
        difficulty: config.difficulty,
        count: clampQuizCount(config.count),
        focusConcepts,
        transcript: buildTranscript(messages),
        context,
      }
      if (topicValue) body.topic = topicValue
      return body
    },
    [contextProp, doc, getPersona, messagesProp, personaIdProp, threadId, tierProp],
  )

  const startQuiz = useCallback(
    async (override?: QuizConfigValues) => {
      const config: QuizConfigValues = override ?? {
        difficulty,
        count: clampQuizCount(count),
        topic: topic.slice(0, LIMITS.memory.text),
      }
      lastConfigRef.current = config
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      applyPhase('loading')
      setQuiz(null)
      setError(null)
      applyFlowOpen(true)

      try {
        const request = await buildRequestBody(config)
        focusUsedRef.current = request.focusConcepts
        if (controller.signal.aborted) return
        const generated = await requestQuiz(request, controller.signal)
        if (controller.signal.aborted) return
        abortRef.current = null
        setQuiz(generated)
        applyPhase('ready')
      } catch (caught) {
        if (controller.signal.aborted) return
        abortRef.current = null
        setError(errorMessage(caught))
        applyPhase('error')
      }
    },
    [applyFlowOpen, applyPhase, buildRequestBody, count, difficulty, topic],
  )

  const handleCompleted = useCallback(
    async (summary: QuizRunSummary) => {
      const ensured = ensureThread ? await ensureThread() : null
      const finalThreadId = ensured ?? threadId
      const band = rankBandFor(summary.percent)
      const rankLine = pickLine(copy.quiz.rankBandLines[band], `${summary.quiz.id}:rank`)
      const markerText = copy.chat.markers.quizDone
        .replace('{score}', formatQuizScore(summary.score))
        .replace('{total}', String(summary.total))
        .replace('{rankLine}', rankLine)

      await saveQuizRecord({
        threadId: finalThreadId,
        quiz: summary.quiz,
        answers: summary.answers,
        score: summary.score,
      })

      const focusConcepts = focusUsedRef.current
      for (const result of summary.results) {
        const concept = resolveQuizConcept(result.question.concept, focusConcepts)
        const delta =
          result.run.awarded >= 1 ? 2 : result.run.awarded > 0 ? 1 : -1
        await upsertConcept(concept, undefined, delta, finalThreadId)
      }

      if (useSettings.getState().memoryEnabled && summary.missedConcepts.length > 0) {
        const existing = await listMemories()
        const seen = new Set(existing.map((item) => item.text.trim().toLowerCase()))
        for (const rawConcept of summary.missedConcepts) {
          const concept = resolveQuizConcept(rawConcept, focusConcepts)
          if (!concept) continue
          const text = copy.quiz.struggleMemory
            .replace('{concept}', concept)
            .slice(0, LIMITS.memory.text)
          const key = text.trim().toLowerCase()
          if (!key || seen.has(key)) continue
          seen.add(key)
          await addMemory({ text, kind: 'struggle', source: 'quiz' })
        }
      }

      if (onQuizCompleted) {
        await onQuizCompleted({ ...summary, threadId: finalThreadId, markerText })
      } else {
        const marker = createMarkerMessage('quiz-done', markerText)
        await upsertMessage(finalThreadId, marker)
        await updateThread(finalThreadId, { updatedAt: Date.now() })
      }
    },
    [ensureThread, onQuizCompleted, threadId],
  )

  const handleAnotherRound = useCallback(() => {
    void startQuiz(lastConfigRef.current)
  }, [startQuiz])

  const handleReExplain = useCallback(
    (message: string) => {
      onReExplain?.(message)
      closeFlow()
    },
    [closeFlow, onReExplain],
  )

  const handleConfigOpenChange = useCallback(
    (next: boolean) => {
      if (next) {
        if (!flowOpenRef.current || phaseRef.current !== 'config') {
          applyPhase('config')
          setQuiz(null)
          setError(null)
        }
        applyFlowOpen(true)
        return
      }
      if (phaseRef.current === 'config') closeFlow()
    },
    [applyFlowOpen, applyPhase, closeFlow],
  )

  const configOpen = flowOpen && phase === 'config'
  const sheetOpen = flowOpen && phase !== 'config'

  const configForm = (
    <QuizConfigForm
      difficulty={difficulty}
      onDifficultyChange={setDifficulty}
      count={count}
      onCountChange={(value) => setCount(clampQuizCount(value))}
      topic={topic}
      onTopicChange={setTopic}
      focusConcepts={focusPreview}
      contextLabel={doc?.name}
      onSubmit={() => {
        void startQuiz()
      }}
      onCancel={closeFlow}
    />
  )

  const triggerContent = (
    <>
      <ListChecksIcon aria-hidden="true" />
      <span className="hidden sm:inline">{copy.quiz.launcherTitle}</span>
      <span className="sm:hidden">{copy.quiz.headerCta}</span>
    </>
  )

  const triggerButtonClassName =
    'min-h-11 shrink-0 gap-1.5 px-2.5 sm:min-h-8'

  const quizSheet = (
    <QuizSheet
      open={sheetOpen}
      phase={phase === 'ready' ? 'ready' : phase === 'error' ? 'error' : 'loading'}
      quiz={quiz}
      errorMessage={error}
      onClose={closeFlow}
      onCancelLoading={cancelLoading}
      onRetry={() => {
        void startQuiz(lastConfigRef.current)
      }}
      onAnotherRound={handleAnotherRound}
      onReExplain={handleReExplain}
      onCompleted={handleCompleted}
    />
  )

  return (
    <div
      data-slot="quiz-launcher"
      className={cn('inline-flex min-w-0 shrink-0 items-center', className)}
    >
      {showTrigger && !isMobile ? (
        <Popover open={configOpen} onOpenChange={handleConfigOpenChange}>
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={triggerButtonClassName}
                aria-label={copy.quiz.launcherTitle}
              />
            }
          >
            {triggerContent}
          </PopoverTrigger>
          <PopoverContent
            align="end"
            side="bottom"
            sideOffset={8}
            className="w-[22rem] max-w-[calc(100vw-1rem)] p-4"
          >
            <PopoverHeader className="min-w-0">
              <PopoverTitle className="font-display text-base text-foreground">
                {copy.quiz.launcherTitle}
              </PopoverTitle>
              <PopoverDescription className="font-hand text-xs">
                {copy.quiz.launcherDescription}
              </PopoverDescription>
            </PopoverHeader>
            {configForm}
          </PopoverContent>
        </Popover>
      ) : null}

      {showTrigger && isMobile ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={triggerButtonClassName}
          aria-label={copy.quiz.launcherTitle}
          onClick={() => handleConfigOpenChange(true)}
        >
          {triggerContent}
        </Button>
      ) : null}

      {isMobile ? (
        <Drawer
          open={configOpen}
          onOpenChange={handleConfigOpenChange}
          showSwipeHandle
          swipeDirection="down"
        >
          <DrawerContent className="max-h-[85dvh]">
            <DrawerHeader className="min-w-0 text-left">
              <DrawerTitle className="font-display text-lg text-foreground">
                {copy.quiz.launcherTitle}
              </DrawerTitle>
              <DrawerDescription className="font-hand text-xs">
                {copy.quiz.launcherDescription}
              </DrawerDescription>
            </DrawerHeader>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
              {configForm}
            </div>
          </DrawerContent>
        </Drawer>
      ) : !showTrigger ? (
        <Dialog open={configOpen} onOpenChange={handleConfigOpenChange}>
          <DialogContent showCloseButton={false} className="sm:max-w-md">
            <DialogHeader className="min-w-0">
              <DialogTitle className="font-display text-lg text-foreground">
                {copy.quiz.launcherTitle}
              </DialogTitle>
              <DialogDescription className="font-hand text-xs">
                {copy.quiz.launcherDescription}
              </DialogDescription>
            </DialogHeader>
            {configForm}
          </DialogContent>
        </Dialog>
      ) : null}

      {quizSheet}
    </div>
  )
}

export default QuizLauncher
