// src/features/chat/MessageList.tsx — the thread (docs/ai-elements.md §4.1).
// AI Elements Chat = MessageScroller*: opens at the last anchor without a flash,
// follows the reply while pinned at the bottom, and shows "jump to latest" when
// the reader scrolls up mid-stream. Completed turns are memoised.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from 'cn'
import type { NiniUIMessage } from '@shared/types'
import { Marker, MarkerContent } from '@/components/ui/marker'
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
import { haptic, presets, useMotionPrefs } from '@/lib/motion'
import { AssistantTurn } from './AssistantTurn'
import { UserTurn } from './UserTurn'

const MotionMessageScrollerItem = motion.create(MessageScrollerItem)

export type MessageListProps = {
  messages: NiniUIMessage[]
  busy?: boolean
  /** Live stream error mapped into the interrupted last turn's inline ErrorTurn. */
  error?: unknown
  onRegenerate?: (messageId: string) => void
  onEditMessage?: (message: NiniUIMessage) => void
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
  | { kind: 'marker'; id: string; text: string }
  | { kind: 'assistant'; personaId: string; messages: NiniUIMessage[] }

function isMarkerOnly(message: NiniUIMessage): boolean {
  return (
    message.parts.length > 0 &&
    message.parts.every((part) => part.type === 'data-marker')
  )
}

function markerText(message: NiniUIMessage): string {
  const texts: string[] = []
  for (const part of message.parts) {
    if (part.type === 'data-marker') {
      const marker: MarkerPart = part
      texts.push(marker.data.text)
    }
  }
  return texts.join(' ')
}

function buildRows(messages: NiniUIMessage[]): Row[] {
  const rows: Row[] = []
  for (const message of messages) {
    if (isMarkerOnly(message)) {
      rows.push({ kind: 'marker', id: message.id, text: markerText(message) })
      continue
    }
    if (message.role === 'user') {
      rows.push({ kind: 'user', message })
      continue
    }
    if (message.role !== 'assistant') continue
    const personaId = message.metadata?.personaId ?? 'nini'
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
  onEditMessage,
  scrollMargin = 0,
  empty,
  trailing,
  className,
}: MessageListProps) {
  const { reduced } = useMotionPrefs()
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
                    <Marker variant="separator" role="status" className="not-typeset">
                      <MarkerContent className="min-w-0 font-hand text-xs text-muted-foreground">
                        {row.text}
                      </MarkerContent>
                    </Marker>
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
                    {row.messages.map((message, index) => (
                      <AssistantTurn
                        key={message.id}
                        message={message}
                        streaming={busy && message.id === lastMessageId}
                        showAvatar={index === row.messages.length - 1}
                        onRegenerate={onRegenerate}
                        error={
                          message.id === lastMessageId &&
                          message.metadata?.interrupted === true
                            ? error
                            : undefined
                        }
                      />
                    ))}
                  </MessageGroup>
                </MessageScrollerItem>
              )
            })}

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
