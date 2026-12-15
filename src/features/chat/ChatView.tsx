// src/features/chat/ChatView.tsx — one mounted chat for one thread.
// Owns `useChat<NiniUIMessage>` (throttled rendering), send/stop/retry wiring
// and Dexie persistence. Transcript rendering lives in MessageList (Task 5.2),
// the Prompt Input composer in Composer (Task 5.3), the empty state in
// EmptyState and error/interrupted recovery in ErrorTurn.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ClipboardEvent as ReactClipboardEvent, DragEvent as ReactDragEvent } from 'react'
import { useChat } from '@ai-sdk/react'
import type { ChatStatus, FileUIPart } from 'ai'
import { ChevronDownIcon } from 'lucide-react'
import { nanoid } from 'nanoid'
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '@shared/personas'
import { DEFAULT_TIER, TIERS } from '@shared/tiers'
import type { AttachmentRef, ChatIntent, NiniMetadata, NiniUIMessage, TierId } from '@shared/types'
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
import { isDocumentFile } from '@/features/study/extract'
import { isImageFile } from '@/features/study/image'
import { linkLooseDocToThread } from '@/lib/repos/docs'
import { putMessageSync } from '@/lib/repos/messages'
import { updateThread, useThread } from '@/lib/repos/threads'
import { useSettings } from '@/stores/settings'
import { DropOverlay } from './AttachmentChips'
import { Composer } from './Composer'
import type { ComposerHandle } from './Composer'
import { ChatEmptyState } from './EmptyState'
import { ErrorTurn } from './ErrorTurn'
import { MessageList } from './MessageList'
import {
  buildInterruptedCheckpoint,
  createInterruptedPlaceholder,
  finalizeTurnMessages,
  persistCheckpoint,
  persistTurnFinish,
  persistTurnStart,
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
const CHECKPOINT_INTERVAL_MS = 900
const TIER_LIST = Object.values(TIERS)

type InFlightTurn = {
  /** Stable DB id for the assistant row until onFinish replaces the turn. */
  placeholderId: string
  /** Seq assigned to the placeholder row by persistTurnStart (for sync flushes). */
  placeholderSeq: number
  createdAt: number
  /** The user message this reply answers, so stale history is never checkpointed. */
  userMessageId: string
}

function isTierId(value: unknown): value is TierId {
  return typeof value === 'string' && value in TIERS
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
  const [dragActive, setDragActive] = useState(false)
  const composerRef = useRef<ComposerHandle>(null)
  const dragDepthRef = useRef(0)
  const messagesRef = useRef<NiniUIMessage[]>(initialMessages)
  const persistQueueRef = useRef<Promise<void>>(Promise.resolve())
  const setMessagesRef = useRef<((next: NiniUIMessage[]) => void) | null>(null)
  const sendInFlightRef = useRef(false)
  const mountedRef = useRef(true)
  const inFlightRef = useRef<InFlightTurn | null>(null)
  const checkpointTimerRef = useRef<number | null>(null)

  const enqueuePersist = useCallback((task: () => Promise<void>): Promise<void> => {
    const next = persistQueueRef.current.then(task, task)
    persistQueueRef.current = next.catch(() => undefined)
    return next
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
      onData: (_dataPart) => {
        // Seam (Task 7.2): handle data-title, data-suggestions, data-concept,
        // data-threadMemory, data-memoryOps and data-notice parts here.
      },
      onFinish: ({ message, messages: finishedMessages, isAbort, isError }) => {
        // Stop periodic checkpoints before the final snapshot is queued, so no
        // late tick can re-insert an interrupted placeholder after completion.
        inFlightRef.current = null
        stopCheckpointTimer()
        const finalMessages = finalizeTurnMessages({
          messages: finishedMessages,
          message,
          isAbort,
          isError,
        })
        // Mirror interrupted markup into live state only when there is an
        // assistant turn to mark. A pre-start failure (HTTP error, network
        // abort) has no assistant in `finishedMessages`: keep live state on
        // the user message so `trailingError` renders ErrorTurn with the
        // mapped `error` copy, while persistence still stores the interrupted
        // placeholder row from `finalizeTurnMessages`.
        const hasAssistant =
          message.parts.length > 0 ||
          finishedMessages.some((item) => item.id === message.id)
        const mirrorLive = isAbort || (isError && hasAssistant)
        const liveMessages = mirrorLive ? finalMessages : finishedMessages
        messagesRef.current = liveMessages
        if (mirrorLive) setMessagesRef.current?.(liveMessages)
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
    async (rawText: string, files: FileUIPart[] = [], docs: AttachmentRef[] = []): Promise<void> => {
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

      const intent: ChatIntent = 'chat'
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
          await onEnsureThread()
        }
        if (!mountedRef.current) return
        if (isBusyStatus(statusRef.current)) return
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
        startCheckpointTimer()
        setEditPrefill(null)
        void sendMessage(userMessage, { body: { intent } })
        // useChat flips its internal status synchronously inside sendMessage;
        // mirror it here so a re-entrant call before React re-renders is blocked.
        statusRef.current = 'submitted'
        void enqueuePersist(() =>
          persistTurnStart({ threadId, messages: nextMessages, assistant: placeholder }),
        )
      } finally {
        if (needsThread && mountedRef.current) setPreparingThread(false)
        sendInFlightRef.current = false
      }
    },
    [enqueuePersist, onEnsureThread, sendMessage, startCheckpointTimer, threadId],
  )

  const handleStarter = useCallback(
    (text: string) => {
      void handleSend(text).catch(() => undefined)
    },
    [handleSend],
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
      startCheckpointTimer()
      messagesRef.current = trimmed
      clearError()
      void regenerate({ messageId }).catch(() => {
        inFlightRef.current = null
        stopCheckpointTimer()
        statusRef.current = 'ready'
      })
      statusRef.current = 'submitted'
      void enqueuePersist(() =>
        persistTurnStart({ threadId, messages: trimmed, assistant: placeholder }),
      )
    },
    [clearError, enqueuePersist, regenerate, startCheckpointTimer, stopCheckpointTimer, threadId],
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
    <div
      data-slot="chat-view"
      className="relative flex min-h-0 min-w-0 flex-1 flex-col"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onPaste={handlePaste}
    >
      <MessageList
        messages={messages}
        busy={streaming}
        error={error}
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
          ref={composerRef}
          className="mx-auto w-full max-w-(--chat-width)"
          onSend={handleSend}
          notebookId={liveThread?.notebookId ?? null}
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

      <DropOverlay open={dragActive} />
    </div>
  )
}
