// src/features/chat/ChatView.tsx, one mounted chat for one thread.
// Owns `useChat<NiniUIMessage>` (throttled rendering), send/stop/retry wiring
// and Dexie persistence. Transcript rendering lives in MessageList (Task 5.2),
// the Prompt Input composer in Composer (Task 5.3), the empty state in
// EmptyState and error/interrupted recovery in ErrorTurn.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  ClipboardEvent as ReactClipboardEvent,
  DragEvent as ReactDragEvent,
  ReactNode,
} from 'react'
import { useChat } from '@ai-sdk/react'
import type { ChatStatus, FileUIPart } from 'ai'
import { nanoid } from 'nanoid'
import { stripEmDashes } from '@shared/text'
import { Link } from 'react-router'
import type {
  AppliedMemoryOps,
  AttachmentRef,
  ChatIntent,
  ChatRequestBody,
  Feedback,
  LearnNote,
  LearnProbe,
  LearnProbeOption,
  MemoryOps,
  NiniDataParts,
  NiniMetadata,
  NiniUIMessage,
  TierId,
} from '@shared/types'
import { TIERS } from '@shared/tiers'
import { copy, pickLine } from '@/copy'
import { useAfterPaint } from '@/hooks/use-after-paint'
import { useScrollChildFlag } from '@/hooks/use-scrolled-flag'
import { celebrate } from '@/lib/celebrate'
import { haptic, useMotionPrefs } from '@/lib/motion'
import { showToast } from '@/lib/toast'
import { scopedKey } from '@/lib/user-scope'
import { applyMemoryOps, hasMemoryChanges } from '@/features/memory/apply-ops'
import { usePersonas } from '@/features/personas/usePersonas'
import { QuizLauncher } from '@/features/quiz/QuizLauncher'
import type { QuizLauncherHandle } from '@/features/quiz/QuizLauncher'
import { QUIZ_BROADCAST_CHANNEL } from '@/features/quiz/complete-run'
import type { QuizCompleteMessage } from '@/features/quiz/complete-run'
import { announceProgress } from '@/features/progress/notify'
import {
  LEARN_TURN_MIN_CHARS,
  claimGotIt,
  claimLearnTurn,
  recordProgress,
} from '@/features/progress/record'

// Picker menus (Base UI dropdowns) load on demand; a static chip holds the
// slot so first chat paint never waits on them.
const PersonaPicker = lazy(() =>
  import('@/features/personas/PersonaPicker').then((module) => ({
    default: module.PersonaPicker,
  })),
)
const MobileCharacterTierPicker = lazy(() =>
  import('@/features/personas/PersonaPicker').then((module) => ({
    default: module.MobileCharacterTierPicker,
  })),
)
const TierPicker = lazy(() =>
  import('@/features/tiers/TierPicker').then((module) => ({ default: module.TierPicker })),
)

function PickerFallback({
  emoji,
  name,
  compactOnMobile = false,
}: {
  emoji: string
  name: string
  compactOnMobile?: boolean
}) {
  return (
    <span
      data-slot="picker-fallback"
      className={
        compactOnMobile
          ? 'inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-input bg-background px-2 text-sm font-medium text-foreground sm:max-w-44 sm:justify-start sm:px-3'
          : 'inline-flex h-11 max-w-44 min-w-0 items-center gap-1.5 rounded-full border border-input bg-background px-3 text-sm font-medium text-foreground'
      }
    >
      <span aria-hidden="true" className="text-base leading-none">
        {emoji}
      </span>
      <span
        className={
          compactOnMobile ? 'hidden min-w-0 truncate sm:inline' : 'min-w-0 truncate'
        }
      >
        {name}
      </span>
    </span>
  )
}

function TierFallback({ size, label }: { size: string; label: string }) {
  return (
    <span className="inline-flex h-11 max-w-52 min-w-0 items-center gap-1.5 rounded-full border border-input bg-background px-3 text-sm font-medium text-foreground">
      <span className="shrink-0 rounded-full bg-secondary px-1.5 text-xs font-bold text-secondary-foreground">
        {size}
      </span>
      <span aria-hidden="true" className="shrink-0 text-muted-foreground">
        ·
      </span>
      <span className="min-w-0 truncate">{label}</span>
    </span>
  )
}

function MobilePickerFallback({
  emoji,
  name,
  size,
}: {
  emoji: string
  name: string
  size: string
}) {
  return (
    <span className="inline-flex h-11 max-w-44 min-w-0 items-center gap-1.5 rounded-full border border-input bg-background px-2.5 text-sm font-medium text-foreground">
      <span aria-hidden="true" className="text-base leading-none">
        {emoji}
      </span>
      <span className="min-w-0 truncate">{name}</span>
      <span aria-hidden="true" className="shrink-0 text-muted-foreground">
        ·
      </span>
      <span className="shrink-0 font-mono text-xs font-bold">{size}</span>
    </span>
  )
}
import { AppHeader } from '@/features/shell/AppHeader'
import { isDocumentFile } from '@/features/study/extract'
import { isImageFile } from '@/features/study/image'
import { upsertConcept } from '@/lib/repos/concepts'
import { isPageHidden, notifyIfEnabled } from '@/lib/notifications'
import { linkLooseDocToThread } from '@/lib/repos/docs'
import {
  putMessageSync,
  saveMessages,
  setFeedback,
  upsertMessage,
} from '@/lib/repos/messages'
import { addLearnNote, removeLearnNote } from '@/lib/repos/learnings'
import { useSoul } from '@/lib/repos/soul'
import { getThread, updateThread, useThread } from '@/lib/repos/threads'
import { useNotebooks } from '@/lib/repos/notebooks'
import type { NotebookColorIndex } from '@/lib/notebook-style'
import type { Thread } from '@/lib/repos/threads'
import type { FeedbackBridgeKind } from './FeedbackBridge'
import { learnScopeIdFor } from '@/features/learnings/scope'
import { markLearnProbeShown } from '@/features/learnings/trigger'
import { LearnProbeCard } from './LearnProbeCard'
import type { LearnProbeSaved } from './LearnProbeCard'
import { useSettings } from '@/stores/settings'
import { DropOverlay } from './AttachmentChips'
import { Composer } from './Composer'
import type { ComposerHandle } from './Composer'
import { ContextMeterSlot } from './ContextMeterSlot'
import type { StudioKind } from '@/lib/db'
import { StudioCreateDialog } from '@/features/studio/StudioCreateDialog'
import { ChatEmptyState } from './EmptyState'
import { ChaiBreak } from './ChaiBreak'
import { ErrorTurn } from './ErrorTurn'
import { FloatingNoteArea, FloatingNoteProvider } from './FloatingNote'
import { IdleNudge } from './IdleNudge'
import { MasteryCue } from './MasteryCue'
import { NotificationAsk } from './NotificationAsk'
import { MessageList } from './MessageList'
import {
  buildInterruptedCheckpoint,
  countUserTurns,
  createInterruptedPlaceholder,
  createMarkerMessage,
  finalizeTurnMessages,
  persistCheckpoint,
  persistTurnFinish,
  persistTurnStart,
} from './persist'
import { SuggestionChips } from './SuggestionChips'
import { createChatTransport } from './transport'

export type ChatViewProps = {
  threadId: string
  initialMessages: NiniUIMessage[]
  /** Header title owned by ChatRoute (auto-title shimmer aware). */
  title: ReactNode
  titlePending?: boolean
  /** Latest provider input tokens for the Dimaag meter in the header. */
  usedTokens?: number
  /**
   * Called before the first send on a draft (`/`) chat: ChatRoute creates the
   * thread with this id and the draft's persona/tier, then replaces the URL
   * with `/c/<id>` without remounting.
   */
  onEnsureThread?: (init?: { personaId?: string; tier?: TierId }) => Promise<void>
  /** Folder chosen for a draft chat (`/chat?folder=<id>`): shows the composer chip. */
  draftFolder?: { id: string; name: string; colorIndex: NotebookColorIndex } | null
  /** Dismisses the draft folder chip without changing the URL. */
  onDismissDraftFolder?: () => void
}

const THROTTLE_MS = 50
const CHECKPOINT_INTERVAL_MS = 900
const REWIND_UNDO_MS = 5_000
const FIRST_CHAT_FLAG = 'nini:exp:first-chat-after-1am'
const LEARN_PROBE_SAVED_MS = 6_000

// In-memory companion to the scoped sessionStorage flag so the first-chat
// toast still fires at most once when storage is blocked.
const firstChatSeen = new Set<string>()

/**
 * The first message of a session sent between 01:00 and 04:59 local time gets
 * one kind late-night toast; the scoped session flag keeps it to once per
 * session. Attachment-only sends and non-chat intents never reach this check.
 */
function claimFirstChatAfterOneAm(): boolean {
  const hour = new Date().getHours()
  if (hour < 1 || hour >= 5) return false
  const key = scopedKey(FIRST_CHAT_FLAG)
  if (firstChatSeen.has(key)) return false
  try {
    if (window.sessionStorage.getItem(key) === '1') {
      firstChatSeen.add(key)
      return false
    }
    window.sessionStorage.setItem(key, '1')
  } catch {
    // Blocked storage: the in-memory set still keeps it once per page session.
  }
  firstChatSeen.add(key)
  return true
}

type SuggestionsPart = Extract<
  NiniUIMessage['parts'][number],
  { type: 'data-suggestions' }
>

type ConceptPart = Extract<NiniUIMessage['parts'][number], { type: 'data-concept' }>

// Concept mastery deltas per feedback stamp (docs/ai-engineering.md §8).
const FEEDBACK_CONCEPT_DELTA: Record<Feedback, number> = {
  'got-it': 1,
  simpler: -1,
  lost: -2,
}

/** Copy of a reply with `metadata.feedback` set (live UI + persistence). */
function withFeedback(message: NiniUIMessage, feedback: Feedback): NiniUIMessage {
  const metadata: NiniMetadata = {
    ...(message.metadata ?? { createdAt: Date.now() }),
    feedback,
  }
  return { ...message, metadata }
}

/**
 * True while another confetti burst (finale, quiz, rank banner, earlier
 * stamp) is still on screen: canvas-confetti appends one fixed, transparent
 * canvas to `<body>` and removes it when the burst ends.
 */
function hasActiveCelebration(): boolean {
  if (typeof document === 'undefined') return false
  try {
    for (const node of Array.from(document.body.children)) {
      if (
        node.tagName === 'CANVAS' &&
        (node as HTMLElement).style.position === 'fixed' &&
        (node as HTMLElement).style.pointerEvents === 'none'
      ) {
        return true
      }
    }
  } catch {
    // Detection is best-effort; never block feedback because of it.
  }
  return false
}

/** Viewport fraction origin of a stamp button for `celebrate(...)` bursts. */
function feedbackStampOrigin(
  messageId: string,
  feedback: Feedback,
): { x: number; y: number } | undefined {
  if (typeof document === 'undefined' || typeof window === 'undefined') return undefined
  try {
    const escaped =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(messageId)
        : messageId
    const container = document.querySelector<HTMLElement>(
      `[data-slot="feedback-stamps"][data-message-id="${escaped}"]`,
    )
    const stamp = container?.querySelector<HTMLElement>(
      `[data-feedback="${feedback}"]`,
    )
    if (!stamp) return undefined
    const rect = stamp.getBoundingClientRect()
    const width = window.innerWidth || document.documentElement.clientWidth
    const height = window.innerHeight || document.documentElement.clientHeight
    if (rect.width <= 0 || rect.height <= 0 || width <= 0 || height <= 0) {
      return undefined
    }
    const clamp = (value: number): number => Math.min(Math.max(value, 0.05), 0.95)
    return {
      x: clamp((rect.left + rect.width / 2) / width),
      y: clamp((rect.top + rect.height / 2) / height),
    }
  } catch {
    return undefined
  }
}

/** The `data-concept` part of one reply, if the digest side-call persisted one. */
function conceptInMessage(
  message: NiniUIMessage,
): { name: string; subject?: string } | null {
  for (let index = message.parts.length - 1; index >= 0; index -= 1) {
    const part = message.parts[index]
    if (part?.type !== 'data-concept') continue
    const concept = part as ConceptPart
    const name = concept.data.name.trim()
    if (!name) continue
    return concept.data.subject
      ? { name, subject: concept.data.subject }
      : { name }
  }
  return null
}

/** Latest `data-concept` in the transcript, the thread's current concept. */
function latestConceptInTranscript(
  messages: NiniUIMessage[],
): { name: string; subject?: string } | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (!message || message.role !== 'assistant') continue
    const concept = conceptInMessage(message)
    if (concept) return concept
  }
  return null
}

/**
 * Exact concept names the feedback handler would update for a reply, so the
 * live mastery cue watches the same record (Task 4.7). Read-only.
 */
function replyConceptNames(
  reply: NiniUIMessage | undefined,
  messages: NiniUIMessage[],
  threadMemory: Thread['memory'] | undefined,
): string[] {
  if (!reply || reply.role !== 'assistant') return []
  const own = conceptInMessage(reply)
  if (own) return [own.name]
  const latest = latestConceptInTranscript(messages)
  if (latest) return [latest.name]
  const memoryConcept = threadMemory?.concepts.at(-1)
  return memoryConcept ? [memoryConcept] : []
}

function isMarkerOnlyMessage(message: NiniUIMessage): boolean {
  return (
    message.parts.length > 0 &&
    message.parts.every((part) => part.type === 'data-marker')
  )
}

/** User message that this assistant reply answers (one learn-turn per user message). */
function precedingUserMessage(
  messages: readonly NiniUIMessage[],
  assistantId: string,
): NiniUIMessage | null {
  const assistantIndex = messages.findIndex((item) => item.id === assistantId)
  if (assistantIndex >= 0) {
    for (let index = assistantIndex - 1; index >= 0; index -= 1) {
      const item = messages[index]
      if (item?.role === 'user') return item
    }
  }
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const item = messages[index]
    if (item?.role === 'user') return item
  }
  return null
}

function hasAnyMemoryOp(ops: MemoryOps): boolean {
  return ops.add.length > 0 || ops.update.length > 0 || ops.remove.length > 0
}

/** Attaches the soul memory ids sent with this turn to the finished reply. */
function withMemoryIds(
  message: NiniUIMessage,
  memoryIds: string[],
): NiniUIMessage {
  const metadata: NiniMetadata = {
    ...(message.metadata ?? { createdAt: Date.now() }),
    memoryIds,
  }
  return { ...message, metadata }
}

/** Adds `metadata.memoryIds` to one assistant turn in a transcript copy. */
function withMemoryIdsOnTurn(
  messages: NiniUIMessage[],
  messageId: string,
  memoryIds: string[],
): NiniUIMessage[] {
  const target = messages.find((message) => message.id === messageId)
  if (!target) return messages
  const next = withMemoryIds(target, memoryIds)
  return messages.map((message) => (message.id === messageId ? next : message))
}

/** Adds (or replaces) the client-only `data-memoryChip` part on one assistant turn. */
function withMemoryChipPart(
  messages: NiniUIMessage[],
  messageId: string,
  result: AppliedMemoryOps,
): NiniUIMessage[] {
  const target = messages.find((message) => message.id === messageId)
  if (!target) return messages
  const parts = target.parts.filter((part) => part.type !== 'data-memoryChip')
  const updated: NiniUIMessage = {
    ...target,
    parts: [...parts, { type: 'data-memoryChip' as const, data: result }],
  }
  return messages.map((message) => (message.id === messageId ? updated : message))
}

/** Drops one forgotten added memory from a reply's persisted chip data. */
function dropForgottenMemory(
  message: NiniUIMessage,
  memoryId: string,
): NiniUIMessage | null {
  let changed = false
  const parts: NiniUIMessage['parts'] = []
  for (const part of message.parts) {
    if (part.type !== 'data-memoryChip') {
      parts.push(part)
      continue
    }
    if (!part.data.added.some((item) => item.id === memoryId)) {
      parts.push(part)
      continue
    }
    changed = true
    const added = part.data.added.filter((item) => item.id !== memoryId)
    const remaining =
      added.length + part.data.updated.length + part.data.removed.length
    if (remaining === 0) continue
    parts.push({ ...part, data: { ...part.data, added } })
  }
  return changed ? { ...message, parts } : null
}

/** Latest real turn (markers are client-only rows and don't count). */
function lastConversationMessage(messages: NiniUIMessage[]): NiniUIMessage | undefined {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (message && !isMarkerOnlyMessage(message)) return message
  }
  return undefined
}

/** Persisted `data-suggestions` part of an assistant reply, if any. */
function suggestionsInMessage(message: NiniUIMessage | undefined): string[] {
  if (!message || message.role !== 'assistant') return []
  for (let index = message.parts.length - 1; index >= 0; index -= 1) {
    const part = message.parts[index]
    if (part?.type !== 'data-suggestions') continue
    const items = (part as SuggestionsPart).data?.items
    if (Array.isArray(items)) {
      return items
        .filter((item): item is string => typeof item === 'string')
        .map((item) => stripEmDashes(item).trim())
        .filter((item) => item.length > 0)
    }
  }
  return []
}

type InFlightTurn = {
  /** Stable DB id for the assistant row until onFinish replaces the turn. */
  placeholderId: string
  /** Seq assigned to the placeholder row by persistTurnStart (for sync flushes). */
  placeholderSeq: number
  createdAt: number
  /** The user message this reply answers, so stale history is never checkpointed. */
  userMessageId: string
}

function isBusyStatus(status: ChatStatus): boolean {
  return status === 'submitted' || status === 'streaming'
}

function findInFlightAssistant(
  messages: NiniUIMessage[],
  userMessageId: string,
): NiniUIMessage | undefined {
  const userIndex = messages.findIndex((message) => message.id === userMessageId)
  if (userIndex === -1) return undefined
  for (let index = messages.length - 1; index > userIndex; index -= 1) {
    const candidate = messages[index]
    if (candidate?.role === 'assistant') return candidate
  }
  return undefined
}

function lastUserMessageId(messages: NiniUIMessage[]): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (message?.role === 'user') return message.id
  }
  return ''
}

function messageText(message: NiniUIMessage): string {
  const texts: string[] = []
  for (const part of message.parts) {
    if (part.type === 'text') texts.push(part.text)
  }
  return texts.join('\n')
}

const AUTO_SEND_INTENTS: readonly ChatIntent[] = [
  'welcome',
  're-explain',
  'eli5',
  'example',
]

function userTextOf(message: NiniUIMessage): string {
  const texts: string[] = []
  for (const part of message.parts) {
    if (part.type === 'text') texts.push(part.text)
  }
  return texts.join('\n').trim()
}

/**
 * Library *Is pe chat kar* stores an opening doc-only user turn before
 * navigating here, so the doc chat starts grounded instead of empty.
 */
function isDocOpeningMessage(message: NiniUIMessage): boolean {
  if (message.role !== 'user') return false
  if ((message.metadata?.attachments?.length ?? 0) === 0) return false
  return userTextOf(message) === copy.attachments.docOnlyPrompt
}

/**
 * A persisted user message waiting for its first streamed reply (welcome,
 * Library *Galtiyan samjha* re-explain, or a Library doc-chat opening saved
 * before navigating here).
 */
function pendingAutoMessage(messages: NiniUIMessage[]): NiniUIMessage | null {
  const last = messages.at(-1)
  if (!last || last.role !== 'user') return null
  const intent = last.metadata?.intent
  if (intent && AUTO_SEND_INTENTS.includes(intent)) return last
  if (isDocOpeningMessage(last)) return last
  return null
}

function lastUserIntent(messages: NiniUIMessage[]): ChatIntent {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (message?.role === 'user') return message.metadata?.intent ?? 'chat'
  }
  return 'chat'
}

function hasDraggedFiles(data: DataTransfer | null): boolean {
  if (!data) return false
  return Array.from(data.types ?? []).includes('Files')
}

/** Photos and documents on the clipboard; empty lets text paste through. */
function clipboardFiles(data: DataTransfer | null): File[] {
  if (!data) return []
  const files: File[] = []
  const accepts = (file: File): boolean => isImageFile(file) || isDocumentFile(file)
  if (data.items && data.items.length > 0) {
    for (const item of Array.from(data.items)) {
      if (item.kind !== 'file') continue
      const file = item.getAsFile()
      if (file && accepts(file)) files.push(file)
    }
  }
  if (files.length === 0 && data.files && data.files.length > 0) {
    for (const file of Array.from(data.files)) {
      if (accepts(file)) files.push(file)
    }
  }
  return files
}

export function ChatView({
  threadId,
  initialMessages,
  title,
  titlePending = false,
  usedTokens = 0,
  onEnsureThread,
  draftFolder,
  onDismissDraftFolder,
}: ChatViewProps) {
  const liveThread = useThread(threadId)
  const notebooks = useNotebooks()
  const liveFolder =
    liveThread?.notebookId !== null && liveThread?.notebookId !== undefined
      ? (notebooks.find((notebook) => notebook.id === liveThread.notebookId) ?? null)
      : null
  const liveFolderRef = useRef<{ id: string; name: string } | null>(
    liveFolder ? { id: liveFolder.id, name: liveFolder.name } : null,
  )
  useEffect(() => {
    liveFolderRef.current = liveFolder
      ? { id: liveFolder.id, name: liveFolder.name }
      : null
  }, [liveFolder])
  const defaultPersonaId = useSettings((state) => state.defaultPersonaId)
  const defaultTier = useSettings((state) => state.defaultTier)
  const suggestionsEnabled = useSettings((state) => state.suggestions)
  const idleNudgesEnabled = useSettings((state) => state.idleNudges)
  const gamification = useSettings((state) => state.gamification)
  const copyTone = useSettings((state) => state.copyTone)
  const soul = useSoul()
  const { get: getPersona } = usePersonas()
  const afterPaint = useAfterPaint()
  const { reduced } = useMotionPrefs()

  // Draft (`/`) picks live here until the first send creates the thread; a
  // real thread reads its persona/tier from the Thread row.
  const [draftPersonaId, setDraftPersonaId] = useState(defaultPersonaId)
  const [draftTier, setDraftTier] = useState<TierId>(defaultTier)

  const [editPrefill, setEditPrefill] = useState<{ text: string; nonce: number } | null>(null)
  const [preparingThread, setPreparingThread] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [quizHighlight, setQuizHighlight] = useState(false)
  // Transient re-explain bridge label above the auto follow-up explanation.
  const [feedbackBridge, setFeedbackBridge] = useState<FeedbackBridgeKind | null>(null)
  // Occasional self-learning probe (transient): shown under the latest reply,
  // one tap saves a scoped note, then the confirmation clears after a few s.
  const [learnProbe, setLearnProbe] = useState<LearnProbe | null>(null)
  const [learnProbeThreadId, setLearnProbeThreadId] = useState<string | null>(null)
  const [learnProbeFolder, setLearnProbeFolder] = useState<{
    id: string | null
    name: string | null
  }>({ id: null, name: null })
  const [learnProbeSaved, setLearnProbeSaved] = useState<LearnProbeSaved | null>(null)
  const [learnProbePending, setLearnProbePending] = useState(false)
  const learnProbeTimerRef = useRef<number | null>(null)
  const [composerHasDraft, setComposerHasDraft] = useState(false)
  // Live-region text for reply completion/stop, updated once at finish, never
  // per streamed token (docs/design-system.md §3, web-design-guidelines).
  const [announcement, setAnnouncement] = useState('')
  const announceTimerRef = useRef<number | null>(null)
  const [suggestions, setSuggestions] = useState<string[]>(() =>
    suggestionsInMessage(lastConversationMessage(initialMessages)),
  )
  // Only suggestions that arrived on a fresh stream stagger in; persisted
  // history and rewind/undo restores mount static (docs/design-system.md §3).
  const [suggestionsAnimateIn, setSuggestionsAnimateIn] = useState(false)
  const [autoMessage] = useState(() => pendingAutoMessage(initialMessages))
  // Error surfaced when a send/retry call rejects before useChat can record its
  // own error state (e.g. the welcome auto-send throwing synchronously).
  // `null` = none. Rendered as the same retryable ErrorTurn.
  const [localSendError, setLocalSendError] = useState<unknown>(null)
  const welcomeStartedRef = useRef(false)
  const chatQuizLauncherRef = useRef<QuizLauncherHandle>(null)
  const composerRef = useRef<ComposerHandle>(null)
  const [studioKind, setStudioKind] = useState<StudioKind | null>(null)
  const [quizDialogOpen, setQuizDialogOpen] = useState(false)
  const composerBarRef = useRef<HTMLDivElement>(null)
  const chatViewRef = useRef<HTMLDivElement>(null)
  // The chat header mirrors PageShell's scroll-aware hairline: the AI Elements
  // viewport is owned by MessageList, so a passive rAF flag marks it scrolled.
  useScrollChildFlag(chatViewRef, '[data-slot="message-scroller-viewport"]')
  const dragDepthRef = useRef(0)
  const messagesRef = useRef<NiniUIMessage[]>(initialMessages)
  const persistQueueRef = useRef<Promise<void>>(Promise.resolve())
  const setMessagesRef = useRef<((next: NiniUIMessage[]) => void) | null>(null)
  const sendInFlightRef = useRef(false)
  const mountedRef = useRef(true)
  const inFlightRef = useRef<InFlightTurn | null>(null)
  const checkpointTimerRef = useRef<number | null>(null)
  const pendingMarkerRef = useRef<NiniDataParts['marker'] | null>(null)
  // Memories sent with the in-flight turn (captured from the built request).
  const sentMemoryIdsRef = useRef<string[] | null>(null)
  // In-flight `applyMemoryOps` from `data-memoryOps`, attached to the reply at finish.
  const pendingMemoryApplyRef = useRef<Promise<AppliedMemoryOps | null> | null>(null)
  // Serialises persona/tier thread writes so the next send reads them from Dexie.
  const pendingThreadWriteRef = useRef<Promise<void>>(Promise.resolve())
  const latestPersonaRef = useRef(defaultPersonaId)
  const latestTierRef = useRef<TierId>(defaultTier)

  // Clearing then setting after a tick makes consecutive identical replies
  // ("Jawab aa gaya") announce again instead of being deduped by the live region.
  const announce = useCallback((text: string) => {
    setAnnouncement('')
    if (announceTimerRef.current !== null) window.clearTimeout(announceTimerRef.current)
    announceTimerRef.current = window.setTimeout(() => {
      announceTimerRef.current = null
      if (mountedRef.current) setAnnouncement(text)
    }, 60)
  }, [])

  // Captures the memories that actually went out in each request body.
  const handleRequestBuilt = useCallback((body: ChatRequestBody) => {
    sentMemoryIdsRef.current = body.soul.memories.map((memory) => memory.id)
  }, [])

  const transport = useMemo(
    () => createChatTransport({ onRequestBuilt: handleRequestBuilt }),
    [handleRequestBuilt],
  )

  const enqueuePersist = useCallback((task: () => Promise<void>): Promise<void> => {
    const next = persistQueueRef.current.then(task, task)
    persistQueueRef.current = next.catch(() => undefined)
    return next
  }, [])

  const clearLearnProbe = useCallback(() => {
    if (learnProbeTimerRef.current !== null) {
      window.clearTimeout(learnProbeTimerRef.current)
      learnProbeTimerRef.current = null
    }
    setLearnProbe(null)
    setLearnProbeThreadId(null)
    setLearnProbeFolder({ id: null, name: null })
    setLearnProbeSaved(null)
    setLearnProbePending(false)
  }, [])

  const buildCheckpoint = useCallback((): { turn: InFlightTurn; checkpoint: NiniUIMessage } | null => {
    const turn = inFlightRef.current
    if (!turn) return null
    const assistant = findInFlightAssistant(messagesRef.current, turn.userMessageId)
    const checkpoint = buildInterruptedCheckpoint({
      placeholderId: turn.placeholderId,
      createdAt: turn.createdAt,
      assistant,
    })
    return { turn, checkpoint }
  }, [])

  const flushCheckpoint = useCallback((): void => {
    const pending = buildCheckpoint()
    if (!pending) return
    void enqueuePersist(() => persistCheckpoint(threadId, pending.checkpoint))
  }, [buildCheckpoint, enqueuePersist, threadId])

  /**
   * Flush for `pagehide` / hidden visibility: starts the IndexedDB transaction
   * synchronously on the open connection (async queues don't finish on unload)
   * and also queues the same snapshot so a live page keeps it ordered with
   * any older checkpoint that was already in flight.
   */
  const flushCheckpointNow = useCallback((): void => {
    const pending = buildCheckpoint()
    if (!pending) return
    putMessageSync(threadId, pending.checkpoint, pending.turn.placeholderSeq)
    void enqueuePersist(() => persistCheckpoint(threadId, pending.checkpoint))
  }, [buildCheckpoint, enqueuePersist, threadId])

  const stopCheckpointTimer = useCallback((): void => {
    if (checkpointTimerRef.current === null) return
    window.clearInterval(checkpointTimerRef.current)
    checkpointTimerRef.current = null
  }, [])

  const startCheckpointTimer = useCallback((): void => {
    if (checkpointTimerRef.current !== null) return
    checkpointTimerRef.current = window.setInterval(flushCheckpoint, CHECKPOINT_INTERVAL_MS)
  }, [flushCheckpoint])

  const { messages, sendMessage, regenerate, status, error, stop, clearError, setMessages } =
    useChat<NiniUIMessage>({
      id: threadId,
      messages: initialMessages,
      transport,
      throttle: THROTTLE_MS,
      onData: (dataPart) => {
        switch (dataPart.type) {
          case 'data-title': {
            const title = stripEmDashes(dataPart.data.title).trim()
            if (!title) break
            void (async () => {
              const current = await getThread(threadId)
              // A user rename (`manual`) always wins over a late auto-title.
              if (!current || current.titleStatus === 'manual') return
              await updateThread(threadId, { title, titleStatus: 'done' })
            })()
            break
          }
          case 'data-threadMemory': {
            void updateThread(threadId, { memory: dataPart.data })
            // The compaction marker is appended once `onFinish` has the final
            // transcript, then persisted with the turn in the same snapshot.
            pendingMarkerRef.current = {
              kind: 'compaction',
              text: copy.chat.markers.compaction,
            }
            break
          }
          case 'data-concept': {
            const name = dataPart.data.name.trim()
            if (name) void upsertConcept(name, dataPart.data.subject, 0, threadId)
            break
          }
          case 'data-suggestions': {
            const items = Array.isArray(dataPart.data.items) ? dataPart.data.items : []
            const nextSuggestions = items
              .filter((item): item is string => typeof item === 'string')
              .map((item) => stripEmDashes(item).trim())
              .filter((item) => item.length > 0)
            setSuggestions(nextSuggestions)
            setSuggestionsAnimateIn(nextSuggestions.length > 0)
            break
          }
          case 'data-memoryOps': {
            const ops = dataPart.data
            if (!hasAnyMemoryOp(ops)) break
            // Apply straight away (best-effort); `onFinish` waits for this and
            // attaches the chip to the reply. A storage failure resolves to null
            // so the reply and persistence are never blocked (Review Focus 4).
            pendingMemoryApplyRef.current = applyMemoryOps(ops, threadId).catch(
              () => null,
            )
            break
          }
          case 'data-learnProbe': {
            if (useSettings.getState().selfLearnEnabled === false) break
            const probe = dataPart.data
            if (!probe || typeof probe.question !== 'string') break
            if (!Array.isArray(probe.options) || probe.options.length < 2) break
            if (learnProbeTimerRef.current !== null) {
              window.clearTimeout(learnProbeTimerRef.current)
              learnProbeTimerRef.current = null
            }
            setLearnProbe(probe)
            setLearnProbeThreadId(threadId)
            setLearnProbeSaved(null)
            setLearnProbePending(false)
            const folder = liveFolderRef.current
            setLearnProbeFolder({ id: folder?.id ?? null, name: folder?.name ?? null })
            void markLearnProbeShown(
              threadId,
              Math.max(1, countUserTurns(messagesRef.current)),
            )
            break
          }
          default:
            // data-notice lives in message parts.
            break
        }
      },
      onFinish: ({ message, messages: finishedMessages, isAbort, isError }) => {
        // The active re-explain bridge ends once this reply finishes (also on
        // abort/error: no request is active anymore).
        if (mountedRef.current) setFeedbackBridge(null)
        // Announce completion once (or the stop copy on abort); errors render
        // their own ErrorTurn. Never touch this per delta.
        if (isAbort) {
          announce(copy.chat.announcement.stopped)
        } else if (!isError) {
          announce(copy.chat.announcement.done)
          if (isPageHidden()) {
            notifyIfEnabled(copy.notifications.chatDoneTitle, {
              body: copy.notifications.chatDoneBody,
              tag: `nini-chat-${threadId}`,
              onClick: () => window.focus(),
            })
          }
        }
        // Stop periodic checkpoints before the final snapshot is queued, so no
        // late tick can re-insert an interrupted placeholder after completion.
        inFlightRef.current = null
        stopCheckpointTimer()
        const pendingMarker = pendingMarkerRef.current
        pendingMarkerRef.current = null
        const memoryIds = sentMemoryIdsRef.current
        sentMemoryIdsRef.current = null
        const memoryApply = pendingMemoryApplyRef.current
        pendingMemoryApplyRef.current = null
        const finalized = finalizeTurnMessages({
          messages: finishedMessages,
          message,
          isAbort,
          isError,
        })
        const withMarker = pendingMarker
          ? [...finalized, createMarkerMessage(pendingMarker.kind, pendingMarker.text)]
          : finalized
        const finalMessages =
          memoryIds !== null
            ? withMemoryIdsOnTurn(withMarker, message.id, memoryIds)
            : withMarker
        // Learn-turn: a fresh (not aborted/errored) reply of ≥ 200 chars for a
        // user message earns +2 once per user message (regenerate/retry of the
        // same turn stays a no-op via the persisted claim).
        if (
          !isAbort &&
          !isError &&
          message.metadata?.interrupted !== true &&
          messageText(message).trim().length >= LEARN_TURN_MIN_CHARS
        ) {
          const userTurn = precedingUserMessage(finalMessages, message.id)
          if (userTurn && claimLearnTurn(userTurn.id)) {
            void recordProgress({ type: 'learn-turn' })
              .then(announceProgress)
              .catch(() => undefined)
          }
        }
        // Mirror interrupted markup into live state only when there is an
        // assistant turn to mark. A pre-start failure (HTTP error, network
        // abort) has no assistant in `finishedMessages`: keep live state on
        // the user message so `trailingError` renders ErrorTurn with the
        // mapped `error` copy, while persistence still stores the interrupted
        // placeholder row from `finalizeTurnMessages`. A compaction marker row
        // and the memories sent with the turn are also mirrored live so the
        // thread (WorkTrace MemoryLine) shows them without a reload.
        const hasAssistant =
          message.parts.length > 0 ||
          finishedMessages.some((item) => item.id === message.id)
        const mirrorLive =
          isAbort ||
          (isError && hasAssistant) ||
          pendingMarker !== null ||
          memoryIds !== null
        const liveMessages = mirrorLive ? finalMessages : finishedMessages
        messagesRef.current = liveMessages
        if (mirrorLive) setMessagesRef.current?.(finalMessages)
        // `data-memoryOps` arrives just before `finish`: wait for the IndexedDB
        // apply inside the persist queue (never blocking the reply) and attach
        // the result as a client-only `data-memoryChip` part so the chip and
        // *Bhool ja* survive a reload.
        void enqueuePersist(async () => {
          let applied: AppliedMemoryOps | null = null
          if (memoryApply) {
            try {
              applied = await memoryApply
            } catch {
              applied = null
            }
          }
          const withChip =
            applied && hasMemoryChanges(applied)
              ? withMemoryChipPart(finalMessages, message.id, applied)
              : finalMessages
          if (withChip !== finalMessages && inFlightRef.current === null) {
            messagesRef.current = withChip
            setMessagesRef.current?.(withChip)
          }
          await persistTurnFinish({
            threadId,
            messages: withChip,
            message,
            isAbort,
            isError,
          })
        })
      },
    })

  const statusRef = useRef(status)
  statusRef.current = status

  useEffect(() => {
    setMessagesRef.current = setMessages
  }, [setMessages])

  useEffect(
    () => () => {
      if (announceTimerRef.current !== null) window.clearTimeout(announceTimerRef.current)
      if (learnProbeTimerRef.current !== null) window.clearTimeout(learnProbeTimerRef.current)
    },
    [],
  )

  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      flushCheckpoint()
      stopCheckpointTimer()
    }
  }, [flushCheckpoint, stopCheckpointTimer])
  // The full-screen exam tab runs in its own tab. When it finishes, it writes
  // the quiz-done marker to Dexie and broadcasts it here so this chat shows
  // the marker live without a reload.
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel(QUIZ_BROADCAST_CHANNEL)
    channel.onmessage = (event: MessageEvent<QuizCompleteMessage>) => {
      const data = event.data
      if (!data || data.type !== 'quiz-complete' || data.threadId !== threadId) return
      if (!data.marker) return
      const current = messagesRef.current
      if (current.some((message) => message.id === data.marker.id)) return
      const next = [...current, data.marker]
      messagesRef.current = next
      setMessagesRef.current?.(next)
    }
    return () => channel.close()
  }, [threadId])

  // Keep bottom toasts above the composer so they never cover the send button
  // or swallow taps meant for the composer controls.
  useEffect(() => {
    const node = composerBarRef.current
    if (!node) return
    const root = document.documentElement
    const apply = () => {
      root.style.setProperty('--toast-lift', `${Math.ceil(node.getBoundingClientRect().height)}px`)
    }
    apply()
    if (typeof ResizeObserver === 'undefined') return () => root.style.removeProperty('--toast-lift')
    const observer = new ResizeObserver(apply)
    observer.observe(node)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--toast-lift')
    }
  }, [])


  // First-run welcome thread / Library *Galtiyan samjha*: the user message was
  // persisted with a non-chat intent and there is no reply yet, stream it
  // automatically. Deferred one tick so React StrictMode's dev double-mount
  // (which calls `chat.stop()` between the simulated unmount/remount) doesn't
  // abort it.
  useEffect(() => {
    if (!autoMessage || welcomeStartedRef.current) return
    const savedIntent = autoMessage.metadata?.intent
    const autoIntent: ChatIntent =
      savedIntent === undefined
        ? 'welcome'
        : savedIntent === 'chat' && !isDocOpeningMessage(autoMessage)
          ? 'welcome'
          : savedIntent
    const timer = window.setTimeout(() => {
      if (welcomeStartedRef.current) return
      if (sendInFlightRef.current || isBusyStatus(statusRef.current)) return
      welcomeStartedRef.current = true
      const placeholderId = nanoid()
      const createdAt = Date.now()
      const placeholder = createInterruptedPlaceholder(placeholderId, createdAt)
      inFlightRef.current = {
        placeholderId,
        placeholderSeq: initialMessages.length + 1,
        createdAt,
        userMessageId: autoMessage.id,
      }
      sentMemoryIdsRef.current = null
      pendingMemoryApplyRef.current = null
      setLocalSendError(null)
      startCheckpointTimer()
      statusRef.current = 'submitted'
      void sendMessage(
        { ...autoMessage, messageId: autoMessage.id },
        { body: { intent: autoIntent } },
      ).catch((caught: unknown) => {
        inFlightRef.current = null
        stopCheckpointTimer()
        statusRef.current = 'ready'
        // Keep the failed welcome turn retryable even when useChat never set
        // its own error state (e.g. a throw before the request starts).
        if (mountedRef.current) setLocalSendError(caught ?? new Error('auto-send failed'))
      })
      void enqueuePersist(() =>
        persistTurnStart({ threadId, messages: initialMessages, assistant: placeholder }),
      )
    }, 0)
    return () => window.clearTimeout(timer)
  }, [
    autoMessage,
    enqueuePersist,
    initialMessages,
    sendMessage,
    startCheckpointTimer,
    stopCheckpointTimer,
    threadId,
  ])

  useEffect(() => {
    const onVisibilityChange = (): void => {
      if (document.visibilityState === 'hidden') flushCheckpointNow()
    }
    const onPageHide = (): void => {
      flushCheckpointNow()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [flushCheckpointNow])

  const streaming = isBusyStatus(status)
  const busy = streaming || preparingThread
  // The live region stays empty while deltas stream and only fills on finish.
  const liveAnnouncement = streaming ? '' : announcement

  const personaId = liveThread?.personaId ?? draftPersonaId
  const tierId = liveThread?.tier ?? draftTier

  // Keep the latest pick in a ref so a send immediately after a switch reads
  // it without waiting for a re-render (live Dexie updates arrive async).
  useEffect(() => {
    latestPersonaRef.current = personaId
  }, [personaId])

  useEffect(() => {
    latestTierRef.current = tierId
  }, [tierId])

  const queueThreadWrite = useCallback((write: Promise<unknown>): void => {
    const next = pendingThreadWriteRef.current
      .then(
        () => write,
        () => write,
      )
      .then(
        () => undefined,
        () => undefined,
      )
    pendingThreadWriteRef.current = next
  }, [])

  const appendSwitchMarker = useCallback(
    (kind: 'character-switch' | 'level-switch', text: string) => {
      const current = messagesRef.current
      // Empty threads show the empty state; only switch markers mid-conversation.
      if (!current.some((message) => !isMarkerOnlyMessage(message))) return
      const marker = createMarkerMessage(kind, text)
      const nextMessages = [...current, marker]
      messagesRef.current = nextMessages
      setMessagesRef.current?.(nextMessages)
      void enqueuePersist(async () => {
        await saveMessages(threadId, nextMessages)
      })
    },
    [enqueuePersist, threadId],
  )

  const handlePersonaChange = useCallback(
    (nextId: string) => {
      if (nextId === latestPersonaRef.current) return
      const nextPersona = getPersona(nextId)
      latestPersonaRef.current = nextPersona.id
      // Draft (`/`): keep the pick for thread creation on the first send.
      if (onEnsureThread !== undefined && liveThread === undefined) {
        setDraftPersonaId(nextPersona.id)
        return
      }
      queueThreadWrite(updateThread(threadId, { personaId: nextPersona.id }))
      appendSwitchMarker(
        'character-switch',
        copy.chat.markers.characterSwitch.replace('{character}', nextPersona.name),
      )
    },
    [
      appendSwitchMarker,
      getPersona,
      liveThread,
      onEnsureThread,
      queueThreadWrite,
      threadId,
    ],
  )

  const handleTierChange = useCallback(
    (nextTier: TierId) => {
      if (nextTier === latestTierRef.current) return
      latestTierRef.current = nextTier
      if (onEnsureThread !== undefined && liveThread === undefined) {
        setDraftTier(nextTier)
        return
      }
      queueThreadWrite(updateThread(threadId, { tier: nextTier }))
      appendSwitchMarker('level-switch', copy.chat.markers.levelSwitch)
    },
    [appendSwitchMarker, liveThread, onEnsureThread, queueThreadWrite, threadId],
  )

  const handleSend = useCallback(
    async (
      rawText: string,
      files: FileUIPart[] = [],
      docs: AttachmentRef[] = [],
      intent: ChatIntent = 'chat',
    ): Promise<void> => {
      const text = rawText.trim()
      if (
        (!text && files.length === 0 && docs.length === 0) ||
        sendInFlightRef.current ||
        isBusyStatus(statusRef.current)
      ) {
        return
      }
      // Synchronous guard: the composer stays mounted and `status` stays
      // `ready` while `onEnsureThread` runs, so a double Enter / double tap
      // must be dropped here, not re-checked after the await.
      sendInFlightRef.current = true
      setSuggestions([])
      setSuggestionsAnimateIn(false)
      setQuizHighlight(false)
      setLocalSendError(null)
      clearLearnProbe()

      const parts: NiniUIMessage['parts'] = [...files]
      if (text) parts.push({ type: 'text', text })
      else if (files.length === 0 && docs.length > 0) {
        parts.push({ type: 'text', text: copy.attachments.docOnlyPrompt })
      }
      const metadata: NiniMetadata = { createdAt: Date.now(), intent }
      if (docs.length > 0) metadata.attachments = docs
      const userMessage: NiniUIMessage = {
        id: nanoid(),
        role: 'user',
        parts,
        metadata,
      }

      const needsThread = onEnsureThread !== undefined
      if (needsThread) setPreparingThread(true)
      try {
        if (onEnsureThread) {
          await onEnsureThread({
            personaId: latestPersonaRef.current,
            tier: latestTierRef.current,
          })
        }
        // A persona/tier pick right before sending must land in Dexie before
        // buildChatRequest reads the Thread row.
        await pendingThreadWriteRef.current
        if (!mountedRef.current) return
        if (isBusyStatus(statusRef.current)) {
          setFeedbackBridge(null)
          return
        }
        // Stash-picked / draft-attached docs join this thread once it exists so
        // retrieval includes them; docs already linked to a live thread stay
        // there (their attached-message refs keep them in this thread's scope).
        const docIdsToLink = new Set<string>(docs.map((doc) => doc.docId))
        for (const message of messagesRef.current) {
          for (const attachment of message.metadata?.attachments ?? []) {
            docIdsToLink.add(attachment.docId)
          }
        }
        for (const docId of docIdsToLink) {
          await linkLooseDocToThread(docId, threadId)
        }

        const nextMessages = [...messagesRef.current, userMessage]
        messagesRef.current = nextMessages
        const placeholderId = nanoid()
        const createdAt = Date.now()
        const placeholder = createInterruptedPlaceholder(placeholderId, createdAt)
        inFlightRef.current = {
          placeholderId,
          placeholderSeq: nextMessages.length + 1,
          createdAt,
          userMessageId: userMessage.id,
        }
        sentMemoryIdsRef.current = null
        pendingMemoryApplyRef.current = null
        startCheckpointTimer()
        setEditPrefill(null)
        void sendMessage(userMessage, { body: { intent } }).catch((caught: unknown) => {
          inFlightRef.current = null
          stopCheckpointTimer()
          statusRef.current = 'ready'
          if (mountedRef.current) {
            setFeedbackBridge(null)
            setLocalSendError(caught ?? new Error('send failed'))
          }
        })
        // useChat flips its internal status synchronously inside sendMessage;
        // mirror it here so a re-entrant call before React re-renders is blocked.
        statusRef.current = 'submitted'
        void enqueuePersist(() =>
          persistTurnStart({ threadId, messages: nextMessages, assistant: placeholder }),
        )
        if (
          copyTone !== 'seedha' &&
          intent === 'chat' &&
          text.length > 0 &&
          claimFirstChatAfterOneAm()
        ) {
          showToast(copy.easterEggs.firstChatAfter1am)
        }
      } finally {
        if (needsThread && mountedRef.current) setPreparingThread(false)
        sendInFlightRef.current = false
      }
    },
    [
      clearLearnProbe,
      enqueuePersist,
      onEnsureThread,
      sendMessage,
      startCheckpointTimer,
      threadId,
      copyTone,
    ],
  )

  const handleQuickSend = useCallback(
    (text: string) => {
      void handleSend(text).catch(() => undefined)
    },
    [handleSend],
  )

  const threadMemory = liveThread?.memory

  /**
   * Teacher-stamp feedback on a completed reply (Task 7.5):
   * got-it → concept +1 + Quiz chip highlight; simpler → "Thoda simple karo 🥲"
   * with intent 're-explain' and concept −1; lost → "Bouncer gaya 💀, ekdum
   * shuru se samjhao" with intent 'eli5' and concept −2. Switching stamps
   * applies only the delta between the old and new stamp; re-pressing the
   * selected stamp is a no-op.
   */
  const handleFeedback = useCallback(
    (messageId: string, feedback: Feedback) => {
      if (sendInFlightRef.current || isBusyStatus(statusRef.current)) return
      const current = messagesRef.current
      const target = current.find((message) => message.id === messageId)
      if (!target || target.role !== 'assistant' || isMarkerOnlyMessage(target)) return
      const previous = target.metadata?.feedback
      if (previous === feedback) return

      const updated = withFeedback(target, feedback)
      const next = current.map((message) => (message.id === messageId ? updated : message))
      messagesRef.current = next
      setMessagesRef.current?.(next)
      void setFeedback(messageId, feedback)

      const delta = FEEDBACK_CONCEPT_DELTA[feedback] - (previous ? FEEDBACK_CONCEPT_DELTA[previous] : 0)
      const memoryConcept = threadMemory?.concepts.at(-1)
      const concept =
        conceptInMessage(target) ??
        latestConceptInTranscript(current) ??
        (memoryConcept ? { name: memoryConcept } : null)
      if (concept && delta !== 0) {
        void upsertConcept(concept.name, concept.subject, delta, threadId)
      }

      if (feedback === 'got-it') {
        setQuizHighlight(true)
        showToast(pickLine(copy.stamps.toasts.gotIt, `${messageId}:got-it`))
        // Quiet ink tick from the stamp itself, only when no other celebration
        // (finale, quiz, rank banner, another stamp) is already on screen.
        if (!hasActiveCelebration()) {
          const origin = feedbackStampOrigin(messageId, feedback)
          celebrate('win', origin ? { reduced, origin } : { reduced })
        }
        // +5 once per reply even if the learner switches stamps and returns.
        if (claimGotIt(messageId)) {
          void recordProgress({ type: 'got-it' })
            .then(announceProgress)
            .catch(() => undefined)
        }
      } else if (feedback === 'simpler') {
        setQuizHighlight(false)
        setFeedbackBridge('simpler')
        showToast(pickLine(copy.stamps.toasts.simpler, `${messageId}:simpler`))
        void handleSend(copy.stamps.followUps.simpler, [], [], 're-explain').catch(
          () => {
            if (mountedRef.current) setFeedbackBridge(null)
          },
        )
      } else {
        setQuizHighlight(false)
        setFeedbackBridge('bouncer')
        showToast(pickLine(copy.stamps.toasts.lost, `${messageId}:lost`))
        void handleSend(copy.stamps.followUps.lost, [], [], 'eli5').catch(() => {
          if (mountedRef.current) setFeedbackBridge(null)
        })
      }
    },
    [handleSend, reduced, threadMemory, threadId],
  )

  const handleDragEnter = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(event.dataTransfer)) return
    event.preventDefault()
    dragDepthRef.current += 1
    setDragActive(true)
  }, [])

  const handleDragOver = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(event.dataTransfer)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }, [])

  const handleDragLeave = useCallback(() => {
    if (dragDepthRef.current === 0) return
    dragDepthRef.current -= 1
    if (dragDepthRef.current === 0) setDragActive(false)
  }, [])

  const handleDrop = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    const files = event.dataTransfer?.files ? Array.from(event.dataTransfer.files) : []
    dragDepthRef.current = 0
    setDragActive(false)
    if (!hasDraggedFiles(event.dataTransfer) && files.length === 0) return
    event.preventDefault()
    if (files.length > 0) composerRef.current?.addFiles(files)
  }, [])

  const handlePaste = useCallback((event: ReactClipboardEvent<HTMLDivElement>) => {
    const files = clipboardFiles(event.clipboardData)
    if (files.length === 0) return
    event.preventDefault()
    composerRef.current?.addFiles(files)
    showToast(copy.attachments.pasteToast)
  }, [])

  const handleRegenerate = useCallback(
    (messageId: string) => {
      if (sendInFlightRef.current || isBusyStatus(statusRef.current)) return
      const current = messagesRef.current
      const targetIndex = current.findIndex((message) => message.id === messageId)
      if (targetIndex === -1) return
      const target = current[targetIndex]
      const trimmed =
        target.role === 'assistant'
          ? current.slice(0, targetIndex)
          : current.slice(0, targetIndex + 1)
      const placeholderId = nanoid()
      const createdAt = Date.now()
      const placeholder = createInterruptedPlaceholder(placeholderId, createdAt)
      inFlightRef.current = {
        placeholderId,
        placeholderSeq: trimmed.length + 1,
        createdAt,
        userMessageId: lastUserMessageId(trimmed),
      }
      sentMemoryIdsRef.current = null
      pendingMemoryApplyRef.current = null
      setLocalSendError(null)
      clearLearnProbe()
      startCheckpointTimer()
      messagesRef.current = trimmed
      setSuggestions([])
      setSuggestionsAnimateIn(false)
      clearError()
      const intent = lastUserIntent(trimmed)
      void regenerate({ messageId, body: { intent } }).catch((caught: unknown) => {
        inFlightRef.current = null
        stopCheckpointTimer()
        statusRef.current = 'ready'
        if (mountedRef.current) setLocalSendError(caught ?? new Error('retry failed'))
      })
      statusRef.current = 'submitted'
      void enqueuePersist(() =>
        persistTurnStart({ threadId, messages: trimmed, assistant: placeholder }),
      )
    },
    [
      clearError,
      clearLearnProbe,
      enqueuePersist,
      regenerate,
      startCheckpointTimer,
      stopCheckpointTimer,
      threadId,
    ],
  )

  const handleRetryError = useCallback(() => {
    const last = messagesRef.current.at(-1)
    if (!last) return
    handleRegenerate(last.id)
  }, [handleRegenerate])

  const handleStop = useCallback(() => {
    void stop()
  }, [stop])

  const handleEditMessage = useCallback((message: NiniUIMessage) => {
    const text = messageText(message)
    if (!text) return
    setEditPrefill((current) => ({ text, nonce: (current?.nonce ?? 0) + 1 }))
  }, [])

  /**
   * *Bhool ja* on a saved-memory chip: the memory row was already deleted by
   * MemoryChip; drop it from the reply's persisted chip data so the chip stays
   * correct after a reload.
   */
  const handleMemoryForgotten = useCallback(
    (messageId: string, memoryId: string) => {
      const current = messagesRef.current
      const target = current.find((message) => message.id === messageId)
      if (!target) return
      const updated = dropForgottenMemory(target, memoryId)
      if (!updated) return
      const next = current.map((message) =>
        message.id === messageId ? updated : message,
      )
      messagesRef.current = next
      setMessagesRef.current?.(next)
      void enqueuePersist(async () => {
        await upsertMessage(threadId, updated)
      })
    },
    [enqueuePersist, threadId],
  )

  // *Quiz le mera* suggestion chip and the composer tools menu open the
  // chat-context quiz dialog; the header Quiz button stays the general one.
  const handleQuiz = useCallback(() => {
    chatQuizLauncherRef.current?.openConfig()
  }, [])

  const handleQuizEnsureThread = useCallback(async (): Promise<string> => {
    if (onEnsureThread !== undefined && liveThread === undefined) {
      await onEnsureThread({
        personaId: latestPersonaRef.current,
        tier: latestTierRef.current,
      })
    }
    return threadId
  }, [liveThread, onEnsureThread, threadId])

  /**
   * *Yahan tak wapas chal* (docs/ai-elements.md §4.9 Checkpoint restore): keep
   * everything up to and including the chosen assistant turn, drop later rows,
   * insert a `rewind` marker and offer Undo. Thread memory is cleared when its
   * anchor message was dropped; Undo restores both messages and memory.
   */
  const handleRewind = useCallback(
    (messageId: string) => {
      if (sendInFlightRef.current || isBusyStatus(statusRef.current)) return
      const current = messagesRef.current
      const index = current.findIndex((message) => message.id === messageId)
      if (index === -1) return
      const target = current[index]
      if (!target || target.role !== 'assistant' || isMarkerOnlyMessage(target)) return
      const trimmed = current.slice(0, index + 1)
      if (trimmed.length === current.length) return

      const marker = createMarkerMessage('rewind', copy.chat.markers.rewind)
      const nextMessages = [...trimmed, marker]
      const previousMessages = current
      messagesRef.current = nextMessages
      setMessagesRef.current?.(nextMessages)
      setSuggestions([])
      setSuggestionsAnimateIn(false)
      setQuizHighlight(false)
      setEditPrefill(null)
      clearLearnProbe()

      void enqueuePersist(async () => {
        const thread = await getThread(threadId)
        const previousMemory = thread?.memory
        const keptIds = new Set(trimmed.map((message) => message.id))
        const clearMemory =
          previousMemory !== undefined && !keptIds.has(previousMemory.upToMessageId)
        await saveMessages(threadId, nextMessages)
        const patch: Partial<Omit<Thread, 'id'>> = {
          updatedAt: Date.now(),
          userTurns: countUserTurns(nextMessages),
        }
        if (clearMemory) patch.memory = undefined
        await updateThread(threadId, patch)

        showToast(copy.chat.markers.rewind, {
          duration: REWIND_UNDO_MS,
          action: {
            label: copy.toasts.undo,
            onClick: () => {
              messagesRef.current = previousMessages
              setMessagesRef.current?.(previousMessages)
              setSuggestions(suggestionsInMessage(lastConversationMessage(previousMessages)))
              setSuggestionsAnimateIn(false)
              void enqueuePersist(async () => {
                await saveMessages(threadId, previousMessages)
                const undoPatch: Partial<Omit<Thread, 'id'>> = {
                  updatedAt: Date.now(),
                  userTurns: countUserTurns(previousMessages),
                }
                if (previousMemory !== undefined) undoPatch.memory = previousMemory
                await updateThread(threadId, undoPatch)
              })
            },
          },
        })
      })
    },
    [clearLearnProbe, enqueuePersist, threadId],
  )

  const handleLearnPick = useCallback(
    async (option: LearnProbeOption) => {
      if (!learnProbe || learnProbePending || learnProbeSaved) return
      setLearnProbePending(true)
      const folder = learnProbeFolder
      const scope =
        learnProbe.scope === 'folder' && folder.id === null ? 'thread' : learnProbe.scope
      const scopeId = learnScopeIdFor(scope, threadId, folder.id)
      let note: LearnNote | null = null
      try {
        note = await addLearnNote({
          text: option.insight,
          kind: learnProbe.kind,
          scope,
          scopeId,
          source: 'probe',
        })
      } catch {
        note = null
      }
      if (!mountedRef.current) return
      setLearnProbePending(false)
      if (!note) {
        showToast(copy.learn.saveFailed)
        return
      }
      haptic('tap')
      setLearnProbeSaved({
        noteId: note.id,
        optionId: option.id,
        insight: note.text,
        scope: note.scope,
      })
      if (learnProbeTimerRef.current !== null) {
        window.clearTimeout(learnProbeTimerRef.current)
      }
      learnProbeTimerRef.current = window.setTimeout(() => {
        learnProbeTimerRef.current = null
        if (!mountedRef.current) return
        setLearnProbe(null)
        setLearnProbeThreadId(null)
        setLearnProbeSaved(null)
        setLearnProbeFolder({ id: null, name: null })
      }, LEARN_PROBE_SAVED_MS)
    },
    [learnProbe, learnProbeFolder, learnProbePending, learnProbeSaved, threadId],
  )

  const handleLearnUndo = useCallback(
    (noteId: string) => {
      void (async () => {
        let ok = false
        try {
          ok = await removeLearnNote(noteId)
        } catch {
          ok = false
        }
        if (!mountedRef.current) return
        if (!ok) {
          showToast(copy.learn.undoFailed)
          return
        }
        clearLearnProbe()
        showToast(copy.learn.undone)
      })()
    },
    [clearLearnProbe],
  )

  const lastConversation = useMemo(
    () => lastConversationMessage(messages),
    [messages],
  )
  const masteryReplyId =
    lastConversation?.role === 'assistant' ? lastConversation.id : null
  const masteryReplyCompleted =
    lastConversation?.role === 'assistant' &&
    lastConversation.metadata?.interrupted !== true
  const masteryCueConceptNames = useMemo(
    () => replyConceptNames(lastConversation, messages, threadMemory),
    [lastConversation, messages, threadMemory],
  )
  const masteryCueNamesKey = masteryCueConceptNames.join('|')
  const masteryCueSlot = useMemo(() => {
    if (!gamification || status !== 'ready') return null
    if (!masteryReplyCompleted || masteryReplyId === null) return null
    if (masteryCueConceptNames.length === 0) return null
    return (
      <MasteryCue
        key={`${masteryReplyId}:${masteryCueNamesKey}`}
        conceptNames={masteryCueConceptNames}
        enabled
      />
    )
  }, [
    gamification,
    status,
    masteryReplyCompleted,
    masteryReplyId,
    masteryCueNamesKey,
    masteryCueConceptNames,
  ])
  const canShowSuggestions =
    suggestionsEnabled &&
    status === 'ready' &&
    lastConversation?.role === 'assistant' &&
    lastConversation.metadata?.interrupted !== true &&
    (suggestions.length > 0 || quizHighlight)
  const showLearnProbe =
    learnProbe !== null &&
    learnProbeThreadId === threadId &&
    status === 'ready' &&
    !preparingThread &&
    lastConversation?.role === 'assistant' &&
    lastConversation.metadata?.interrupted !== true
  const learnProbeSlot =
    showLearnProbe && learnProbe ? (
      <LearnProbeCard
        probe={learnProbe}
        folderName={learnProbeFolder.name}
        saved={learnProbeSaved}
        pending={learnProbePending}
        onPick={(option) => {
          void handleLearnPick(option)
        }}
        onDismiss={clearLearnProbe}
        onUndo={handleLearnUndo}
      />
    ) : null

  const lastMessage = messages.at(-1)
  const hasInterruptedTurn =
    lastMessage?.role === 'assistant' && lastMessage.metadata?.interrupted === true
  const streamFailed = Boolean(error) && status === 'error'
  const localFailed = localSendError !== null
  const trailingError =
    (streamFailed || localFailed) && !hasInterruptedTurn ? (
      <ErrorTurn error={streamFailed ? error : localSendError} onRetry={handleRetryError} />
    ) : null
  const currentPersona = getPersona(personaId)
  const currentTier = TIERS[tierId] ?? TIERS.medium
  const studioContext = {
    threadId: liveThread ? threadId : null,
    messages,
    notebookId: liveThread?.notebookId ?? null,
    personaId,
    tier: tierId,
  }
  const personaFallback = (
    <PickerFallback emoji={currentPersona.emoji} name={currentPersona.name} />
  )

  const headerTitle = liveFolder ? (
    <span className="flex min-w-0 items-center gap-1">
      <Link
        to={`/f/${encodeURIComponent(liveFolder.id)}`}
        title={liveFolder.name}
        className="inline-flex min-h-11 shrink-0 items-center rounded-md font-hand text-sm font-bold text-muted-foreground outline-none pointer-fine:hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="max-w-[18ch] truncate sm:max-w-[28ch]">{liveFolder.name}</span>
      </Link>
      <span aria-hidden="true" className="shrink-0 text-muted-foreground/70">
        /
      </span>
      <span
        className="min-w-0 truncate"
        title={typeof title === 'string' ? title : undefined}
      >
        {title}
      </span>
    </span>
  ) : (
    title
  )

  return (
    <div
      ref={chatViewRef}
      data-slot="chat-view"
      className="relative flex min-h-0 min-w-0 flex-1 flex-col"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onPaste={handlePaste}
    >
      <div
        data-slot="reply-announcer"
        data-announcement={liveAnnouncement}
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {liveAnnouncement}
      </div>
      <div
        data-slot="bridge-announcer"
        data-announcement={feedbackBridge ?? ''}
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {feedbackBridge ? copy.chat.bridge[feedbackBridge] : ''}
      </div>
      <AppHeader
        title={headerTitle}
        titlePending={titlePending}
        quiz={
          <QuizLauncher
            variant="general"
            threadId={threadId}
            tier={tierId}
            personaId={personaId}
            ensureThread={handleQuizEnsureThread}
            onOpenChange={setQuizDialogOpen}
          />
        }
        actions={<ContextMeterSlot tier={tierId} usedTokens={usedTokens} />}
      />
      <NotificationAsk />
      <QuizLauncher
        ref={chatQuizLauncherRef}
        showTrigger={false}
        variant="chat"
        threadId={threadId}
        tier={tierId}
        personaId={personaId}
        messages={messages}
        ensureThread={handleQuizEnsureThread}
        onOpenChange={setQuizDialogOpen}
      />
      <StudioCreateDialog
        open={studioKind !== null}
        kind={studioKind ?? 'game'}
        onOpenChange={(open) => {
          if (!open) setStudioKind(null)
        }}
        context={studioContext}
      />
      <div
        data-slot="chat-stage"
        className="relative flex min-h-0 min-w-0 flex-1 flex-col"
      >
        <MessageList
          messages={messages}
          busy={streaming}
          pendingPersonaId={personaId}
          error={error}
          onRegenerate={handleRegenerate}
          onFeedback={handleFeedback}
          onEditMessage={handleEditMessage}
          onRewind={handleRewind}
          onMemoryForgotten={handleMemoryForgotten}
          bridge={feedbackBridge}
          masteryCueSlot={masteryCueSlot}
          learnProbeSlot={learnProbeSlot}
          suggestionsSlot={
            canShowSuggestions ? (
              <SuggestionChips
                suggestions={suggestions}
                onSelect={(text) => {
                  void handleSend(text).catch(() => undefined)
                }}
                onQuiz={handleQuiz}
                quizHighlight={quizHighlight}
                animateIn={suggestionsAnimateIn}
                disabled={busy}
                headerKey={`${threadId}:${lastConversation?.id ?? 'suggestions'}`}
              />
            ) : null
          }
          empty={
            <ChatEmptyState className="flex-1 justify-center-safe" />
          }
          trailing={trailingError}
          className="min-h-0 flex-1"
        />
        <DropOverlay open={dragActive} />
      </div>

      <div
        ref={composerBarRef}
        data-slot="chat-composer"
        className="relative z-composer shrink-0 border-t border-border px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:px-6"
      >
        {/* One floating-note area above the composer. Both notes share the
            single slot through useFloatingNote, so IdleNudge and ChaiBreak
            never overlap; the break note waits while the nudge is visible. */}
        <FloatingNoteProvider>
          <FloatingNoteArea>
            <IdleNudge
              threadId={threadId}
              enabled={idleNudgesEnabled}
              busy={busy}
              composerEmpty={!composerHasDraft}
              ready={
                lastConversation !== undefined &&
                lastConversation.role === 'assistant' &&
                lastConversation.metadata?.interrupted !== true
              }
              suggestions={suggestions}
              personaId={personaId}
              soul={soul ?? null}
              onSend={handleQuickSend}
            />
            <ChaiBreak
              key={threadId}
              threadId={threadId}
              paused={busy || studioKind !== null || quizDialogOpen}
              onDismiss={() => undefined}
            />
          </FloatingNoteArea>
        </FloatingNoteProvider>
        <Composer
          ref={composerRef}
          className="mx-auto w-full max-w-(--chat-width)"
          onSend={handleSend}
          onOpenQuiz={handleQuiz}
          onOpenGame={() => setStudioKind('game')}
          onOpenCheatSheet={() => setStudioKind('cheatsheet')}
          onOpenVisual={() => setStudioKind('visual')}
          onOpenFlashcard={() => setStudioKind('flashcard')}
          onDraftChange={setComposerHasDraft}
          personaName={currentPersona.name}
          notebookId={liveThread?.notebookId ?? draftFolder?.id ?? null}
          folderChip={
            liveThread === undefined && draftFolder && onDismissDraftFolder
              ? {
                  name: draftFolder.name,
                  colorIndex: draftFolder.colorIndex,
                  onRemove: onDismissDraftFolder,
                }
              : null
          }
          status={status}
          submitting={preparingThread}
          onStop={handleStop}
          personaSlot={
            afterPaint ? (
              <Suspense fallback={personaFallback}>
                <PersonaPicker
                  value={personaId}
                  onChange={handlePersonaChange}
                  disabled={busy}
                />
              </Suspense>
            ) : (
              personaFallback
            )
          }
          tierSlot={
            afterPaint ? (
              <Suspense
                fallback={<TierFallback size={currentTier.size} label={currentTier.label} />}
              >
                <TierPicker
                  value={tierId}
                  onChange={handleTierChange}
                  disabled={busy}
                />
              </Suspense>
            ) : (
              <TierFallback size={currentTier.size} label={currentTier.label} />
            )
          }
          mobilePickerSlot={
            afterPaint ? (
              <Suspense
                fallback={
                  <MobilePickerFallback
                    emoji={currentPersona.emoji}
                    name={currentPersona.name}
                    size={currentTier.size}
                  />
                }
              >
                <MobileCharacterTierPicker
                  personaId={personaId}
                  tierId={tierId}
                  onPersonaChange={handlePersonaChange}
                  onTierChange={handleTierChange}
                  disabled={busy}
                />
              </Suspense>
            ) : (
              <MobilePickerFallback
                emoji={currentPersona.emoji}
                name={currentPersona.name}
                size={currentTier.size}
              />
            )
          }
          threadId={threadId}
          initialText={editPrefill?.text}
          prefillKey={editPrefill?.nonce}
        />
      </div>
    </div>
  )
}
