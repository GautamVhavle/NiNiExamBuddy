// src/features/chat/MessageList.tsx, the thread (docs/ai-elements.md §4.1).
// AI Elements Chat = MessageScroller*: opens at the last anchor without a flash,
// follows the reply while pinned at the bottom, and shows "jump to latest" when
// the reader scrolls up mid-stream. Completed turns are memoised.
import { Suspense, lazy, memo, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from 'cn'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import type { Feedback, NiniDataParts, NiniUIMessage, PersonaConfig } from '@shared/types'
import { RuledSheet } from '@/components/brand/RuledSheet'
import { Message, MessageAvatar, MessageGroup, MessageHeader } from '@/components/ui/message'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '@/components/ui/message-scroller'
import { copy } from '@/copy'
import { usePersonas } from '@/features/personas/usePersonas'
import { haptic, presets, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'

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
      className="ml-auto h-12 w-2/3 max-w-sm rounded-lg border border-border bg-sticky/50"
    />
  )
}

function AssistantTurnFallback() {
  return (
    <div
      aria-hidden="true"
      className="min-h-24 w-full rounded-lg border border-border bg-paper/60"
    />
  )
}

const THINKING_LABELS: Record<string, readonly string[]> = copy.thinking.labels

function thinkingLabelsFor(personaId: string): readonly string[] {
  return THINKING_LABELS[personaId] ?? THINKING_LABELS[DEFAULT_PERSONA_ID] ?? [copy.chat.thinking]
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

function PendingTurn({ persona }: { persona: PersonaConfig }) {
  const labels = thinkingLabelsFor(persona.id)
  const copyTone = useSettings((state) => state.copyTone)
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (copyTone === 'seedha' || labels.length < 2) return
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % labels.length)
    }, 2800)
    return () => window.clearInterval(timer)
  }, [copyTone, labels])

  const label =
    copyTone === 'seedha'
      ? (labels[0] ?? copy.chat.thinking)
      : (labels[index % labels.length] ?? copy.chat.thinking)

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
      <RuledSheet className="min-w-0 gap-2">
        <MessageHeader className="flex min-w-0 items-center gap-2">
          <span className="font-display text-sm leading-none text-foreground">
            {persona.name}
          </span>
        </MessageHeader>
        <div
          role="status"
          aria-live="polite"
          data-slot="thinking-turn"
          className="flex min-w-0 items-center gap-2 font-hand text-base text-muted-foreground"
        >
          <span className="sr-only">{copy.chat.thinking}</span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={label}
              aria-hidden="true"
              variants={presets.fadeSwap}
              initial="initial"
              animate="animate"
              exit="exit"
              className="min-w-0 wrap-break-word [overflow-wrap:anywhere]"
            >
              {label}
            </motion.span>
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
      scrollAnchor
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
  announce: boolean
}

const MarkerRow = memo(
  function MarkerRow({ id, marker, announce }: MarkerRowProps) {
    return (
      <MessageScrollerItem messageId={id} className="[content-visibility:visible]!">
        <Suspense fallback={null}>
          <ThreadMarker marker={marker} announce={announce} />
        </Suspense>
      </MessageScrollerItem>
    )
  },
  (previous, next) =>
    previous.id === next.id &&
    previous.marker.kind === next.marker.kind &&
    previous.marker.text === next.marker.text &&
    previous.announce === next.announce,
)

type AssistantGroupRowProps = {
  messages: NiniUIMessage[]
  personaFor: (id: string) => PersonaConfig
  streaming: boolean
  isLastMessage: boolean
  feedbackDisabled: boolean
  error: unknown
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
    feedbackDisabled,
    error,
    onRegenerate,
    onFeedback,
    onRewind,
    onMemoryForgotten,
  }: AssistantGroupRowProps) {
    const latest = messages[messages.length - 1]
    return (
      <MessageScrollerItem
        messageId={latest?.id ?? messages[0]?.id}
        className="[content-visibility:visible]!"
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
      </MessageScrollerItem>
    )
  },
  (previous, next) =>
    previous.personaFor === next.personaFor &&
    previous.streaming === next.streaming &&
    previous.isLastMessage === next.isLastMessage &&
    previous.feedbackDisabled === next.feedbackDisabled &&
    previous.error === next.error &&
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
  scrollMargin = 0,
  empty,
  trailing,
  className,
}: MessageListProps) {
  const { reduced } = useMotionPrefs()
  const showReasoning = useSettings((state) => state.showReasoning)
  const { get: getPersona } = usePersonas()
  const rows = useMemo(() => buildRows(messages), [messages])

  // Ids present at mount are history: they do not slap in and do not vibrate.
  const [initialIds] = useState<Set<string>>(
    () => new Set(messages.map((message) => message.id)),
  )
  const hapticIdRef = useRef<string | null>(null)

  useEffect(() => {
    const latest = messages.at(-1)
    if (!latest || latest.role !== 'user') return
    if (initialIds.has(latest.id)) return
    if (hapticIdRef.current === latest.id) return
    hapticIdRef.current = latest.id
    haptic('tap')
  }, [messages, initialIds])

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

  return (
    <MessageScrollerProvider
      autoScroll
      defaultScrollPosition="last-anchor"
      scrollMargin={scrollMargin}
    >
      <MessageScroller
        className={cn('min-h-0 min-w-0 data-pending-scroll:opacity-0', className)}
      >
        <MessageScrollerViewport aria-label={copy.chat.transcriptLabel}>
          <MessageScrollerContent
            aria-busy={busy}
            data-transcript-busy={busy ? 'true' : undefined}
            className="mx-auto w-full max-w-(--chat-width) gap-6 px-4 py-4 sm:px-6"
          >
            {messages.length === 0 && empty ? (
              <MessageScrollerItem className="flex flex-1 flex-col [content-visibility:visible]!">
                {empty}
              </MessageScrollerItem>
            ) : null}

            {rows.map((row) => {
              if (row.kind === 'user') {
                return (
                  <UserRow
                    key={row.message.id}
                    message={row.message}
                    animate={!initialIds.has(row.message.id)}
                    reduced={reduced}
                    onEdit={onEditMessage}
                  />
                )
              }

              if (row.kind === 'marker') {
                return (
                  <MarkerRow
                    key={row.id}
                    id={row.id}
                    marker={row.marker}
                    announce={!initialIds.has(row.id)}
                  />
                )
              }

              const latestInRow = row.messages[row.messages.length - 1]
              const isLastMessage =
                latestInRow !== undefined && latestInRow.id === lastMessageId
              return (
                <AssistantGroupRow
                  key={row.messages[0]?.id ?? latestInRow?.id}
                  messages={row.messages}
                  personaFor={getPersona}
                  streaming={busy && isLastMessage}
                  isLastMessage={isLastMessage}
                  feedbackDisabled={busy && isLastMessage}
                  error={isLastMessage ? error : undefined}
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
        <MessageScrollerButton
          size="sm"
          variant="secondary"
          className="h-auto min-h-11 px-3 font-hand text-sm shadow-soft"
        >
          {copy.chat.jumpToLatest}
        </MessageScrollerButton>
      </MessageScroller>
    </MessageScrollerProvider>
  )
}
