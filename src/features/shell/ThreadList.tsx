import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, LayoutGroup } from 'motion/react'
import { PlusIcon } from 'lucide-react'
import { useLocation } from 'react-router'
import { NotebookIcon } from '@/components/brand/NotebookIcon'
import { Button } from '@/components/ui/button'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { copy } from '@/copy'
import type { Notebook, Thread } from '@/lib/db'
import { useNotebooksState } from '@/lib/repos/notebooks'
import { buildNotebookTree } from '@/lib/notebook-tree'
import type { NotebookNode } from '@/lib/notebook-tree'
import { listDeletedThreads, purgeDeleted, useThreads } from '@/lib/repos/threads'
import { DeleteNotebookDialog, NotebookDialog } from './NotebookDialog'
import { NotebookGroup } from './NotebookGroup'
import { ThreadItem } from './ThreadItem'
import { PURGE_GRACE_MS, schedulePendingPurges, UNDO_WINDOW_MS } from './thread-delete'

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
  if (updatedAt >= localDaysAgo(todayStart, 8)) return 'week'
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
const buildSections = (
  threads: readonly Thread[],
  notebooks: readonly Notebook[],
  notebooksLoaded: boolean,
  todayStart: number,
): Sections => {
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
    } else if (notebooksLoaded) {
      // Dangling folder reference (hand-edited import): never hide the chat;
      // show it under loose chats instead. While notebooks are still loading,
      // wait a tick so folder chats don't flash as loose.
      loose[looseBucket(thread.updatedAt, todayStart)].push(thread)
    }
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
 * Sidebar "copy shelf": Pinned · Folders (collapsible groups with custom icon +
 * colour) · Loose chats bucketed by local day. Collapsed desktop rail keeps the
 * folder icons one tap away.
 */
export function ThreadList({ onNavigate }: ThreadListProps) {
  const threads = useThreads()
  const notebooksState = useNotebooksState()
  const notebooks = useMemo(() => notebooksState ?? [], [notebooksState])
  const notebooksLoaded = notebooksState !== undefined
  const { pathname } = useLocation()
  const { setOpen } = useSidebar()
  const [todayStart, setTodayStart] = useState(() => startOfLocalDay(Date.now()))
  const [notebookDialog, setNotebookDialog] = useState<{ notebook: Notebook | null } | null>(
    null,
  )
  const [deleteTarget, setDeleteTarget] = useState<Notebook | null>(null)

  // Reload safety: purge chats past their undo window + grace, then reschedule
  // timers for those still inside it so each purges after its own remaining window.
  useEffect(() => {
    void (async () => {
      await purgeDeleted(Date.now() - UNDO_WINDOW_MS - PURGE_GRACE_MS)
      schedulePendingPurges(await listDeletedThreads())
    })()
  }, [])

  // Re-bucket the loose chat timeline when the local day rolls over in a long-lived tab.
  useEffect(() => {
    const refresh = () => {
      const next = startOfLocalDay(Date.now())
      setTodayStart((current) => (current === next ? current : next))
    }
    const timer = window.setInterval(refresh, 60_000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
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

  const sections = useMemo(
    () => buildSections(threads, notebooks, notebooksLoaded, todayStart),
    [threads, notebooks, notebooksLoaded, todayStart],
  )
  const notebookTree = useMemo(() => buildNotebookTree(notebooks), [notebooks])
  const groupByNotebook = useMemo(
    () => new Map(sections.notebookGroups.map((group) => [group.notebook.id, group])),
    [sections.notebookGroups],
  )

  const openCreate = useCallback(() => setNotebookDialog({ notebook: null }), [])
  const openEdit = useCallback(
    (notebook: Notebook) => setNotebookDialog({ notebook }),
    [],
  )
  const openDelete = useCallback((notebook: Notebook) => setDeleteTarget(notebook), [])

  function renderNotebookBranch(node: NotebookNode): ReactNode {
    const group = groupByNotebook.get(node.notebook.id)
    return (
      <NotebookGroup
        key={node.notebook.id}
        notebook={node.notebook}
        threads={group?.threads ?? []}
        notebooks={notebooks}
        activeThreadId={activeThreadId}
        onNavigate={onNavigate}
        onEdit={openEdit}
        onDelete={openDelete}
      >
        {node.children.length > 0 ? node.children.map(renderNotebookBranch) : null}
      </NotebookGroup>
    )
  }

  const looseCount = LOOSE_BUCKETS.reduce(
    (total, bucket) => total + sections.loose[bucket].length,
    0,
  )

  return (
    <>
      <div
        data-slot="thread-list"
        className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden"
      >
        <LayoutGroup>
          {sections.pinned.length > 0 ? (
            <SidebarGroup className="px-2 py-1.5" data-section="pinned">
              <SidebarGroupLabel className="h-auto px-2 py-1 font-hand text-sm font-bold tracking-wide text-sidebar-foreground/80">
                {copy.sidebar.pinnedHeader}
              </SidebarGroupLabel>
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

          <SidebarGroup className="px-2 py-1.5" data-section="notebooks">
            <div className="flex min-w-0 items-center justify-between gap-1.5 px-1">
              <SidebarGroupLabel className="h-auto min-w-0 flex-1 px-1 py-1 font-hand text-sm font-bold tracking-wide text-sidebar-foreground/80">
                {copy.sidebar.notebooks}
              </SidebarGroupLabel>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-11 shrink-0 gap-1 rounded-xl border border-dashed border-sidebar-border/90 px-2.5 text-[0.72rem] font-semibold text-sidebar-foreground/85 hover:border-sidebar-border hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                aria-label={copy.notebooks.createLabel}
                onClick={openCreate}
              >
                <PlusIcon aria-hidden="true" className="size-3.5" />
                {copy.sidebar.newFolderAction}
              </Button>
            </div>
            <SidebarGroupContent>
              {notebookTree.length === 0 ? (
                <p className="mx-1 my-1 min-w-0 rounded-xl border border-dashed border-sidebar-border/80 px-3 py-2.5 font-hand text-xs leading-relaxed text-sidebar-foreground/80 wrap-break-word">
                  {copy.sidebar.notebooksPlaceholder}
                </p>
              ) : (
                <div className="flex min-w-0 flex-col gap-0.5">
                  {notebookTree.map(renderNotebookBranch)}
                </div>
              )}
            </SidebarGroupContent>
          </SidebarGroup>

          {looseCount > 0 ? (
            <SidebarGroup className="px-2 py-1.5" data-section="loose">
              <SidebarGroupLabel className="h-auto px-2 py-1 font-hand text-sm font-bold tracking-wide text-sidebar-foreground/80">
                {copy.sidebar.looseChats}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                {LOOSE_BUCKETS.map((bucket) => {
                  const bucketThreads = sections.loose[bucket]
                  if (bucketThreads.length === 0) return null
                  return (
                    <div key={bucket} data-bucket={bucket} className="min-w-0">
                      <div className="px-2 pt-2 pb-0.5 font-hand text-xs font-bold tracking-wide text-sidebar-foreground/75">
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
              className="mx-3 my-1 min-w-0 rounded-xl border border-dashed border-sidebar-border/80 px-3 py-2.5 font-hand text-xs leading-relaxed text-sidebar-foreground/80 wrap-break-word"
            >
              {copy.sidebar.emptyThreads}
            </p>
          ) : null}
        </LayoutGroup>
      </div>

      <div
        data-slot="folder-rail"
        className="hidden min-w-0 flex-col items-center gap-1 px-1 py-2 group-data-[collapsible=icon]:flex"
      >
        <SidebarMenu>
          {notebookTree.slice(0, 6).map(({ notebook }) => (
            <SidebarMenuItem key={notebook.id}>
              <SidebarMenuButton
                type="button"
                size="lg"
                onClick={() => setOpen(true)}
                tooltip={notebook.name}
                aria-label={notebook.name}
                className="size-11! justify-center rounded-xl p-0!"
              >
                <NotebookIcon
                  icon={notebook.icon}
                  emoji={notebook.emoji}
                  colorIndex={notebook.colorIndex}
                  size="sm"
                />
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
          <SidebarMenuItem>
            <SidebarMenuButton
              type="button"
              size="lg"
              onClick={() => {
                setOpen(true)
                openCreate()
              }}
              tooltip={copy.notebooks.createLabel}
              aria-label={copy.notebooks.createLabel}
              className="size-11! justify-center rounded-xl p-0!"
            >
              <PlusIcon aria-hidden="true" />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </div>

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
    </>
  )
}
