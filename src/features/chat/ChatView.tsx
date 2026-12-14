// src/features/chat/ChatView.tsx — one mounted chat for one thread.
// Owns `useChat<NiniUIMessage>` (throttled rendering), send/stop wiring and
// Dexie persistence. Task 5.2 swaps MinimalTranscript for MessageList;
// Task 5.3 swaps MinimalComposer for the Prompt Input composer.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { useChat } from '@ai-sdk/react'
import { ArrowUpIcon, SquareIcon } from 'lucide-react'
import { nanoid } from 'nanoid'
import type { ChatIntent, NiniUIMessage } from '@shared/types'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Badge } from '@/components/ui/badge'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from '@/components/ui/input-group'
import { Message, MessageContent } from '@/components/ui/message'
import { RuledSheet } from '@/components/brand/RuledSheet'
import { copy, pickLine } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'
import { useSettings } from '@/stores/settings'
import { createChatTransport } from './transport'
import { persistTurnFinish, persistUserSend } from './persist'

export type ChatViewProps = {
  threadId: string
  initialMessages: NiniUIMessage[]
  /**
   * Called before the first send on a draft (`/`) chat: ChatRoute creates the
   * thread with this id, then replaces the URL with `/c/<id>` without remounting.
   */
  onEnsureThread?: () => Promise<void>
}

const THROTTLE_MS = 50

function messageText(message: NiniUIMessage): string {
  const texts: string[] = []
  for (const part of message.parts) {
    if (part.type === 'text') texts.push(part.text)
  }
  return texts.join('\n')
}

function hasReasoning(message: NiniUIMessage): boolean {
  return message.parts.some((part) => part.type === 'reasoning' && part.text.trim().length > 0)
}

function reasoningRunning(message: NiniUIMessage): boolean {
  return message.parts.some((part) => part.type === 'reasoning' && part.state === 'streaming')
}

function chatErrorMessage(error: unknown): string {
  if (!error || typeof error !== 'object') return copy.errors.generic
  const record = error as { message?: unknown; code?: unknown }
  const message = typeof record.message === 'string' ? record.message : ''

  if (message.length > 0) {
    try {
      const parsed: unknown = JSON.parse(message)
      if (parsed && typeof parsed === 'object' && 'error' in parsed) {
        const inner = (parsed as { error?: { message?: unknown } }).error
        if (inner && typeof inner.message === 'string' && inner.message.length > 0) {
          return inner.message
        }
      }
    } catch {
      // Not a JSON ApiErrorBody; stream errors are already Hinglish text.
    }
    if (!/failed to fetch|networkerror|load failed/i.test(message)) return message
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) return copy.errors.offline
  if (typeof record.code === 'string') {
    if (record.code === 'RATE_LIMITED') return copy.errors.rateLimit
    if (record.code === 'UPSTREAM_ERROR') return copy.errors.upstream
    if (record.code === 'UPSTREAM_TIMEOUT') return copy.errors.timeout
    if (record.code === 'PAYLOAD_TOO_LARGE') return copy.errors.requestTooLarge
  }
  return copy.errors.generic
}

function MinimalTurn({
  message,
  streaming,
}: {
  message: NiniUIMessage
  streaming: boolean
}) {
  const text = messageText(message)

  if (message.role === 'user') {
    if (!text) return null
    return (
      <Message
        align="end"
        className="min-w-0"
        data-role="user"
        data-message-id={message.id}
      >
        <MessageContent>
          <Bubble align="end" variant="sticky">
            <BubbleContent className="whitespace-pre-wrap">{text}</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    )
  }

  if (message.role !== 'assistant') return null

  const interrupted = message.metadata?.interrupted === true
  const reasoning = hasReasoning(message)
  const thinking = reasoningRunning(message) || (streaming && !text)
  if (!text && !thinking && !interrupted) return null

  const reasoningSeconds = Math.max(1, Math.round((message.metadata?.reasoningMs ?? 0) / 1000))
  const reasoningLabel =
    reasoning && !thinking
      ? pickLine(copy.thinking.done, message.id, { s: String(reasoningSeconds) })
      : copy.chat.thinking

  return (
    <Message
      className="min-w-0"
      data-role="assistant"
      data-message-id={message.id}
      data-interrupted={interrupted ? 'true' : undefined}
    >
      <RuledSheet className="min-w-0 gap-2">
        {thinking || reasoning ? (
          <p
            role={thinking ? 'status' : undefined}
            className={
              thinking
                ? 'shimmer font-hand text-sm text-muted-foreground'
                : 'font-hand text-sm text-muted-foreground'
            }
          >
            {reasoningLabel}
          </p>
        ) : null}
        {text ? (
          <p className="min-w-0 text-[length:var(--message-size)] leading-relaxed whitespace-pre-wrap wrap-break-word">
            {text}
          </p>
        ) : null}
        {interrupted ? <Badge variant="hand">{copy.chat.interrupted}</Badge> : null}
      </RuledSheet>
    </Message>
  )
}

export function ChatView({ threadId, initialMessages, onEnsureThread }: ChatViewProps) {
  const transport = useMemo(() => createChatTransport(), [])
  const isMobile = useIsMobile()
  const enterToSend = useSettings((state) => state.enterToSend)
  const [draft, setDraft] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const messagesRef = useRef<NiniUIMessage[]>(initialMessages)
  const persistQueueRef = useRef<Promise<void>>(Promise.resolve())

  const enqueuePersist = useCallback((task: () => Promise<void>): Promise<void> => {
    const next = persistQueueRef.current.then(task, task)
    persistQueueRef.current = next.catch(() => undefined)
    return next
  }, [])

  const { messages, sendMessage, status, error, stop } = useChat<NiniUIMessage>({
    id: threadId,
    messages: initialMessages,
    transport,
    throttle: THROTTLE_MS,
    onData: (_dataPart) => {
      // Seam (Task 7.2): handle data-title, data-suggestions, data-concept,
      // data-threadMemory, data-memoryOps and data-notice parts here.
    },
    onFinish: ({ message, messages: finishedMessages, isAbort, isError }) => {
      messagesRef.current = finishedMessages
      void enqueuePersist(() =>
        persistTurnFinish({
          threadId,
          messages: finishedMessages,
          message,
          isAbort,
          isError,
        }),
      )
    },
  })

  const busy = status === 'submitted' || status === 'streaming'
  const canSend = draft.trim().length > 0 && !busy

  useEffect(() => {
    const element = scrollRef.current
    if (!element) return
    element.scrollTop = element.scrollHeight
  }, [messages])

  const handleSend = async () => {
    const text = draft.trim()
    if (!text || busy) return
    setDraft('')

    const intent: ChatIntent = 'chat'
    const userMessage: NiniUIMessage = {
      id: nanoid(),
      role: 'user',
      parts: [{ type: 'text', text }],
      metadata: { createdAt: Date.now(), intent },
    }

    try {
      await onEnsureThread?.()
    } catch {
      setDraft(text)
      return
    }

    const nextMessages = [...messagesRef.current, userMessage]
    messagesRef.current = nextMessages
    void sendMessage(userMessage, { body: { intent } })
    void enqueuePersist(() => persistUserSend(threadId, nextMessages))
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void handleSend()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) return
    if (isMobile || !enterToSend) return
    event.preventDefault()
    void handleSend()
  }

  return (
    <div data-slot="chat-view" className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        data-slot="chat-transcript"
        role="log"
        aria-label={copy.chat.transcriptLabel}
        className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div className="mx-auto flex w-full max-w-(--chat-width) min-w-0 flex-col gap-4 px-4 py-4 sm:px-6">
          {messages.length === 0 ? (
            <p className="py-10 text-center font-display text-xl leading-snug text-muted-foreground wrap-break-word">
              {pickLine(copy.empty.newChatHeadline, threadId)}
            </p>
          ) : (
            messages.map((message, index) => (
              <MinimalTurn
                key={message.id}
                message={message}
                streaming={busy && index === messages.length - 1}
              />
            ))
          )}
        </div>
      </div>

      {error ? (
        <div className="mx-auto w-full max-w-(--chat-width) shrink-0 px-4 pb-2 sm:px-6">
          <p
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive wrap-break-word"
          >
            {chatErrorMessage(error)}
          </p>
        </div>
      ) : null}

      <div
        data-slot="chat-composer"
        className="shrink-0 border-t border-border px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:px-6"
      >
        <form onSubmit={handleSubmit} className="mx-auto w-full max-w-(--chat-width)">
          <InputGroup>
            <InputGroupTextarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={pickLine(copy.composer.placeholders, threadId)}
              aria-label={copy.chat.composerLabel}
              rows={1}
              className="max-h-[40dvh] min-h-11 overflow-y-auto"
            />
            <InputGroupAddon align="block-end" className="pt-1">
              <InputGroupButton
                type={busy ? 'button' : 'submit'}
                variant="default"
                size="icon-sm"
                aria-label={busy ? copy.chat.stop : copy.chat.send}
                disabled={!busy && !canSend}
                className="ml-auto size-11 rounded-full"
                onClick={
                  busy
                    ? () => {
                        void stop()
                      }
                    : undefined
                }
              >
                {busy ? <SquareIcon /> : <ArrowUpIcon />}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </form>
      </div>
    </div>
  )
}
