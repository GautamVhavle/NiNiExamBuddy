// src/features/chat/ChatRoute.tsx: `/chat` (new draft chat) and `/c/:threadId` (saved chat).
// The route is a shared layout route in router.tsx so `/chat` → `/c/<id>` (replace)
// keeps the same ChatView instance mounted: same draft id, same React key.
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { nanoid } from 'nanoid'
import type { NiniUIMessage, TierId } from '@shared/types'
import { RuledSheet } from '@/components/brand/RuledSheet'
import { EmptyState } from '@/components/layout/EmptyState'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button, buttonVariants } from '@/components/ui/button'
import { Message, MessageAvatar } from '@/components/ui/message'
import { Skeleton } from '@/components/ui/skeleton'
import { AppHeader } from '@/features/shell/AppHeader'
import { stripEmDashes } from '@shared/text'
import { copy } from '@/copy'
import { usePageTitle } from '@/hooks/use-page-title'
import { loadMessages, useLastAssistantInputTokens } from '@/lib/repos/messages'
import { getNotebook, useNotebooks } from '@/lib/repos/notebooks'
import type { NotebookColorIndex } from '@/lib/notebook-style'
import type { StoredMessage } from '@/lib/repos/messages'
import { createThread, getThread, useThread } from '@/lib/repos/threads'
import { useOnboardingStatus } from '@/features/soul/onboarding-gate'
import { useSettings } from '@/stores/settings'
import { ChatView } from './ChatView'
import { ContextMeterSlot } from './ContextMeterSlot'

const EMPTY_MESSAGES: NiniUIMessage[] = []
const LOAD_STALL_MS = 10_000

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
  /** Storage read failed or stalled; shown with a retry instead of "not found". */
  failed?: boolean
  messages: NiniUIMessage[]
}

function stripStored(message: StoredMessage): NiniUIMessage {
  const clean: NiniUIMessage = { id: message.id, role: message.role, parts: message.parts }
  if (message.metadata !== undefined) clean.metadata = message.metadata
  return clean
}

export type ChatSkeletonVariant = 'thread' | 'empty'

function ChatComposerSkeleton() {
  return (
    <div
      data-slot="chat-composer-skeleton"
      aria-hidden="true"
      className="relative z-composer shrink-0 border-t border-border px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:px-6"
    >
      <div className="mx-auto flex w-full max-w-(--chat-width) min-w-0 flex-col gap-1.5">
        <div className="flex min-w-0 flex-col rounded-lg border border-input bg-background">
          <div className="flex min-h-11 items-center px-3 py-2.5">
            <Skeleton className="h-4 w-44 max-w-[60%]" />
          </div>
          <div className="flex flex-wrap items-center gap-1.5 px-2.5 pt-2 pb-2">
            <Skeleton className="size-11 shrink-0 rounded-full" />
            <Skeleton className="size-11 shrink-0 rounded-full" />
            <Skeleton className="ml-auto h-11 w-24 shrink-0 rounded-full sm:hidden" />
            <Skeleton className="ml-auto hidden h-11 w-28 shrink-0 rounded-full sm:block" />
            <Skeleton className="hidden h-11 w-32 shrink-0 rounded-full sm:block" />
            <Skeleton className="size-11 shrink-0 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Skeleton shaped like the chat it replaces: the thread variant mirrors a
 * welcome/first turn (sticky note + pending RuledSheet) and the empty variant
 * mirrors NiNi's desk (mascot, greeting, headline, chips, exam ribbon and
 * daily sticky note); both reserve the composer bar so ChatView mounts
 * without a layout jump.
 */
export function ChatSkeleton({ variant = 'thread' }: { variant?: ChatSkeletonVariant }) {
  return (
    <div
      data-slot="chat-loading"
      data-variant={variant}
      role="status"
      aria-busy="true"
      aria-label={copy.empty.loading.skeletonAria}
      className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
        <div className="mx-auto flex w-full max-w-(--chat-width) min-w-0 flex-1 flex-col gap-6">
          {variant === 'empty' ? (
            <div
              aria-hidden="true"
              className="flex min-w-0 flex-1 flex-col items-center justify-center gap-3 px-2 py-4 text-center"
            >
              <Skeleton className="size-24 rounded-full sm:size-28" />
              <Skeleton className="h-4 w-40 max-w-[70%] rounded-md" />
              <Skeleton className="h-7 w-56 max-w-[85%] rounded-md" />
              <Skeleton className="h-4 w-72 max-w-[92%] rounded-md" />
              <div className="flex min-w-0 flex-wrap items-center justify-center gap-1.5">
                <Skeleton className="h-7 w-20 rounded-full" />
                <Skeleton className="h-7 w-24 rounded-full" />
                <Skeleton className="h-7 w-16 rounded-full" />
              </div>
              <Skeleton className="h-6 w-48 max-w-[80%] rounded-[4px]" />
              <Skeleton className="h-16 w-64 max-w-[85%] rounded-[4px]" />
            </div>
          ) : (
            <>
              <div aria-hidden="true" className="flex min-w-0 justify-end">
                <Bubble align="end" variant="sticky">
                  <BubbleContent>
                    <Skeleton className="h-6 w-36" />
                  </BubbleContent>
                </Bubble>
              </div>
              <Message aria-hidden="true" className="min-w-0 max-sm:flex-col">
                <MessageAvatar className="mt-4 hidden size-11 min-w-11 self-start translate-y-0! bg-transparent! sm:flex" />
                <RuledSheet className="min-w-0 gap-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-5 w-2/3" />
                </RuledSheet>
              </Message>
            </>
          )}
        </div>
      </div>
      <ChatComposerSkeleton />
    </div>
  )
}

export default function ChatRoute() {
  const { threadId: routeThreadId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const onboarding = useOnboardingStatus()
  const defaultTier = useSettings((state) => state.defaultTier)

  const draftId = routeThreadId === undefined ? draftIdFor(location.key) : ''
  const activeId = routeThreadId ?? draftId

  const liveThread = useThread(activeId)
  const usedTokens = useLastAssistantInputTokens(activeId)
  // Set when this mount created the thread on first send from `/`; while it
  // matches the route param we keep the already-mounted ChatView (no skeleton).
  const [liveThreadId, setLiveThreadId] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<LoadedConversation | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)

  // `/chat?folder=<id>` starts a draft chat that lands in that folder on first send.
  // The composer chip's ✕ dismisses it for this draft without touching the URL
  // (changing the search string would give React Router a new location key and a
  // fresh draft id).
  const requestedFolderId =
    routeThreadId === undefined ? new URLSearchParams(location.search).get('folder') : null
  const [dismissedFolder, setDismissedFolder] = useState<{
    locationKey: string
    folderId: string
  } | null>(null)
  const pendingFolderId =
    requestedFolderId !== null &&
    dismissedFolder !== null &&
    dismissedFolder.locationKey === location.key &&
    dismissedFolder.folderId === requestedFolderId
      ? null
      : requestedFolderId
  const notebooks = useNotebooks()
  const draftFolder = useMemo<{
    id: string
    name: string
    colorIndex: NotebookColorIndex
  } | null>(() => {
    if (!pendingFolderId) return null
    const folder = notebooks.find((notebook) => notebook.id === pendingFolderId)
    return folder
      ? { id: folder.id, name: folder.name, colorIndex: folder.colorIndex }
      : null
  }, [notebooks, pendingFolderId])

  const ensureThread = useCallback(
    async (init?: { personaId?: string; tier?: TierId }) => {
      if (routeThreadId !== undefined) return
      const id = activeId
      const settings = useSettings.getState()
      const existing = await getThread(id)
      if (!existing) {
        let notebookId: string | null = null
        if (pendingFolderId) {
          const folder = await getNotebook(pendingFolderId)
          if (folder) notebookId = folder.id
        }
        await createThread({
          id,
          title: copy.empty.loading.titlePending,
          titleStatus: 'pending',
          personaId: init?.personaId ?? settings.defaultPersonaId,
          tier: init?.tier ?? settings.defaultTier,
          ...(notebookId !== null ? { notebookId } : {}),
        })
      }
      setLiveThreadId(id)
      navigate(`/c/${id}`, { replace: true })
    },
    [activeId, navigate, pendingFolderId, routeThreadId],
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
      let stallTimer: ReturnType<typeof setTimeout> | undefined
      try {
        const stall = new Promise<never>((_, reject) => {
          stallTimer = setTimeout(() => reject(new Error('storage stalled')), LOAD_STALL_MS)
        })
        const [threadRow, stored] = await Promise.race([
          Promise.all([getThread(id), loadMessages(id)]),
          stall,
        ])
        if (cancelled) return
        setLoaded({
          threadId: id,
          exists: threadRow !== null && threadRow.deletedAt === undefined,
          messages: stored.map(stripStored),
        })
      } catch {
        if (cancelled) return
        // Never leave the chat skeleton spinning forever if IndexedDB fails or stalls.
        setLoaded({ threadId: id, exists: false, failed: true, messages: [] })
      } finally {
        if (stallTimer !== undefined) clearTimeout(stallTimer)
      }
    })()
    return () => {
      cancelled = true
    }
    // Intentionally keyed on the route param only: `liveThreadId` is read at the
    // moment the route changes and updated inside this effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeThreadId, loadAttempt])

  const isLive = routeThreadId !== undefined && liveThreadId === routeThreadId
  const loadedConversation = loaded?.threadId === activeId ? loaded : null
  const deleted = liveThread?.deletedAt !== undefined
  const threadLoading = routeThreadId !== undefined && loadedConversation === null
  const headerTitle: ReactNode =
    liveThread !== undefined && !deleted
      ? stripEmDashes(liveThread.title)
      : routeThreadId === undefined || isLive
        ? copy.empty.loading.titlePending
        : threadLoading && liveThread === undefined
          ? (
              <span
                aria-hidden="true"
                className="inline-block h-5 w-36 max-w-full animate-pulse rounded-md bg-muted align-middle"
              />
            )
          : copy.nav.chat
  const titlePending =
    routeThreadId === undefined ||
    (liveThread !== undefined && !deleted && liveThread.titleStatus === 'pending')
  const meterTier = liveThread?.tier ?? defaultTier

  // Chat owns its own tab title through ChatRoute (single owner for `/chat`,
  // `/c/:id` and the draft -> thread replace); ChatView never sets it.
  const documentTitle =
    liveThread !== undefined && !deleted
      ? stripEmDashes(liveThread.title)
      : routeThreadId === undefined || isLive
        ? copy.empty.loading.titlePending
        : copy.nav.chat
  usePageTitle(documentTitle, { pending: titlePending })

  if (routeThreadId === undefined && onboarding === 'checking') {
    return (
      <>
        <AppHeader title={copy.empty.loading.titlePending} titlePending />
        <ChatSkeleton variant="empty" />
      </>
    )
  }
  if (routeThreadId === undefined && onboarding === 'pending') {
    return <Navigate to="/welcome" replace />
  }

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
        draftFolder={draftFolder}
        onDismissDraftFolder={
          requestedFolderId
            ? () =>
                setDismissedFolder({
                  locationKey: location.key,
                  folderId: requestedFolderId,
                })
            : undefined
        }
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
  } else if (loadedConversation.failed) {
    body = (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4 sm:p-6">
        <EmptyState
          className="flex-1"
          mood="sleepy"
          title={copy.empty.threadLoadFailedTitle}
          description={copy.empty.threadLoadFailedDescription}
          actions={
            <Button
              type="button"
              className="min-h-11 px-4"
              onClick={() => {
                setLoaded(null)
                setLoadAttempt((value) => value + 1)
              }}
            >
              {copy.chat.retry}
            </Button>
          }
        />
      </div>
    )
  } else if (deleted || !loadedConversation.exists) {
    body = (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4 sm:p-6">
        <EmptyState
          className="flex-1"
          mood="sleepy"
          doodles
          title={copy.empty.threadNotFoundTitle}
          description={copy.empty.threadNotFoundDescription}
          actions={
            <Link to="/chat" className={buttonVariants({ className: 'min-h-11 px-4' })}>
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
