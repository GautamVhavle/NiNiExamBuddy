// src/features/chat/ChatRoute.tsx: `/chat` (new draft chat) and `/c/:threadId` (saved chat).
// The route is a shared layout route in router.tsx so `/chat` → `/c/<id>` (replace)
// keeps the same ChatView instance mounted: same draft id, same React key.
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { motion } from 'motion/react'
import { nanoid } from 'nanoid'
import type { NiniUIMessage, TierId } from '@shared/types'
import { RuledSheet } from '@/components/brand/RuledSheet'
import { EmptyState } from '@/components/layout/EmptyState'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyMedia,
} from '@/components/ui/empty'
import { Message, MessageAvatar } from '@/components/ui/message'
import { Skeleton } from '@/components/ui/skeleton'
import { AppHeader } from '@/features/shell/AppHeader'
import { stripEmDashes } from '@shared/text'
import { copy } from '@/copy'
import { usePageTitle } from '@/hooks/use-page-title'
import { presets, useMotionPrefs } from '@/lib/motion'
import { loadMessages, useLastAssistantContext } from '@/lib/repos/messages'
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

/** Empty-desk props matching ChatEmptyState's DeskScene, still decorative. */
function ChatSkeletonDesk() {
  return (
    <div
      data-slot="chat-skeleton-desk"
      className="relative flex h-28 w-full max-w-[17rem] items-center justify-center sm:h-32"
    >
      <div className="absolute inset-x-6 top-1.5 bottom-1.5 -rotate-3 overflow-hidden rounded-[6px] border-2 border-foreground/30 bg-paper shadow-ink">
        <div className="absolute inset-y-0 left-5 w-px bg-margin/60" />
        <div className="absolute inset-x-2 top-4 flex flex-col gap-2.5">
          <span className="block h-px w-full bg-rule" />
          <span className="block h-px w-4/5 bg-rule" />
          <span className="block h-px w-11/12 bg-rule" />
          <span className="block h-px w-3/5 bg-rule" />
        </div>
      </div>
      <div className="absolute top-0 left-0 flex size-10 -rotate-6 flex-col justify-end gap-1 rounded-[4px] border-2 border-foreground/40 bg-sticky p-1.5 shadow-ink sm:size-11">
        <span className="block h-0.5 w-full rounded-full bg-foreground/20" />
        <span className="block h-0.5 w-2/3 rounded-full bg-foreground/20" />
      </div>
      <div className="absolute right-1 bottom-2 h-3 w-14 rotate-6 rounded-[2px] bg-hl-2/70" />
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 64 16"
        className="absolute top-1 right-0 h-4 w-16 rotate-12"
      >
        <rect x="2" y="5" width="8" height="6" rx="2" className="fill-hl-2" />
        <rect x="10" y="5" width="42" height="6" className="fill-hl-1" />
        <polygon points="52,5 62,8 52,11" className="fill-foreground/80" />
      </svg>
      <div className="relative z-10 flex size-24 items-center justify-center rounded-full border border-foreground/25 bg-paper sm:size-28">
        <Skeleton className="size-16 rounded-full sm:size-20" />
      </div>
    </div>
  )
}

/** Mirrors NiNi's empty desk: props, greeting, headline, description, ribbon and note. */
function ChatSkeletonEmpty() {
  return (
    <Empty className="min-w-0 justify-center-safe border-0 bg-transparent px-2 py-4">
      <EmptyHeader className="max-w-xl min-w-0 gap-2">
        <EmptyMedia className="mb-1 w-full">
          <ChatSkeletonDesk />
        </EmptyMedia>
        <Skeleton className="h-4 w-48 max-w-[80%]" />
        <Skeleton className="h-7 w-72 max-w-[90%] sm:h-8" />
        <div className="flex w-full max-w-md min-w-0 flex-col items-center gap-1.5">
          <Skeleton className="h-4 w-full max-w-sm" />
          <Skeleton className="h-4 w-2/3 max-w-xs" />
        </div>
      </EmptyHeader>
      <EmptyContent className="max-w-xl min-w-0 gap-3">
        <div className="inline-flex h-6 max-w-full items-center gap-1.5 rounded-[4px] border border-foreground/25 bg-hl-1/50 px-2.5 shadow-ink">
          <Skeleton className="size-3 shrink-0 rounded-full bg-foreground/15" />
          <Skeleton className="h-3 w-36 max-w-full bg-foreground/15" />
        </div>
        <div className="relative mx-auto w-full max-w-sm min-w-0 -rotate-1 rounded-[4px] border-2 border-foreground/70 bg-sticky px-3.5 pt-3 pb-2.5 shadow-ink">
          <span className="absolute -top-1.5 right-5 h-3 w-9 -rotate-2 rounded-[2px] border border-foreground/20 bg-hl-1/70" />
          <div className="flex min-w-0 flex-col gap-1.5">
            <Skeleton className="h-3 w-24 bg-foreground/15" />
            <Skeleton className="h-4 w-full bg-foreground/15" />
            <Skeleton className="h-4 w-3/4 bg-foreground/15" />
          </div>
        </div>
      </EmptyContent>
    </Empty>
  )
}

/** Mirrors the welcome first turn: right-aligned sticky note + pending ruled sheet. */
function ChatSkeletonThread() {
  return (
    <div data-slot="chat-skeleton-thread" className="flex min-w-0 flex-col gap-6">
      <div className="flex min-w-0 flex-col items-end gap-2">
        <div className="flex w-full min-w-0 justify-end">
          <Bubble align="end" variant="sticky" tilt="right" className="max-w-[80%] min-w-0">
            <BubbleContent className="min-w-0">
              <div className="flex min-w-0 flex-col gap-1.5">
                <Skeleton className="h-4 w-44 max-w-full bg-foreground/15" />
                <Skeleton className="h-4 w-28 max-w-full bg-foreground/15" />
              </div>
            </BubbleContent>
          </Bubble>
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-3 w-10" />
          <Skeleton className="size-5 rounded-md" />
          <Skeleton className="size-5 rounded-md" />
        </div>
      </div>
      <Message aria-hidden="true" className="min-w-0 max-sm:flex-col">
        <MessageAvatar className="mt-4 size-11 min-w-11 self-start translate-y-0! bg-paper">
          <Skeleton className="size-11 rounded-full" />
        </MessageAvatar>
        <RuledSheet className="min-h-20 min-w-0 gap-2">
          <Skeleton className="h-4 w-24" />
          <div className="flex min-w-0 flex-col gap-2">
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/5" />
          </div>
        </RuledSheet>
      </Message>
    </div>
  )
}

/**
 * Skeleton shaped like the chat it replaces: the thread variant mirrors the
 * welcome first turn (tilted sticky note on the right + pending RuledSheet
 * with the avatar) and the empty variant mirrors NiNi's desk (paper props,
 * mascot, greeting, headline, chips, exam ribbon, daily sticky note and
 * continue card); both reserve the composer bar so ChatView mounts without a
 * layout jump. The root keeps one polite status label; visuals are hidden.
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
        <div
          aria-hidden="true"
          className="mx-auto flex w-full max-w-(--chat-width) min-w-0 flex-1 flex-col gap-6"
        >
          {variant === 'empty' ? <ChatSkeletonEmpty /> : <ChatSkeletonThread />}
        </div>
      </div>
      <ChatComposerSkeleton />
    </div>
  )
}

/**
 * Soft opacity fade when a loaded chat replaces the skeleton (reduced motion:
 * instant). Opacity only, so it never shifts layout.
 */
function ChatLoadFade({ children }: { children: ReactNode }) {
  const { reduced } = useMotionPrefs()
  return (
    <motion.div
      data-slot="chat-load-fade"
      variants={presets.fadeSwap}
      initial={reduced ? false : 'initial'}
      animate="animate"
      className="flex min-h-0 min-w-0 flex-1 flex-col"
    >
      {children}
    </motion.div>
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

  // Once the verified gate allowed this chat, a navigation-triggered re-check
  // for the same conversation (the `/chat` → `/c/:threadId` draft replace)
  // must keep the mounted ChatView instead of flashing/remounting the skeleton.
  // The parent RequireOnboarding hides the shell and shows its loading scene
  // while the fresh soul check runs, so nothing stale is exposed.
  const [allowedId, setAllowedId] = useState<string | null>(null)
  if (onboarding === 'done' && allowedId !== activeId) setAllowedId(activeId)
  const keepMountedWhileChecking = allowedId === activeId

  const liveThread = useThread(activeId)
  const {
    inputTokens: usedTokens,
    cacheReadTokens,
    cacheWriteTokens,
    contextSnapshot,
  } = useLastAssistantContext(activeId)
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
    liveThread !== undefined && !deleted && liveThread.titleStatus === 'pending'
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

  if (onboarding === 'checking' && !keepMountedWhileChecking) {
    return (
      <>
        <AppHeader title={copy.empty.loading.titlePending} titlePending />
        <ChatSkeleton variant="empty" />
      </>
    )
  }
  // Defense in depth on top of RequireOnboarding: no chat route (draft or
  // saved thread) opens until the learner has a saved soul.
  if (onboarding !== 'done') {
    return <Navigate to="/welcome" replace />
  }

  let body: ReactNode
  // ChatView renders its own AppHeader (with shortcuts, quiz and meter) when it
  // is mounted; the route header covers the skeleton / not-found states only.
  let showRouteHeader = true
  if (routeThreadId === undefined) {
    body = (
      <ChatLoadFade>
        <ChatView
          key={activeId}
          threadId={activeId}
          initialMessages={EMPTY_MESSAGES}
          title={headerTitle}
          titlePending={titlePending}
          usedTokens={usedTokens}
          contextSnapshot={contextSnapshot}
          cacheReadTokens={cacheReadTokens}
          cacheWriteTokens={cacheWriteTokens}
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
      </ChatLoadFade>
    )
    showRouteHeader = false
  } else if (isLive) {
    body = (
      <ChatLoadFade>
        <ChatView
          key={activeId}
          threadId={activeId}
          initialMessages={EMPTY_MESSAGES}
          title={headerTitle}
          titlePending={titlePending}
          usedTokens={usedTokens}
          contextSnapshot={contextSnapshot}
          cacheReadTokens={cacheReadTokens}
          cacheWriteTokens={cacheWriteTokens}
        />
      </ChatLoadFade>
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
      <ChatLoadFade>
        <ChatView
          key={activeId}
          threadId={activeId}
          initialMessages={loadedConversation.messages}
          title={headerTitle}
          titlePending={titlePending}
          usedTokens={usedTokens}
          contextSnapshot={contextSnapshot}
          cacheReadTokens={cacheReadTokens}
          cacheWriteTokens={cacheWriteTokens}
        />
      </ChatLoadFade>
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
            deleted ? undefined : (
              <ContextMeterSlot
                tier={meterTier}
                usedTokens={usedTokens}
                snapshot={contextSnapshot}
                cacheReadTokens={cacheReadTokens}
                cacheWriteTokens={cacheWriteTokens}
              />
            )
          }
        />
      ) : null}
      {body}
    </>
  )
}
