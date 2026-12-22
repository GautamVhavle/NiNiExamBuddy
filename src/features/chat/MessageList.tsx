// src/features/chat/MessageList.tsx, the thread (docs/ai-elements.md §4.1).
// AI Elements Chat = MessageScroller*: opens a long reply at its top, keeps a
// newly streamed reply pinned to its first line (never chasing the bottom), and
// shows "jump to latest" when the reader wants the end (following the rest of
// a live stream once tapped). Completed turns are memoised.
import { Fragment, Suspense, lazy, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowDownIcon } from 'lucide-react'
import { cn } from 'cn'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import type { Feedback, NiniDataParts, NiniUIMessage, PersonaConfig } from '@shared/types'
import { RuledSheet } from '@/components/brand/RuledSheet'
import { Message, MessageAvatar, MessageGroup } from '@/components/ui/message'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '@/components/ui/message-scroller'
import { copy, pickLine, thinkingAsideFor, thinkingLabelsFor } from '@/copy'
import { usePersonas } from '@/features/personas/usePersonas'
import { duration, ease, haptic, presets, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'
import { FeedbackBridge } from './FeedbackBridge'
import type { FeedbackBridgeKind } from './FeedbackBridge'
import { TurnHeader } from './TurnHeader'

const MotionMessageScrollerItem = motion.create(MessageScrollerItem)

// Turn renderers load only when the thread actually has rows (a `data-marker`
// row, a user note or an assistant reply). Empty chat fetches none of them.
const AssistantTurn = lazy(() =>
  import('./AssistantTurn').then((module) => ({ default: module.AssistantTurn })),
)
const UserTurn = lazy(() =>
  import('./UserTurn').then((module) => ({ default: module.UserTurn })),
)
const ThreadMarker = lazy(() =>
  import('./ThreadMarker').then((module) => ({ default: module.ThreadMarker })),
)

function UserTurnFallback() {
  return (
    <div
      aria-hidden="true"
      data-slot="user-turn-fallback"
      className="ml-auto h-12 w-2/3 max-w-sm rounded-lg border border-border bg-sticky/50"
    />
  )
}

function AssistantTurnFallback() {
  return (
    <div
      aria-hidden="true"
      data-slot="assistant-turn-fallback"
      className="min-h-24 w-full rounded-lg border border-border bg-paper/60"
    />
  )
}

function hasVisibleAssistantContent(message: NiniUIMessage): boolean {
  if (message.role !== 'assistant') return false
  if (message.metadata?.interrupted === true) return true
  return message.parts.some((part) => {
    if (part.type === 'text' || part.type === 'reasoning') return part.text.trim().length > 0
    if (part.type === 'data-marker' || part.type === 'step-start') return false
    return true
  })
}

function ThinkingScribble() {
  return (
    <svg
      viewBox="0 0 32 16"
      fill="none"
      aria-hidden="true"
      className="h-4 w-8"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2 11.5c2.3-5.4 4.6-5.4 6.4 0s4.1 4.4 5.9 0 3.9-4.8 6.2-1" />
      <path
        d="M23.3 11.8 28.3 3.4l1.5.9-5 8.4-1.9.7.4-1.6Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  )
}

function PendingTurn({ persona }: { persona: PersonaConfig }) {
  const labels = thinkingLabelsFor(persona.id)
  const copyTone = useSettings((state) => state.copyTone)
  const { reduced } = useMotionPrefs()
  const [index, setIndex] = useState(0)
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    if (copyTone === 'seedha' || labels.length < 2) return
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % labels.length)
    }, 2800)
    return () => window.clearInterval(timer)
  }, [copyTone, labels])

  // Quiet elapsed timer (1s while mounted and visible). It updates the visible
  // indicator only; the live region below is announced once per turn. Cleared
  // on unmount/thread switch and paused while the tab is hidden.
  useEffect(() => {
    let timer: number | null = null
    const start = () => {
      if (timer !== null || document.visibilityState === 'hidden') return
      timer = window.setInterval(() => {
        setElapsed((current) => current + 1)
      }, 1000)
    }
    const stop = () => {
      if (timer === null) return
      window.clearInterval(timer)
      timer = null
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') stop()
      else start()
    }
    start()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  const label =
    copyTone === 'seedha'
      ? (labels[0] ?? copy.chat.thinking)
      : (labels[index % labels.length] ?? copy.chat.thinking)
  const showElapsed = elapsed >= 4
  const showReassurance = elapsed >= 12
  const reassurance = pickLine(thinkingAsideFor(persona.id), `${persona.id}:reassurance`)

  return (
    <Message
      className="min-w-0 max-sm:flex-col"
      data-role="assistant"
      data-pending="true"
    >
      <MessageAvatar
        aria-hidden="true"
        className="mt-4 hidden size-11 min-w-11 self-start translate-y-0! bg-transparent! sm:flex"
      />
      <RuledSheet className="min-h-20 min-w-0 gap-2">
        <TurnHeader persona={persona} />
        {/* One polite announcement per thinking turn; visible label, elapsed
            and reassurance stay outside any live region. */}
        <span
          data-slot="thinking-status"
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="sr-only"
        >
          {copy.chat.thinking}
        </span>
        <div
          data-slot="thinking-turn"
          data-elapsed-seconds={elapsed}
          className="flex min-w-0 flex-col gap-1.5"
        >
          <div className="flex min-h-6 min-w-0 items-center gap-2 font-hand text-base text-muted-foreground">
            <span
              aria-hidden="true"
              data-slot="thinking-scribble"
              className={cn(
                'inline-flex shrink-0 items-center',
                !reduced && 'thinking-scribble',
              )}
            >
              <ThinkingScribble />
            </span>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={label}
                aria-hidden="true"
                variants={presets.fadeSwap}
                initial="initial"
                animate="animate"
                exit="exit"
                title={label}
                className="min-w-0 flex-1 truncate"
              >
                {label}
              </motion.span>
            </AnimatePresence>
            <AnimatePresence initial={false}>
              {showElapsed ? (
                <motion.span
                  key="elapsed"
                  aria-hidden="true"
                  data-slot="thinking-elapsed"
                  variants={presets.fadeSwap}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="shrink-0 font-hand text-xs tabular-nums text-muted-foreground/80"
                >
                  {copy.chat.thinkingElapsed.replace('{s}', String(elapsed))}
                </motion.span>
              ) : null}
            </AnimatePresence>
          </div>
          <AnimatePresence initial={false}>
            {showReassurance ? (
              <motion.p
                key="reassurance"
                data-slot="thinking-reassurance"
                variants={presets.fadeSwap}
                initial="initial"
                animate="animate"
                exit="exit"
                className="min-w-0 font-hand text-sm leading-snug text-muted-foreground/90 wrap-break-word [overflow-wrap:anywhere]"
              >
                {reassurance}
              </motion.p>
            ) : null}
          </AnimatePresence>
        </div>
      </RuledSheet>
    </Message>
  )
}

export type MessageListProps = {
  messages: NiniUIMessage[]
  busy?: boolean
  /** Character shown on the "thinking" row while the first chunk is on its way. */
  pendingPersonaId?: string
  /** Live stream error mapped into the interrupted last turn's inline ErrorTurn. */
  error?: unknown
  onRegenerate?: (messageId: string) => void
  /** Teacher-stamp feedback on a completed reply. */
  onFeedback?: (messageId: string, feedback: Feedback) => void
  onEditMessage?: (message: NiniUIMessage) => void
  /** Rewind to an assistant turn (only offered when later messages exist). */
  onRewind?: (messageId: string) => void
  /** *Bhool ja* on a saved memory chip, persist the updated chip state. */
  onMemoryForgotten?: (messageId: string, memoryId: string) => void
  /** Suggestions rendered below the latest reply (SuggestionChips). */
  suggestionsSlot?: ReactNode
  /** Live mastery cue slot rendered under the latest reply's stamps. */
  masteryCueSlot?: ReactNode
  /** Occasional self-learning probe slot rendered under the latest reply. */
  learnProbeSlot?: ReactNode
  /**
   * Transient re-explain bridge label (Task 4.4): rendered right above the
   * active follow-up explanation turn, never as a persisted marker.
   */
  bridge?: FeedbackBridgeKind | null
  /** Space reserved above the aligned edge (e.g. a sticky header height). */
  scrollMargin?: number
  /** Shown inside the scroller while there are no messages (chat EmptyState). */
  empty?: ReactNode
  /** Extra turn rendered after the transcript (e.g. ErrorTurn for a stream error). */
  trailing?: ReactNode
  className?: string
}

type MarkerPart = Extract<NiniUIMessage['parts'][number], { type: 'data-marker' }>

type Row =
  | { kind: 'user'; message: NiniUIMessage }
  | { kind: 'marker'; id: string; marker: NiniDataParts['marker'] }
  | { kind: 'assistant'; personaId: string; messages: NiniUIMessage[] }

function isMarkerOnly(message: NiniUIMessage): boolean {
  return (
    message.parts.length > 0 &&
    message.parts.every((part) => part.type === 'data-marker')
  )
}

function markerFromMessage(message: NiniUIMessage): NiniDataParts['marker'] | null {
  const markers: MarkerPart[] = []
  for (const part of message.parts) {
    if (part.type === 'data-marker') markers.push(part)
  }
  const first = markers[0]
  if (!first) return null
  const text = markers
    .map((part) => part.data.text)
    .filter((value) => value.trim().length > 0)
    .join(' ')
  return { ...first.data, text: text || first.data.text }
}

function buildRows(messages: NiniUIMessage[]): Row[] {
  const rows: Row[] = []
  for (const message of messages) {
    if (isMarkerOnly(message)) {
      const marker = markerFromMessage(message)
      if (marker) rows.push({ kind: 'marker', id: message.id, marker })
      continue
    }
    if (message.role === 'user') {
      rows.push({ kind: 'user', message })
      continue
    }
    if (message.role !== 'assistant') continue
    const personaId = message.metadata?.personaId ?? DEFAULT_PERSONA_ID
    const previous = rows.at(-1)
    if (previous?.kind === 'assistant' && previous.personaId === personaId) {
      previous.messages.push(message)
    } else {
      rows.push({ kind: 'assistant', personaId, messages: [message] })
    }
  }
  return rows
}

function sameMessageObjects(
  previous: readonly NiniUIMessage[],
  next: readonly NiniUIMessage[],
): boolean {
  if (previous === next) return true
  if (previous.length !== next.length) return false
  for (let index = 0; index < previous.length; index += 1) {
    if (previous[index] !== next[index]) return false
  }
  return true
}

// --- Memoised rows -----------------------------------------------------------
// `useChat` replaces the messages array on every streamed chunk (throttled at
// 50 ms). Completed rows receive stable message objects + stable callbacks, so
// their memo comparator bails out and only the streaming turn re-renders.

type UserRowProps = {
  message: NiniUIMessage
  animate: boolean
  reduced: boolean
  onEdit?: (message: NiniUIMessage) => void
}

const UserRow = memo(function UserRow({
  message,
  animate,
  reduced,
  onEdit,
}: UserRowProps) {
  return (
    <MotionMessageScrollerItem
      messageId={message.id}
      className="[content-visibility:visible]!"
      variants={presets.slap}
      initial={animate && !reduced ? 'hidden' : false}
      animate="visible"
    >
      <Suspense fallback={<UserTurnFallback />}>
        <UserTurn message={message} animate={false} onEdit={onEdit} />
      </Suspense>
    </MotionMessageScrollerItem>
  )
})

type MarkerRowProps = {
  id: string
  marker: NiniDataParts['marker']
  /** True only for a marker inserted during this mount session. */
  entrance: boolean
}

const MarkerRow = memo(
  function MarkerRow({ id, marker, entrance }: MarkerRowProps) {
    // Signature moment 27: a new marker fades in once; historical markers stay
    // still (initial={false}) and never animate on load or scroll.
    return (
      <MotionMessageScrollerItem
        messageId={id}
        className="[content-visibility:visible]!"
        variants={presets.fadeSwap}
        initial={entrance ? 'initial' : false}
        animate="animate"
      >
        <Suspense fallback={null}>
          <ThreadMarker marker={marker} />
        </Suspense>
      </MotionMessageScrollerItem>
    )
  },
  (previous, next) =>
    previous.id === next.id &&
    previous.marker.kind === next.marker.kind &&
    previous.marker.text === next.marker.text &&
    previous.entrance === next.entrance,
)

type BridgeRowProps = {
  kind: FeedbackBridgeKind
}

/**
 * Transient re-explain bridge label (Task 4.4): fades/rises in once above the
 * follow-up explanation and fades out when the new reply completes. Reduced
 * motion keeps the fade only; it is never a persisted thread marker.
 */
function BridgeRow({ kind }: BridgeRowProps) {
  const { reduced } = useMotionPrefs()
  return (
    <MotionMessageScrollerItem
      messageId={`feedback-bridge-${kind}`}
      className="[content-visibility:visible]!"
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
      transition={
        reduced
          ? { duration: duration.fast, ease: ease.out }
          : { duration: duration.base, ease: ease.out }
      }
    >
      <FeedbackBridge kind={kind} />
    </MotionMessageScrollerItem>
  )
}

type AssistantGroupRowProps = {
  messages: NiniUIMessage[]
  personaFor: (id: string) => PersonaConfig
  streaming: boolean
  isLastMessage: boolean
  /** True only for turns created after this thread mounted (never history). */
  animate: boolean
  /** Newest assistant turn completed during this session: stamps pop in. */
  feedbackAnimateIn: boolean
  /** Newest assistant turn completed during this session: memory notes slide in. */
  memoryAnimateIn: boolean
  /** Newest assistant turn completed during this session: its meme pops in. */
  memeAnimateIn: boolean
  reduced: boolean
  feedbackDisabled: boolean
  error: unknown
  masteryCue?: ReactNode
  onRegenerate?: (messageId: string) => void
  onFeedback?: (messageId: string, feedback: Feedback) => void
  onRewind?: (messageId: string) => void
  onMemoryForgotten?: (messageId: string, memoryId: string) => void
}

const AssistantGroupRow = memo(
  function AssistantGroupRow({
    messages,
    personaFor,
    streaming,
    isLastMessage,
    animate,
    feedbackAnimateIn,
    memoryAnimateIn,
    memeAnimateIn,
    reduced,
    feedbackDisabled,
    error,
    masteryCue,
    onRegenerate,
    onFeedback,
    onRewind,
    onMemoryForgotten,
  }: AssistantGroupRowProps) {
    const latest = messages[messages.length - 1]
    const latestInterrupted = latest?.metadata?.interrupted === true
    // The sheet settles once on mount (opacity + 6px rise, reduced: instant).
    // `initial` only applies when the row mounts, so streamed tokens never
    // replay it and historical rows (initialIds) stay still on load/scroll.
    return (
      <MotionMessageScrollerItem
        messageId={latest?.id ?? messages[0]?.id}
        data-interrupted={latestInterrupted ? 'true' : undefined}
        className="[content-visibility:visible]!"
        variants={presets.listItem}
        initial={animate && !reduced ? 'hidden' : false}
        animate="visible"
      >
        <Suspense fallback={<AssistantTurnFallback />}>
          <MessageGroup>
            {messages.map((message, index) => {
            const isLastInGroup = index === messages.length - 1
            const canRewind = onRewind !== undefined && (!isLastMessage || !isLastInGroup)
            return (
              <AssistantTurn
                key={message.id}
                message={message}
                persona={personaFor(message.metadata?.personaId ?? DEFAULT_PERSONA_ID)}
                streaming={streaming && isLastInGroup}
                showAvatar={isLastInGroup}
                onRegenerate={onRegenerate}
                onFeedback={onFeedback}
                feedbackDisabled={feedbackDisabled && isLastInGroup}
                feedbackAnimateIn={feedbackAnimateIn && isLastInGroup}
                memoryAnimateIn={memoryAnimateIn && isLastInGroup}
                memeAnimateIn={memeAnimateIn && isLastInGroup}
                masteryCue={isLastInGroup ? masteryCue : undefined}
                onRewind={canRewind ? onRewind : undefined}
                onMemoryForgotten={onMemoryForgotten}
                error={
                  isLastInGroup &&
                  isLastMessage &&
                  message.metadata?.interrupted === true
                    ? error
                    : undefined
                }
              />
            )
            })}
          </MessageGroup>
        </Suspense>
      </MotionMessageScrollerItem>
    )
  },
  (previous, next) =>
    previous.personaFor === next.personaFor &&
    previous.streaming === next.streaming &&
    previous.isLastMessage === next.isLastMessage &&
    previous.animate === next.animate &&
    previous.feedbackAnimateIn === next.feedbackAnimateIn &&
    previous.memoryAnimateIn === next.memoryAnimateIn &&
    previous.memeAnimateIn === next.memeAnimateIn &&
    previous.reduced === next.reduced &&
    previous.feedbackDisabled === next.feedbackDisabled &&
    previous.error === next.error &&
    previous.masteryCue === next.masteryCue &&
    previous.onRegenerate === next.onRegenerate &&
    previous.onFeedback === next.onFeedback &&
    previous.onRewind === next.onRewind &&
    previous.onMemoryForgotten === next.onMemoryForgotten &&
    sameMessageObjects(previous.messages, next.messages),
)

export function MessageList({
  messages,
  busy = false,
  pendingPersonaId,
  error,
  onRegenerate,
  onFeedback,
  onEditMessage,
  onRewind,
  onMemoryForgotten,
  suggestionsSlot,
  masteryCueSlot,
  learnProbeSlot,
  bridge = null,
  scrollMargin = 0,
  empty,
  trailing,
  className,
}: MessageListProps) {
  const { reduced } = useMotionPrefs()
  const showReasoning = useSettings((state) => state.showReasoning)
  const { get: getPersona } = usePersonas()
  const rows = useMemo(() => buildRows(messages), [messages])
  // Latest assistant row (for gating the stamp entrance) and latest user row
  // (the auto-sent follow-up ask: the bridge label renders right below it).
  const lastAssistantRowIndex = useMemo(() => {
    for (let index = rows.length - 1; index >= 0; index -= 1) {
      if (rows[index]?.kind === 'assistant') return index
    }
    return -1
  }, [rows])
  const lastUserRowIndex = useMemo(() => {
    for (let index = rows.length - 1; index >= 0; index -= 1) {
      if (rows[index]?.kind === 'user') return index
    }
    return -1
  }, [rows])

  // Ids present at mount are history: they do not slap in and do not vibrate.
  const [initialIds] = useState<Set<string>>(
    () => new Set(messages.map((message) => message.id)),
  )
  const hapticIdRef = useRef<string | null>(null)

  const lastMessage = messages.at(-1)
  const lastMessageId = lastMessage?.id
  // AssistantTurn already renders its own streaming thought line when
  // reasoning details are on; the pending row only fills the gap before any
  // assistant row exists (or when those details are hidden).
  const showPending =
    busy &&
    (lastMessage === undefined ||
      lastMessage.role === 'user' ||
      (!showReasoning && !hasVisibleAssistantContent(lastMessage)))

  // --- Transcript scroll controller -----------------------------------------
  // Reading flow: open a reply at its first line, keep a newly streamed reply
  // pinned to the top once it outgrows the viewport (never chasing the bottom),
  // and still let the learner scroll freely at any moment. The primitive stays
  // for layout, visibility and the jump-to-latest button; bottom-following
  // `autoScroll` is intentionally not enabled.
  const latestAssistantRowId =
    lastAssistantRowIndex >= 0 && rows[lastAssistantRowIndex]?.kind === 'assistant'
      ? (() => {
          const assistantRow = rows[lastAssistantRowIndex]
          if (assistantRow?.kind !== 'assistant') return null
          return assistantRow.messages.at(-1)?.id ?? null
        })()
      : null
  const latestUserRowId =
    lastUserRowIndex >= 0 && rows[lastUserRowIndex]?.kind === 'user'
      ? (() => {
          const userRow = rows[lastUserRowIndex]
          return userRow?.kind === 'user' ? userRow.message.id : null
        })()
      : null
  const latestAssistantRowIdRef = useRef(latestAssistantRowId)
  const latestUserRowIdRef = useRef(latestUserRowId)
  const busyRef = useRef(busy)
  useLayoutEffect(() => {
    latestAssistantRowIdRef.current = latestAssistantRowId
    latestUserRowIdRef.current = latestUserRowId
    busyRef.current = busy
  }, [latestAssistantRowId, latestUserRowId, busy])
  const viewportElRef = useRef<HTMLDivElement | null>(null)
  const contentElRef = useRef<HTMLDivElement | null>(null)
  const viewportRefCallback = useCallback((node: HTMLDivElement | null) => {
    viewportElRef.current = node
  }, [])
  const contentRefCallback = useCallback((node: HTMLDivElement | null) => {
    contentElRef.current = node
  }, [])
  const initialScrollPendingRef = useRef(true)
  const initialScrollInitialisedRef = useRef(false)
  const seenUserIdRef = useRef<string | null>(null)
  const seenAssistantIdRef = useRef<string | null>(null)
  /** Assistant row currently pinned to the viewport top while streaming. */
  const pinnedResponseIdRef = useRef<string | null>(null)
  /** Set after an explicit jump to latest during a stream: follow new lines. */
  const followBottomRef = useRef(false)
  /** Last scrollTop written by this controller, so its own scroll events are ignored. */
  const expectedScrollTopRef = useRef<number | null>(null)
  const prevShowPendingRef = useRef(false)
  const responseInset = 16 + scrollMargin

  const findScrollRow = useCallback((id: string | null): HTMLElement | null => {
    const viewport = viewportElRef.current
    if (!viewport || !id) return null
    const rows = viewport.querySelectorAll<HTMLElement>('[data-slot="message-scroller-item"]')
    for (const row of rows) {
      if (row.dataset.messageId === id) return row
    }
    return null
  }, [])

  const hasPendingFallback = useCallback(() => {
    const viewport = viewportElRef.current
    if (!viewport) return false
    return (
      viewport.querySelector(
        '[data-slot="assistant-turn-fallback"], [data-slot="user-turn-fallback"]',
      ) !== null
    )
  }, [])

  const setScrollTop = useCallback((target: number) => {
    const viewport = viewportElRef.current
    if (!viewport) return
    viewport.scrollTop = target
    expectedScrollTopRef.current = viewport.scrollTop
  }, [])

  /**
   * Scrolls a row's top edge to the viewport's top inset. When the row is
   * shorter than the viewport the browser clamps to the transcript end, so the
   * whole reply stays visible; once it outgrows the viewport it locks to the
   * first line.
   */
  const scrollRowToTop = useCallback(
    (id: string | null): boolean => {
      const viewport = viewportElRef.current
      const row = findScrollRow(id)
      if (!viewport || !row || viewport.clientHeight === 0) return false
      if (row.offsetHeight <= 0) return false
      // `offsetTop` ignores the row's entrance transform, so an animating
      // reply lands on its true first line instead of a shifted one.
      const rowTop =
        row.offsetParent === viewport
          ? row.offsetTop
          : row.getBoundingClientRect().top -
            viewport.getBoundingClientRect().top +
            viewport.scrollTop
      setScrollTop(Math.max(0, rowTop - responseInset))
      return true
    },
    [findScrollRow, responseInset, setScrollTop],
  )

  const scrollToBottom = useCallback(() => {
    const viewport = viewportElRef.current
    if (!viewport) return
    setScrollTop(viewport.scrollHeight)
  }, [setScrollTop])

  const pinResponseToTop = useCallback(() => {
    const id = pinnedResponseIdRef.current
    if (!id) return
    scrollRowToTop(id)
  }, [scrollRowToTop])

  const applyInitialScroll = useCallback(() => {
    const viewport = viewportElRef.current
    if (!viewport || viewport.clientHeight === 0) return
    const assistantId = latestAssistantRowIdRef.current
    if (assistantId) {
      scrollRowToTop(assistantId)
      return
    }
    const userId = latestUserRowIdRef.current
    if (userId && findScrollRow(userId)) scrollToBottom()
  }, [findScrollRow, scrollRowToTop, scrollToBottom])

  // A ResizeObserver keeps the initial position stable through lazy row chunks
  // and keeps a streaming reply pinned to its top as its content grows.
  useLayoutEffect(() => {
    const viewport = viewportElRef.current
    const content = contentElRef.current
    if (!viewport || !content) return
    const releaseScroll = () => {
      initialScrollPendingRef.current = false
      pinnedResponseIdRef.current = null
      followBottomRef.current = false
    }
    const onScroll = () => {
      const current = viewport.scrollTop
      const expected = expectedScrollTopRef.current
      if (expected !== null && Math.abs(current - expected) <= 2) return
      expectedScrollTopRef.current = current
      initialScrollPendingRef.current = false
      pinnedResponseIdRef.current = null
      // An explicit "jump to latest" keeps following the stream; manual
      // scrolling clears `followBottomRef` through the intent listeners.
    }
    const frame = viewport.closest('[data-slot="message-scroller"]')
    const onFrameClick = (event: Event) => {
      const target = event.target
      if (!(target instanceof Element) || !target.closest('[data-jump-to-latest]')) {
        return
      }
      initialScrollPendingRef.current = false
      pinnedResponseIdRef.current = null
      followBottomRef.current = true
    }
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            if (initialScrollPendingRef.current) {
              applyInitialScroll()
              return
            }
            if (pinnedResponseIdRef.current && busyRef.current) pinResponseToTop()
            else if (followBottomRef.current) scrollToBottom()
          })
    observer?.observe(content)
    observer?.observe(viewport)
    viewport.addEventListener('wheel', releaseScroll, { passive: true })
    viewport.addEventListener('touchstart', releaseScroll, { passive: true })
    viewport.addEventListener('pointerdown', releaseScroll, { passive: true })
    viewport.addEventListener('keydown', releaseScroll)
    viewport.addEventListener('scroll', onScroll, { passive: true })
    frame?.addEventListener('click', onFrameClick)
    let settleTimer = 0
    const settleInitialScroll = () => {
      if (!initialScrollPendingRef.current) return
      // Keep waiting while a lazy turn is still showing its fallback, so a slow
      // chunk still lands the saved reply on its first line.
      if (hasPendingFallback()) {
        settleTimer = window.setTimeout(settleInitialScroll, 150)
        return
      }
      initialScrollPendingRef.current = false
    }
    settleTimer = window.setTimeout(settleInitialScroll, 800)
    return () => {
      observer?.disconnect()
      viewport.removeEventListener('wheel', releaseScroll)
      viewport.removeEventListener('touchstart', releaseScroll)
      viewport.removeEventListener('pointerdown', releaseScroll)
      viewport.removeEventListener('keydown', releaseScroll)
      viewport.removeEventListener('scroll', onScroll)
      frame?.removeEventListener('click', onFrameClick)
      window.clearTimeout(settleTimer)
    }
  }, [
    applyInitialScroll,
    hasPendingFallback,
    pinResponseToTop,
    scrollToBottom,
  ])

  useLayoutEffect(() => {
    const viewport = viewportElRef.current
    if (!viewport) return
    if (!initialScrollInitialisedRef.current) {
      initialScrollInitialisedRef.current = true
      seenUserIdRef.current = latestUserRowId
      seenAssistantIdRef.current = latestAssistantRowId
      prevShowPendingRef.current = showPending
      if (messages.length > 0) applyInitialScroll()
      return
    }
    if (latestUserRowId !== seenUserIdRef.current) {
      seenUserIdRef.current = latestUserRowId
      if (latestUserRowId && !initialIds.has(latestUserRowId)) {
        initialScrollPendingRef.current = false
        pinnedResponseIdRef.current = null
        followBottomRef.current = busyRef.current
        scrollToBottom()
      }
    }
    if (latestAssistantRowId !== seenAssistantIdRef.current) {
      seenAssistantIdRef.current = latestAssistantRowId
      if (latestAssistantRowId && !initialIds.has(latestAssistantRowId)) {
        initialScrollPendingRef.current = false
        followBottomRef.current = false
        pinnedResponseIdRef.current = busyRef.current ? latestAssistantRowId : null
        scrollRowToTop(latestAssistantRowId)
      }
    }
    if (
      showPending &&
      !prevShowPendingRef.current &&
      pinnedResponseIdRef.current === null
    ) {
      followBottomRef.current = busyRef.current
      scrollToBottom()
    }
    prevShowPendingRef.current = showPending
  }, [
    messages,
    latestAssistantRowId,
    latestUserRowId,
    showPending,
    initialIds,
    applyInitialScroll,
    scrollRowToTop,
    scrollToBottom,
  ])

  // Only a marker inserted during this mount session announces, once, through
  // one persistent polite live region. Historical markers (initialIds) stay
  // silent and no marker row carries role="status" itself.
  const [markerAnnouncement, setMarkerAnnouncement] = useState('')
  const markerAnnounceTimerRef = useRef<number | null>(null)
  const announcedMarkersRef = useRef<Set<string> | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    let stored = announcedMarkersRef.current
    if (stored === null) {
      stored = new Set(initialIds)
      announcedMarkersRef.current = stored
    }
    const announced: Set<string> = stored
    const fresh = rows.filter(
      (row): row is Extract<Row, { kind: 'marker' }> =>
        row.kind === 'marker' && !announced.has(row.id),
    )
    if (fresh.length === 0) return
    for (const row of fresh) announced.add(row.id)
    const text = fresh
      .map((row) => row.marker.text.trim())
      .filter((value) => value.length > 0)
      .join(' ')
    if (!text) return
    setMarkerAnnouncement('')
    if (markerAnnounceTimerRef.current !== null) {
      window.clearTimeout(markerAnnounceTimerRef.current)
    }
    markerAnnounceTimerRef.current = window.setTimeout(() => {
      markerAnnounceTimerRef.current = null
      if (mountedRef.current) setMarkerAnnouncement(text)
    }, 60)
  }, [rows, initialIds])

  useEffect(() => {
    const latest = messages.at(-1)
    if (!latest || latest.role !== 'user') return
    if (initialIds.has(latest.id)) return
    if (hapticIdRef.current === latest.id) return
    hapticIdRef.current = latest.id
    haptic('tap')
  }, [messages, initialIds])


  return (
    <MessageScrollerProvider
      defaultScrollPosition="start"
      scrollMargin={scrollMargin}
    >
      <MessageScroller
        className={cn('min-h-0 min-w-0 data-pending-scroll:opacity-0', className)}
      >
        <MessageScrollerViewport
          ref={viewportRefCallback}
          aria-label={copy.chat.transcriptLabel}
          className="scroll-fade-none"
        >
          <MessageScrollerContent
            ref={contentRefCallback}
            aria-busy={busy}
            data-transcript-busy={busy ? 'true' : undefined}
            className="mx-auto w-full max-w-(--chat-width) gap-6 px-4 py-4 sm:px-6"
          >
            <span
              data-slot="thread-marker-status"
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="sr-only"
            >
              {markerAnnouncement}
            </span>
            {messages.length === 0 && empty ? (
              <MessageScrollerItem className="flex flex-1 flex-col [content-visibility:visible]!">
                {empty}
              </MessageScrollerItem>
            ) : null}

            {rows.map((row, rowIndex) => {
              if (row.kind === 'user') {
                const isLastUserRow = rowIndex === lastUserRowIndex
                return (
                  <Fragment key={row.message.id}>
                    <UserRow
                      message={row.message}
                      animate={!initialIds.has(row.message.id)}
                      reduced={reduced}
                      onEdit={onEditMessage}
                    />
                    {isLastUserRow ? (
                      <AnimatePresence initial={false}>
                        {bridge !== null ? (
                          <BridgeRow key={bridge} kind={bridge} />
                        ) : null}
                      </AnimatePresence>
                    ) : null}
                  </Fragment>
                )
              }

              if (row.kind === 'marker') {
                return (
                  <MarkerRow
                    key={row.id}
                    id={row.id}
                    marker={row.marker}
                    entrance={!initialIds.has(row.id)}
                  />
                )
              }

              const latestInRow = row.messages[row.messages.length - 1]
              const isLastMessage =
                latestInRow !== undefined && latestInRow.id === lastMessageId
              const rowAnimate = row.messages.some(
                (message) => !initialIds.has(message.id),
              )
              return (
                <AssistantGroupRow
                  key={row.messages[0]?.id ?? latestInRow?.id}
                  messages={row.messages}
                  personaFor={getPersona}
                  streaming={busy && isLastMessage}
                  isLastMessage={isLastMessage}
                  animate={rowAnimate}
                  feedbackAnimateIn={
                    rowAnimate && rowIndex === lastAssistantRowIndex
                  }
                  memoryAnimateIn={
                    rowAnimate && rowIndex === lastAssistantRowIndex
                  }
                  memeAnimateIn={rowAnimate && rowIndex === lastAssistantRowIndex}
                  reduced={reduced}
                  feedbackDisabled={busy && isLastMessage}
                  error={isLastMessage ? error : undefined}
                  masteryCue={
                    rowIndex === lastAssistantRowIndex ? masteryCueSlot : undefined
                  }
                  onRegenerate={onRegenerate}
                  onFeedback={onFeedback}
                  onRewind={onRewind}
                  onMemoryForgotten={onMemoryForgotten}
                />
              )
            })}

            {showPending ? (
              <MessageScrollerItem
                messageId="pending-turn"
                className="[content-visibility:visible]!"
              >
                <MessageGroup>
                  <PendingTurn
                    persona={getPersona(pendingPersonaId ?? DEFAULT_PERSONA_ID)}
                  />
                </MessageGroup>
              </MessageScrollerItem>
            ) : null}

            {suggestionsSlot ? (
              <MessageScrollerItem
                messageId="suggestions-slot"
                className="[content-visibility:visible]!"
              >
                {suggestionsSlot}
              </MessageScrollerItem>
            ) : null}

            {learnProbeSlot ? (
              <MessageScrollerItem
                messageId="learn-probe-slot"
                className="[content-visibility:visible]!"
              >
                {learnProbeSlot}
              </MessageScrollerItem>
            ) : null}

            {trailing ? (
              <MessageScrollerItem
                messageId="trailing-turn"
                className="[content-visibility:visible]!"
              >
                {trailing}
              </MessageScrollerItem>
            ) : null}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        {/* Edge fades sit above the viewport and below the jump tab. Their
            opacity follows the frame's mirrored `data-scrollable` attribute
            (CSS only, no listeners or layout reads), so each fade shows only
            when the transcript can scroll in that direction. */}
        <div
          aria-hidden="true"
          data-slot="chat-scroll-fade"
          data-edge="top"
          className="pointer-events-none absolute inset-x-0 top-0 h-6 bg-linear-to-b from-background to-background/0"
        />
        <div
          aria-hidden="true"
          data-slot="chat-scroll-fade"
          data-edge="bottom"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-linear-to-t from-background to-background/0"
        />
        <MessageScrollerButton
          size="sm"
          variant="tab"
          behavior={reduced ? 'auto' : 'smooth'}
          aria-label={copy.chat.jumpToLatestAria}
          data-jump-to-latest="true"
          className="h-auto min-h-11 max-w-[calc(100%-2rem)] gap-1.5 rounded-md border-2 border-foreground/80 bg-sticky px-3 font-hand text-sm font-bold text-foreground shadow-ink hover:bg-sticky hover:text-foreground"
        >
          <ArrowDownIcon aria-hidden="true" className="size-4 shrink-0" />
          <span data-slot="jump-to-latest-label" className="min-w-0 truncate">
            {copy.chat.jumpToLatest}
          </span>
        </MessageScrollerButton>
      </MessageScroller>
    </MessageScrollerProvider>
  )
}
