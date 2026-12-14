import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, LayoutGroup } from 'motion/react'
import { PlusIcon } from 'lucide-react'
import { useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
} from '@/components/ui/sidebar'
import { copy } from '@/copy'
import type { Notebook, Thread } from '@/lib/db'
import { useNotebooks } from '@/lib/repos/notebooks'
import { listDeletedThreads, purgeDeleted, useThreads } from '@/lib/repos/threads'
import { DeleteNotebookDialog, NotebookDialog } from './NotebookDialog'
import { NotebookGroup } from './NotebookGroup'
import { ThreadItem } from './ThreadItem'
import { schedulePendingPurges, UNDO_WINDOW_MS } from './thread-delete'

type LooseBucket = 'today' | 'yesterday' | 'week' | 'older'

const LOOSE_BUCKETS: readonly LooseBucket[] = ['today', 'yesterday', 'week', 'older']

const startOfLocalDay = (ms: number): number => {
  const date = new Date(ms)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

const localDaysAgo = (todayStart: number, days: number): number => {
  const date = new Date(todayStart)
  date.setDate(date.getDate() - days)
  return date.getTime()
}

/** Local-day buckets: Aaj, Kal, last 7 days (Is hafte), Pehle. */
const looseBucket = (updatedAt: number, todayStart: number): LooseBucket => {
  if (updatedAt >= todayStart) return 'today'
  if (updatedAt >= localDaysAgo(todayStart, 1)) return 'yesterday'
  if (updatedAt >= localDaysAgo(todayStart, 6)) return 'week'
  return 'older'
}

type Sections = {
  pinned: Thread[]
  notebookGroups: { notebook: Notebook; threads: Thread[] }[]
  loose: Record<LooseBucket, Thread[]>
}

/**
 * Pinned is a quick-access cross-section list; pinned chats also stay in their
 * home notebook / loose bucket so notebook counts and grouping stay truthful.
 */
const buildSections = (threads: readonly Thread[], notebooks: readonly Notebook[]): Sections => {
  const todayStart = startOfLocalDay(Date.now())
  const notebookIds = new Set(notebooks.map((notebook) => notebook.id))
  const pinned: Thread[] = []
  const byNotebook = new Map<string, Thread[]>()
  const loose: Record<LooseBucket, Thread[]> = {
    today: [],
    yesterday: [],
    week: [],
    older: [],
  }

  for (const thread of threads) {
    if (thread.pinned) pinned.push(thread)
    if (thread.notebookId === null) {
      loose[looseBucket(thread.updatedAt, todayStart)].push(thread)
    } else if (notebookIds.has(thread.notebookId)) {
      const list = byNotebook.get(thread.notebookId)
      if (list) list.push(thread)
      else byNotebook.set(thread.notebookId, [thread])
    }
    // A notebookId that isn't in `notebooks` yet means the notebooks live query
    // hasn't settled — wait for it instead of flashing the thread as loose.
  }

  return {
    pinned,
    notebookGroups: notebooks.map((notebook) => ({
      notebook,
      threads: byNotebook.get(notebook.id) ?? [],
    })),
    loose,
  }
}

export type ThreadListProps = {
  /** Closes the mobile sidebar sheet after navigating. */
  onNavigate: () => void
}

/**
 * Sidebar organisation: Pinned · Notebooks (collapsible groups) · Loose chats
 * bucketed by local day. Live queries from the local-first repos.
 */
export function ThreadList({ onNavigate }: ThreadListProps) {
  const threads = useThreads()
  const notebooks = useNotebooks()
  const { pathname } = useLocation()
  const [notebookDialog, setNotebookDialog] = useState<{ notebook: Notebook | null } | null>(
    null,
  )
  const [deleteTarget, setDeleteTarget] = useState<Notebook | null>(null)

  // Reload safety: purge chats past their undo window, then reschedule timers
  // for those still inside it so each purges after its own remaining window.
  useEffect(() => {
    void (async () => {
      await purgeDeleted(Date.now() - UNDO_WINDOW_MS)
      schedulePendingPurges(await listDeletedThreads())
    })()
  }, [])

  const activeThreadId = useMemo(() => {
    if (!pathname.startsWith('/c/')) return null
    const segment = pathname.slice(3).split('/')[0]
    if (!segment) return null
    try {
      return decodeURIComponent(segment)
    } catch {
      // Malformed percent-encoding (`/c/%`) must never crash the sidebar.
      return segment
    }
  }, [pathname])

  const sections = useMemo(() => buildSections(threads, notebooks), [threads, notebooks])

  const openCreate = useCallback(() => setNotebookDialog({ notebook: null }), [])
  const openEdit = useCallback(
    (notebook: Notebook) => setNotebookDialog({ notebook }),
    [],
  )
  const openDelete = useCallback((notebook: Notebook) => setDeleteTarget(notebook), [])

  const looseCount = LOOSE_BUCKETS.reduce(
    (total, bucket) => total + sections.loose[bucket].length,
    0,
  )

  return (
    <div
      data-slot="thread-list"
      className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden"
    >
      <LayoutGroup>
        {sections.pinned.length > 0 ? (
          <SidebarGroup className="py-1.5" data-section="pinned">
            <SidebarGroupLabel>{copy.sidebar.pinnedHeader}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <AnimatePresence initial={false}>
                  {sections.pinned.map((thread) => (
                    <ThreadItem
                      key={`pinned-${thread.id}`}
                      thread={thread}
                      notebooks={notebooks}
                      active={activeThreadId === thread.id}
                      onNavigate={onNavigate}
                    />
                  ))}
                </AnimatePresence>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}

        <SidebarGroup className="py-1.5" data-section="notebooks">
          <div className="flex min-w-0 items-center justify-between gap-1">
            <SidebarGroupLabel className="h-auto min-w-0 flex-1 px-2 py-1.5">
              {copy.sidebar.notebooks}
            </SidebarGroupLabel>
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              className="size-11 shrink-0 text-sidebar-foreground/80"
              aria-label={copy.notebooks.createLabel}
              onClick={openCreate}
            >
              <PlusIcon aria-hidden="true" />
            </Button>
          </div>
          <SidebarGroupContent>
            {sections.notebookGroups.length === 0 ? (
              <p className="min-w-0 px-2 py-1 text-xs text-sidebar-foreground/70 wrap-break-word">
                {copy.sidebar.notebooksPlaceholder}
              </p>
            ) : (
              <div className="flex min-w-0 flex-col gap-0.5">
                {sections.notebookGroups.map(({ notebook, threads: notebookThreads }) => (
                  <NotebookGroup
                    key={notebook.id}
                    notebook={notebook}
                    threads={notebookThreads}
                    notebooks={notebooks}
                    activeThreadId={activeThreadId}
                    onNavigate={onNavigate}
                    onEdit={openEdit}
                    onDelete={openDelete}
                  />
                ))}
              </div>
            )}
          </SidebarGroupContent>
        </SidebarGroup>

        {looseCount > 0 ? (
          <SidebarGroup className="py-1.5" data-section="loose">
            <SidebarGroupLabel>{copy.sidebar.looseChats}</SidebarGroupLabel>
            <SidebarGroupContent>
              {LOOSE_BUCKETS.map((bucket) => {
                const bucketThreads = sections.loose[bucket]
                if (bucketThreads.length === 0) return null
                return (
                  <div key={bucket} data-bucket={bucket} className="min-w-0">
                    <div className="px-2 pt-2 pb-0.5 text-xs font-medium text-sidebar-foreground/70">
                      {copy.sidebar.timeBuckets[bucket]}
                    </div>
                    <SidebarMenu>
                      <AnimatePresence initial={false}>
                        {bucketThreads.map((thread) => (
                          <ThreadItem
                            key={thread.id}
                            thread={thread}
                            notebooks={notebooks}
                            active={activeThreadId === thread.id}
                            onNavigate={onNavigate}
                          />
                        ))}
                      </AnimatePresence>
                    </SidebarMenu>
                  </div>
                )
              })}
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}

        {threads.length === 0 ? (
          <p
            data-slot="thread-list-empty"
            className="min-w-0 px-4 py-2 text-xs text-sidebar-foreground/70 wrap-break-word"
          >
            {copy.sidebar.emptyThreads}
          </p>
        ) : null}
      </LayoutGroup>

      <NotebookDialog
        open={notebookDialog !== null}
        notebook={notebookDialog?.notebook ?? null}
        onOpenChange={(open) => {
          if (!open) setNotebookDialog(null)
        }}
      />
      <DeleteNotebookDialog
        open={deleteTarget !== null}
        notebook={deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      />
    </div>
  )
}
