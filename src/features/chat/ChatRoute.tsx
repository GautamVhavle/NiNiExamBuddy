// src/features/chat/ChatRoute.tsx, `/` (new draft chat) and `/c/:threadId` (saved chat).
// The route is a shared layout route in router.tsx so `/` → `/c/<id>` (replace)
// keeps the same ChatView instance mounted: same draft id, same React key.
import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { nanoid } from 'nanoid'
import type { NiniUIMessage, TierId } from '@shared/types'
import { EmptyState } from '@/components/layout/EmptyState'
import { buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AppHeader } from '@/features/shell/AppHeader'
import { stripEmDashes } from '@shared/text'
import { copy } from '@/copy'
import { loadMessages, useLastAssistantInputTokens } from '@/lib/repos/messages'
import type { StoredMessage } from '@/lib/repos/messages'
import { createThread, getThread, useThread } from '@/lib/repos/threads'
import { useSettings } from '@/stores/settings'
import { ChatView } from './ChatView'
import { ContextMeterSlot } from './ContextMeterSlot'

const EMPTY_MESSAGES: NiniUIMessage[] = []

// One stable draft thread id per visit to `/` (React Router gives every
// navigation a fresh location.key). Kept outside React state so returning to
// `/` gets a new id on the very same render, without a render-phase setState
// that would cancel the shell's view transition.
let lastDraft: { locationKey: string; id: string } | null = null

function draftIdFor(locationKey: string): string {
  if (lastDraft === null || lastDraft.locationKey !== locationKey) {
    lastDraft = { locationKey, id: nanoid() }
  }
  return lastDraft.id
}

type LoadedConversation = {
  threadId: string
  exists: boolean
  messages: NiniUIMessage[]
}

function stripStored(message: StoredMessage): NiniUIMessage {
  const clean: NiniUIMessage = { id: message.id, role: message.role, parts: message.parts }
  if (message.metadata !== undefined) clean.metadata = message.metadata
  return clean
}

function ChatSkeleton() {
  return (
    <div
      data-slot="chat-loading"
      aria-busy="true"
      aria-label={copy.empty.loading.skeletonAria}
      className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4 sm:p-6"
    >
      <div className="mx-auto flex w-full max-w-(--chat-width) min-w-0 flex-1 flex-col gap-4">
        <div className="flex justify-end">
          <Skeleton className="h-12 w-2/3 max-w-sm rounded-lg" />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-28 w-full rounded-lg" />
        </div>
        <div className="flex justify-end">
          <Skeleton className="h-10 w-1/2 max-w-xs rounded-lg" />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-20 w-full rounded-lg" />
        </div>
      </div>
    </div>
  )
}

export default function ChatRoute() {
  const { threadId: routeThreadId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const onboarding = useSettings((state) => state.onboarding)
  const defaultTier = useSettings((state) => state.defaultTier)

  const draftId = routeThreadId === undefined ? draftIdFor(location.key) : ''
  const activeId = routeThreadId ?? draftId

  const liveThread = useThread(activeId)
  const usedTokens = useLastAssistantInputTokens(activeId)
  // Set when this mount created the thread on first send from `/`; while it
  // matches the route param we keep the already-mounted ChatView (no skeleton).
  const [liveThreadId, setLiveThreadId] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<LoadedConversation | null>(null)

  const ensureThread = useCallback(
    async (init?: { personaId?: string; tier?: TierId }) => {
      if (routeThreadId !== undefined) return
      const id = activeId
      const settings = useSettings.getState()
      const existing = await getThread(id)
      if (!existing) {
        await createThread({
          id,
          title: copy.empty.loading.titlePending,
          titleStatus: 'pending',
          personaId: init?.personaId ?? settings.defaultPersonaId,
          tier: init?.tier ?? settings.defaultTier,
        })
      }
      setLiveThreadId(id)
      navigate(`/c/${id}`, { replace: true })
    },
    [activeId, navigate, routeThreadId],
  )

  useEffect(() => {
    if (routeThreadId === undefined) {
      setLiveThreadId((current) => (current === null ? current : null))
      setLoaded((current) => (current === null ? current : null))
      return
    }
    if (liveThreadId === routeThreadId) return
    if (liveThreadId !== null) setLiveThreadId(null)

    let cancelled = false
    const id = routeThreadId
    setLoaded((previous) => (previous?.threadId === id ? previous : null))
    void (async () => {
      try {
        const [threadRow, stored] = await Promise.all([getThread(id), loadMessages(id)])
        if (cancelled) return
        setLoaded({
          threadId: id,
          exists: threadRow !== null && threadRow.deletedAt === undefined,
          messages: stored.map(stripStored),
        })
      } catch {
        if (cancelled) return
        // Never leave the chat skeleton spinning forever if IndexedDB fails.
        setLoaded({ threadId: id, exists: false, messages: [] })
      }
    })()
    return () => {
      cancelled = true
    }
    // Intentionally keyed on the route param only: `liveThreadId` is read at the
    // moment the route changes and updated inside this effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeThreadId])

  if (routeThreadId === undefined && onboarding === 'pending') {
    return <Navigate to="/welcome" replace />
  }

  const isLive = routeThreadId !== undefined && liveThreadId === routeThreadId
  const loadedConversation = loaded?.threadId === activeId ? loaded : null
  const deleted = liveThread?.deletedAt !== undefined
  const headerTitle =
    liveThread !== undefined && !deleted
      ? stripEmDashes(liveThread.title)
      : routeThreadId === undefined || isLive
        ? copy.empty.loading.titlePending
        : copy.nav.chat
  const titlePending =
    routeThreadId === undefined ||
    (liveThread !== undefined && !deleted && liveThread.titleStatus === 'pending')
  const meterTier = liveThread?.tier ?? defaultTier

  let body: ReactNode
  // ChatView renders its own AppHeader (with shortcuts, quiz and meter) when it
  // is mounted; the route header covers the skeleton / not-found states only.
  let showRouteHeader = true
  if (routeThreadId === undefined) {
    body = (
      <ChatView
        key={activeId}
        threadId={activeId}
        initialMessages={EMPTY_MESSAGES}
        title={headerTitle}
        titlePending={titlePending}
        usedTokens={usedTokens}
        onEnsureThread={ensureThread}
      />
    )
    showRouteHeader = false
  } else if (isLive) {
    body = (
      <ChatView
        key={activeId}
        threadId={activeId}
        initialMessages={EMPTY_MESSAGES}
        title={headerTitle}
        titlePending={titlePending}
        usedTokens={usedTokens}
      />
    )
    showRouteHeader = false
  } else if (loadedConversation === null) {
    body = <ChatSkeleton />
  } else if (deleted || !loadedConversation.exists) {
    body = (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4 sm:p-6">
        <EmptyState
          className="flex-1"
          mood="sleepy"
          title={copy.empty.threadNotFoundTitle}
          description={copy.empty.threadNotFoundDescription}
          actions={
            <Link to="/" className={buttonVariants({ className: 'min-h-11 px-4' })}>
              {copy.sidebar.newChat}
            </Link>
          }
        />
      </div>
    )
  } else {
    body = (
      <ChatView
        key={activeId}
        threadId={activeId}
        initialMessages={loadedConversation.messages}
        title={headerTitle}
        titlePending={titlePending}
        usedTokens={usedTokens}
      />
    )
    showRouteHeader = false
  }

  return (
    <>
      {showRouteHeader ? (
        <AppHeader
          title={headerTitle}
          titlePending={titlePending}
          actions={
            deleted ? undefined : <ContextMeterSlot tier={meterTier} usedTokens={usedTokens} />
          }
        />
      ) : null}
      {body}
    </>
  )
}
