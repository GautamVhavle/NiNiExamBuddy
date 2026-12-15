// src/features/chat/ChatView.tsx — one mounted chat for one thread.
// Owns `useChat<NiniUIMessage>` (throttled rendering), send/stop/retry wiring
// and Dexie persistence. Transcript rendering lives in MessageList (Task 5.2),
// the Prompt Input composer in Composer (Task 5.3), the empty state in
// EmptyState and error/interrupted recovery in ErrorTurn.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useChat } from '@ai-sdk/react'
import type { ChatStatus } from 'ai'
import { ChevronDownIcon } from 'lucide-react'
import { nanoid } from 'nanoid'
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '@shared/personas'
import { DEFAULT_TIER, TIERS } from '@shared/tiers'
import type { ChatIntent, NiniUIMessage, TierId } from '@shared/types'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { InputGroupButton } from '@/components/ui/input-group'
import { copy } from '@/copy'
import { updateThread, useThread } from '@/lib/repos/threads'
import { useSettings } from '@/stores/settings'
import { Composer } from './Composer'
import { ChatEmptyState } from './EmptyState'
import { ErrorTurn } from './ErrorTurn'
import { MessageList } from './MessageList'
import {
  finalizeTurnMessages,
  persistTurnFinish,
  persistUserSend,
} from './persist'
import { createChatTransport } from './transport'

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
const TIER_LIST = Object.values(TIERS)

function isTierId(value: unknown): value is TierId {
  return typeof value === 'string' && value in TIERS
}

function isBusyStatus(status: ChatStatus): boolean {
  return status === 'submitted' || status === 'streaming'
}

function messageText(message: NiniUIMessage): string {
  const texts: string[] = []
  for (const part of message.parts) {
    if (part.type === 'text') texts.push(part.text)
  }
  return texts.join('\n')
}

function resolveBuiltInPersona(id: string) {
  return (
    BUILT_IN_PERSONAS.find((persona) => persona.id === id) ??
    BUILT_IN_PERSONAS.find((persona) => persona.id === DEFAULT_PERSONA_ID) ??
    BUILT_IN_PERSONAS[0]
  )
}

// Lightweight Model Selector placeholders until Task 8.1 lands the real
// PersonaPicker / TierPicker (same DropdownMenuRadioGroup structure, so the
// swap is a slot change inside Composer).

function PersonaMenu({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const current = resolveBuiltInPersona(value)
  if (!current) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <InputGroupButton
            size="sm"
            variant="outline"
            className="h-11 max-w-40 gap-1.5 rounded-full px-3"
            aria-label={copy.composer.persona.triggerAria.replace('{name}', current.name)}
          />
        }
      >
        <span aria-hidden="true">{current.emoji}</span>
        <span className="min-w-0 truncate">{current.name}</span>
        <ChevronDownIcon
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="top" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{copy.composer.persona.label}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={current.id}
            onValueChange={(next) => {
              if (typeof next === 'string') onChange(next)
            }}
          >
            {BUILT_IN_PERSONAS.map((persona) => (
              <DropdownMenuRadioItem
                key={persona.id}
                value={persona.id}
                closeOnClick
                className="min-h-11 gap-2"
              >
                <span aria-hidden="true">{persona.emoji}</span>
                <span className="min-w-0 truncate">{persona.name}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function TierMenu({ value, onChange }: { value: TierId; onChange: (tier: TierId) => void }) {
  const current = TIERS[value] ?? TIERS[DEFAULT_TIER]
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <InputGroupButton
            size="sm"
            variant="outline"
            className="h-11 max-w-52 gap-1.5 rounded-full px-3"
            aria-label={copy.composer.tier.triggerAria.replace('{label}', current.label)}
          />
        }
      >
        <Badge variant="secondary" className="px-1.5 text-xs font-bold">
          {current.size}
        </Badge>
        <span className="min-w-0 truncate">{current.label}</span>
        <ChevronDownIcon
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="top" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{copy.composer.tier.label}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={current.id}
            onValueChange={(next) => {
              if (isTierId(next)) onChange(next)
            }}
          >
            {TIER_LIST.map((tier) => (
              <DropdownMenuRadioItem
                key={tier.id}
                value={tier.id}
                closeOnClick
                className="min-h-11 items-start py-2"
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Badge variant="secondary" className="px-1.5 text-xs font-bold">
                      {tier.size}
                    </Badge>
                    <span className="min-w-0 truncate">{tier.label}</span>
                  </span>
                  <span className="min-w-0 text-xs font-normal whitespace-normal text-muted-foreground">
                    {tier.blurb}
                  </span>
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function MobilePickerMenu({
  personaId,
  tierId,
  onPersonaChange,
  onTierChange,
}: {
  personaId: string
  tierId: TierId
  onPersonaChange: (id: string) => void
  onTierChange: (tier: TierId) => void
}) {
  const currentPersona = resolveBuiltInPersona(personaId)
  const currentTier = TIERS[tierId] ?? TIERS[DEFAULT_TIER]
  if (!currentPersona) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <InputGroupButton
            size="sm"
            variant="outline"
            className="h-11 max-w-44 gap-1 rounded-full px-3"
            aria-label={copy.composer.mobilePickerAria
              .replace('{persona}', currentPersona.name)
              .replace('{tier}', currentTier.label)}
          />
        }
      >
        <span aria-hidden="true">{currentPersona.emoji}</span>
        <span className="min-w-0 truncate">{currentPersona.name}</span>
        <span aria-hidden="true" className="text-muted-foreground">
          ·
        </span>
        <span className="font-mono text-xs font-bold">{currentTier.size}</span>
        <ChevronDownIcon
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="top" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{copy.composer.persona.label}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={currentPersona.id}
            onValueChange={(next) => {
              if (typeof next === 'string') onPersonaChange(next)
            }}
          >
            {BUILT_IN_PERSONAS.map((persona) => (
              <DropdownMenuRadioItem
                key={persona.id}
                value={persona.id}
                closeOnClick
                className="min-h-11 gap-2"
              >
                <span aria-hidden="true">{persona.emoji}</span>
                <span className="min-w-0 truncate">{persona.name}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>{copy.composer.tier.label}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={currentTier.id}
            onValueChange={(next) => {
              if (isTierId(next)) onTierChange(next)
            }}
          >
            {TIER_LIST.map((tier) => (
              <DropdownMenuRadioItem
                key={tier.id}
                value={tier.id}
                closeOnClick
                className="min-h-11 gap-2"
              >
                <Badge variant="secondary" className="px-1.5 text-xs font-bold">
                  {tier.size}
                </Badge>
                <span className="min-w-0 truncate">{tier.label}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ChatView({ threadId, initialMessages, onEnsureThread }: ChatViewProps) {
  const transport = useMemo(() => createChatTransport(), [])
  const liveThread = useThread(threadId)
  const defaultPersonaId = useSettings((state) => state.defaultPersonaId)
  const defaultTier = useSettings((state) => state.defaultTier)

  const [editPrefill, setEditPrefill] = useState<{ text: string; nonce: number } | null>(null)
  const [preparingThread, setPreparingThread] = useState(false)
  const messagesRef = useRef<NiniUIMessage[]>(initialMessages)
  const persistQueueRef = useRef<Promise<void>>(Promise.resolve())
  const setMessagesRef = useRef<((next: NiniUIMessage[]) => void) | null>(null)
  const sendInFlightRef = useRef(false)
  const mountedRef = useRef(true)

  const enqueuePersist = useCallback((task: () => Promise<void>): Promise<void> => {
    const next = persistQueueRef.current.then(task, task)
    persistQueueRef.current = next.catch(() => undefined)
    return next
  }, [])

  const { messages, sendMessage, regenerate, status, error, stop, clearError, setMessages } =
    useChat<NiniUIMessage>({
      id: threadId,
      messages: initialMessages,
      transport,
      throttle: THROTTLE_MS,
      onData: (_dataPart) => {
        // Seam (Task 7.2): handle data-title, data-suggestions, data-concept,
        // data-threadMemory, data-memoryOps and data-notice parts here.
      },
      onFinish: ({ message, messages: finishedMessages, isAbort, isError }) => {
        const finalMessages = finalizeTurnMessages({
          messages: finishedMessages,
          message,
          isAbort,
          isError,
        })
        messagesRef.current = finalMessages
        // Stamp interrupted in live state too, so Stop/stream errors render the
        // inline ErrorTurn + *Phir se try kar* without needing a reload.
        if (isAbort || isError) setMessagesRef.current?.(finalMessages)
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

  const statusRef = useRef(status)
  statusRef.current = status

  useEffect(() => {
    setMessagesRef.current = setMessages
  }, [setMessages])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const streaming = isBusyStatus(status)
  const busy = streaming || preparingThread

  const personaId = liveThread?.personaId ?? defaultPersonaId
  const tierId = liveThread?.tier ?? defaultTier

  const handlePersonaChange = useCallback(
    (nextId: string) => {
      if (liveThread) {
        void updateThread(threadId, { personaId: nextId })
      } else {
        useSettings.getState().set({ defaultPersonaId: nextId })
      }
    },
    [liveThread, threadId],
  )

  const handleTierChange = useCallback(
    (nextTier: TierId) => {
      if (liveThread) {
        void updateThread(threadId, { tier: nextTier })
      } else {
        useSettings.getState().set({ defaultTier: nextTier })
      }
    },
    [liveThread, threadId],
  )

  const handleSend = useCallback(
    async (rawText: string): Promise<void> => {
      const text = rawText.trim()
      if (!text || sendInFlightRef.current || isBusyStatus(statusRef.current)) return
      // Synchronous guard: the composer stays mounted and `status` stays
      // `ready` while `onEnsureThread` runs, so a double Enter / double tap
      // must be dropped here, not re-checked after the await.
      sendInFlightRef.current = true

      const intent: ChatIntent = 'chat'
      const userMessage: NiniUIMessage = {
        id: nanoid(),
        role: 'user',
        parts: [{ type: 'text', text }],
        metadata: { createdAt: Date.now(), intent },
      }

      const needsThread = onEnsureThread !== undefined
      if (needsThread) setPreparingThread(true)
      try {
        if (onEnsureThread) {
          await onEnsureThread()
        }
        if (!mountedRef.current) return
        if (isBusyStatus(statusRef.current)) return

        const nextMessages = [...messagesRef.current, userMessage]
        messagesRef.current = nextMessages
        setEditPrefill(null)
        void sendMessage(userMessage, { body: { intent } })
        // useChat flips its internal status synchronously inside sendMessage;
        // mirror it here so a re-entrant call before React re-renders is blocked.
        statusRef.current = 'submitted'
        void enqueuePersist(() => persistUserSend(threadId, nextMessages))
      } finally {
        if (needsThread && mountedRef.current) setPreparingThread(false)
        sendInFlightRef.current = false
      }
    },
    [enqueuePersist, onEnsureThread, sendMessage, threadId],
  )

  const handleStarter = useCallback(
    (text: string) => {
      void handleSend(text).catch(() => undefined)
    },
    [handleSend],
  )

  const handleRegenerate = useCallback(
    (messageId: string) => {
      if (sendInFlightRef.current || isBusyStatus(statusRef.current)) return
      clearError()
      void regenerate({ messageId })
    },
    [clearError, regenerate],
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

  const lastMessage = messages.at(-1)
  const hasInterruptedTurn =
    lastMessage?.role === 'assistant' && lastMessage.metadata?.interrupted === true
  const trailingError =
    error && status === 'error' && !hasInterruptedTurn ? (
      <ErrorTurn error={error} onRetry={handleRetryError} />
    ) : null

  return (
    <div data-slot="chat-view" className="flex min-h-0 min-w-0 flex-1 flex-col">
      <MessageList
        messages={messages}
        busy={streaming}
        onRegenerate={handleRegenerate}
        onEditMessage={handleEditMessage}
        empty={
          <ChatEmptyState
            className="flex-1 justify-center"
            stateKey={threadId}
            currentThreadId={threadId}
            onStarter={handleStarter}
            startersDisabled={busy}
          />
        }
        trailing={trailingError}
        className="min-h-0 flex-1"
      />

      <div
        data-slot="chat-composer"
        className="relative z-composer shrink-0 border-t border-border px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:px-6"
      >
        <Composer
          className="mx-auto w-full max-w-(--chat-width)"
          onSend={handleSend}
          status={status}
          submitting={preparingThread}
          onStop={handleStop}
          personaSlot={<PersonaMenu value={personaId} onChange={handlePersonaChange} />}
          tierSlot={<TierMenu value={tierId} onChange={handleTierChange} />}
          mobilePickerSlot={
            <MobilePickerMenu
              personaId={personaId}
              tierId={tierId}
              onPersonaChange={handlePersonaChange}
              onTierChange={handleTierChange}
            />
          }
          threadId={threadId}
          initialText={editPrefill?.text}
          prefillKey={editPrefill?.nonce}
        />
      </div>
    </div>
  )
}
