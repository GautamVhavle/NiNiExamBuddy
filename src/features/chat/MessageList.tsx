// src/features/chat/MessageList.tsx — the thread (docs/ai-elements.md §4.1).
// AI Elements Chat = MessageScroller*: opens at the last anchor without a flash,
// follows the reply while pinned at the bottom, and shows "jump to latest" when
// the reader scrolls up mid-stream. Completed turns are memoised.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from 'cn'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import type { Feedback, NiniDataParts, NiniUIMessage } from '@shared/types'
import { MessageGroup } from '@/components/ui/message'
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
import { AssistantTurn } from './AssistantTurn'
import { ThreadMarker } from './ThreadMarker'
import { UserTurn } from './UserTurn'

const MotionMessageScrollerItem = motion.create(MessageScrollerItem)

export type MessageListProps = {
  messages: NiniUIMessage[]
  busy?: boolean
  /** Live stream error mapped into the interrupted last turn's inline ErrorTurn. */
  error?: unknown
  onRegenerate?: (messageId: string) => void
  /** Teacher-stamp feedback on a completed reply. */
  onFeedback?: (messageId: string, feedback: Feedback) => void
  onEditMessage?: (message: NiniUIMessage) => void
  /** Rewind to an assistant turn (only offered when later messages exist). */
  onRewind?: (messageId: string) => void
  /** *Bhool ja* on a saved memory chip — persist the updated chip state. */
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

export function MessageList({
  messages,
  busy = false,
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
  const { get: getPersona } = usePersonas()
  const rows = useMemo(() => buildRows(messages), [messages])
  const messageOrder = useMemo(
    () => new Map(messages.map((message, index) => [message.id, index])),
    [messages],
  )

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

  const lastMessageId = messages.at(-1)?.id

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
            className="mx-auto w-full max-w-(--chat-width) gap-6 px-4 py-4 sm:px-6"
          >
            {messages.length === 0 && empty ? (
              <MessageScrollerItem className="flex flex-1 flex-col [content-visibility:visible]!">
                {empty}
              </MessageScrollerItem>
            ) : null}

            {rows.map((row) => {
              if (row.kind === 'user') {
                const animate = !initialIds.has(row.message.id)
                return (
                  <MotionMessageScrollerItem
                    key={row.message.id}
                    messageId={row.message.id}
                    scrollAnchor
                    className="[content-visibility:visible]!"
                    variants={presets.slap}
                    initial={animate && !reduced ? 'hidden' : false}
                    animate="visible"
                  >
                    <UserTurn
                      message={row.message}
                      animate={false}
                      onEdit={onEditMessage}
                    />
                  </MotionMessageScrollerItem>
                )
              }

              if (row.kind === 'marker') {
                return (
                  <MessageScrollerItem
                    key={row.id}
                    messageId={row.id}
                    className="[content-visibility:visible]!"
                  >
                    <ThreadMarker marker={row.marker} />
                  </MessageScrollerItem>
                )
              }

              const latestInRow = row.messages[row.messages.length - 1]
              return (
                <MessageScrollerItem
                  key={row.messages[0].id}
                  messageId={latestInRow.id}
                  className="[content-visibility:visible]!"
                >
                  <MessageGroup>
                    {row.messages.map((message, index) => {
                      const order = messageOrder.get(message.id) ?? messages.length - 1
                      const canRewind = onRewind !== undefined && order < messages.length - 1
                      return (
                        <AssistantTurn
                          key={message.id}
                          message={message}
                          persona={getPersona(
                            message.metadata?.personaId ?? DEFAULT_PERSONA_ID,
                          )}
                          streaming={busy && message.id === lastMessageId}
                          showAvatar={index === row.messages.length - 1}
                          onRegenerate={onRegenerate}
                          onFeedback={onFeedback}
                          feedbackDisabled={busy}
                          onRewind={canRewind ? onRewind : undefined}
                          onMemoryForgotten={onMemoryForgotten}
                          error={
                            message.id === lastMessageId &&
                            message.metadata?.interrupted === true
                              ? error
                              : undefined
                          }
                        />
                      )
                    })}
                  </MessageGroup>
                </MessageScrollerItem>
              )
            })}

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
          className="min-h-11 px-3 font-hand text-sm shadow-soft"
        >
          {copy.chat.jumpToLatest}
        </MessageScrollerButton>
      </MessageScroller>
    </MessageScrollerProvider>
  )
}
