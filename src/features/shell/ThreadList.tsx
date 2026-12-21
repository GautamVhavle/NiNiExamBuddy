import { useCallback, useEffect, useMemo, useState } from 'react'
import type { DragEvent, ReactNode } from 'react'
import { AnimatePresence, LayoutGroup } from 'motion/react'
import { ChevronRightIcon, PlusIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'
import { copy } from '@/copy'
import type { Notebook } from '@/lib/db'
import { useNotebooksState } from '@/lib/repos/notebooks'
import { buildNotebookTree } from '@/lib/notebook-tree'
import type { NotebookNode } from '@/lib/notebook-tree'
import { listDeletedThreads, purgeDeleted, useThreads } from '@/lib/repos/threads'
import { useSidebarPrefs } from '@/stores/sidebar-prefs'
import { moveThreadIdToFolder } from './move-threads'
import { DeleteNotebookDialog, NotebookDialog } from './NotebookDialog'
import { NotebookGroup } from './NotebookGroup'
import { SidebarSection } from './SidebarSection'
import { ThreadItem } from './ThreadItem'
import { buildSidebarSections, RECENT_LIMIT, visibleFolderIds } from './sidebar-sections'
import { isThreadDrag, THREAD_DRAG_MIME, useFinePointer } from './thread-dnd'
import { PURGE_GRACE_MS, schedulePendingPurges, UNDO_WINDOW_MS } from './thread-delete'

/** Top-level folders shown before the "Saare folders" link. */
const TOP_LEVEL_FOLDER_LIMIT = 5

export type ThreadListProps = {
  /** Closes the mobile sidebar sheet after navigating. */
  onNavigate: () => void
}

/**
 * Sidebar chat shelf: Dil ke kareeb (pinned, never repeated) · Folders
 * (collapsed rows that expand inline) · Recent (every other chat, flat and
 * newest first, folder-coloured dots). Backs both the desktop sidebar and the
 * phone sheet; the /chats page owns search, filters, day buckets and bulk actions.
 */
export function ThreadList({ onNavigate }: ThreadListProps) {
  const threads = useThreads()
  const notebooksState = useNotebooksState()
  const notebooks = useMemo(() => notebooksState ?? [], [notebooksState])
  const notebooksLoaded = notebooksState !== undefined
  const { pathname } = useLocation()
  const [notebookDialog, setNotebookDialog] = useState<{ notebook: Notebook | null } | null>(
    null,
  )
  const [deleteTarget, setDeleteTarget] = useState<Notebook | null>(null)
  const setFolderExpanded = useSidebarPrefs((state) => state.setFolderExpanded)
  const finePointer = useFinePointer()
  const [recentDropActive, setRecentDropActive] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  // Relative times in sidebar rows stay fresh while the sidebar is mounted.
  useEffect(() => {
    const refresh = () => setNow(Date.now())
    const timer = window.setInterval(refresh, 60_000)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  const handleRecentDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!finePointer || !isThreadDrag(event)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    if (!recentDropActive) setRecentDropActive(true)
  }

  const handleRecentDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    setRecentDropActive(false)
  }

  const handleRecentDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!finePointer || !isThreadDrag(event)) return
    event.preventDefault()
    setRecentDropActive(false)
    const threadId = event.dataTransfer.getData(THREAD_DRAG_MIME)
    if (threadId) void moveThreadIdToFolder(threadId, null)
  }

  // Reload safety: purge chats past their undo window + grace, then reschedule
  // timers for those still inside it so each purges after its own remaining window.
  useEffect(() => {
    void (async () => {
      await purgeDeleted(Date.now() - UNDO_WINDOW_MS - PURGE_GRACE_MS)
      schedulePendingPurges(await listDeletedThreads())
    })()
  }, [])

  // Forget expand state for folders that no longer exist.
  const notebookIds = useMemo(() => new Set(notebooks.map((notebook) => notebook.id)), [notebooks])
  useEffect(() => {
    if (!notebooksLoaded) return
    useSidebarPrefs.getState().pruneFolders(notebooks.map((notebook) => notebook.id))
  }, [notebooks, notebooksLoaded])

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

  // Opening a chat inside a folder expands that folder and its ancestors once;
  // the learner can still collapse it afterwards.
  useEffect(() => {
    if (activeThreadId === null || !notebooksLoaded) return
    const active = threads.find((thread) => thread.id === activeThreadId)
    let cursor = active?.notebookId ?? null
    const byId = new Map(notebooks.map((notebook) => [notebook.id, notebook]))
    const seen = new Set<string>()
    while (cursor && !seen.has(cursor)) {
      seen.add(cursor)
      const notebook = byId.get(cursor)
      if (!notebook) break
      if (!useSidebarPrefs.getState().expandedFolders[notebook.id]) {
        setFolderExpanded(notebook.id, true)
      }
      cursor = notebook.parentId ?? null
    }
  }, [activeThreadId, threads, notebooks, notebooksLoaded, setFolderExpanded])

  const sections = useMemo(
    () => buildSidebarSections(threads, notebookIds, notebooksLoaded),
    [threads, notebookIds, notebooksLoaded],
  )
  const notebookTree = useMemo(() => buildNotebookTree(notebooks), [notebooks])
  const expandedFolders = useSidebarPrefs((state) => state.expandedFolders)
  const inlineFolderIds = useMemo(
    () => visibleFolderIds(notebookTree, expandedFolders),
    [notebookTree, expandedFolders],
  )
  // Chats shown inline inside an expanded folder leave Recent while it is open.
  const recentThreads = useMemo(
    () =>
      sections.recent.filter(
        (thread) => thread.notebookId === null || !inlineFolderIds.has(thread.notebookId),
      ),
    [sections.recent, inlineFolderIds],
  )

  const visibleRecent = useMemo(() => recentThreads.slice(0, RECENT_LIMIT), [recentThreads])

  const openCreate = useCallback(() => setNotebookDialog({ notebook: null }), [])
  const openEdit = useCallback(
    (notebook: Notebook) => setNotebookDialog({ notebook }),
    [],
  )
  const openDelete = useCallback((notebook: Notebook) => setDeleteTarget(notebook), [])

  function renderNotebookBranch(node: NotebookNode): ReactNode {
    return (
      <NotebookGroup
        key={node.notebook.id}
        notebook={node.notebook}
        threads={sections.folderThreads.get(node.notebook.id) ?? []}
        notebooks={notebooks}
        activeThreadId={activeThreadId}
        onNavigate={onNavigate}
        onEdit={openEdit}
        onDelete={openDelete}
        now={now}
      >
        {node.children.length > 0 ? node.children.map(renderNotebookBranch) : null}
      </NotebookGroup>
    )
  }

  // Folders holding the active chat always render, even past the visible limit.
  const activeFolderPath = useMemo(() => {
    const ids = new Set<string>()
    if (activeThreadId === null) return ids
    const byId = new Map(notebooks.map((notebook) => [notebook.id, notebook]))
    for (const [folderId, list] of sections.folderThreads) {
      if (!list.some((thread) => thread.id === activeThreadId)) continue
      let cursor: string | null = folderId
      const seen = new Set<string>()
      while (cursor && !seen.has(cursor)) {
        seen.add(cursor)
        ids.add(cursor)
        cursor = byId.get(cursor)?.parentId ?? null
      }
    }
    return ids
  }, [activeThreadId, notebooks, sections.folderThreads])

  const nodeHasActive = (node: NotebookNode): boolean =>
    activeFolderPath.has(node.notebook.id) || node.children.some(nodeHasActive)

  const visibleRoots = notebookTree.filter(
    (node, index) => index < TOP_LEVEL_FOLDER_LIMIT || nodeHasActive(node),
  )
  const hiddenFolders = notebookTree.length > TOP_LEVEL_FOLDER_LIMIT

  return (
    <>
      <nav
        aria-label={copy.sidebar.mobileTitle}
        data-slot="thread-list"
        className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden"
      >
        <LayoutGroup>
          {sections.pinned.length > 0 ? (
            <SidebarSection id="pinned" label={copy.sidebar.pinnedHeader}>
              <div className="px-2">
                <SidebarMenu>
                  <AnimatePresence initial={false}>
                    {sections.pinned.map((thread) => (
                      <ThreadItem
                        key={thread.id}
                        thread={thread}
                        notebooks={notebooks}
                        active={activeThreadId === thread.id}
                        onNavigate={onNavigate}
                        now={now}
                      />
                    ))}
                  </AnimatePresence>
                </SidebarMenu>
              </div>
            </SidebarSection>
          ) : null}

          <SidebarSection
            id="folders"
            label={copy.sidebar.notebooks}
            action={
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                aria-label={copy.notebooks.createLabel}
                title={copy.sidebar.newFolderAction}
                onClick={openCreate}
                className="size-11 shrink-0 rounded-lg text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground md:pointer-fine:size-7"
              >
                <PlusIcon aria-hidden="true" className="size-4" />
              </Button>
            }
          >
            <div className="min-w-0 px-2">
              {notebookTree.length === 0 ? (
                <p className="mx-1 my-1 min-w-0 rounded-xl border border-dashed border-sidebar-border/80 px-3 py-2.5 font-hand text-xs leading-relaxed text-sidebar-foreground/80 wrap-break-word">
                  {copy.sidebar.notebooksPlaceholder}
                </p>
              ) : (
                <div className="flex min-w-0 flex-col gap-0.5">
                  {visibleRoots.map(renderNotebookBranch)}
                  {hiddenFolders ? (
                    <SidebarMenu>
                      <SidebarMenuItem>
                        <SidebarMenuButton
                          render={<Link to="/library" onClick={onNavigate} />}
                          size="default"
                          className="sidebar-row rounded-xl text-sidebar-foreground/80"
                        >
                          <ChevronRightIcon aria-hidden="true" className="size-3.5" />
                          <span className="min-w-0 flex-1 truncate text-xs font-medium">
                            {copy.sidebar.allFolders.replace('{count}', String(notebooks.length))}
                          </span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    </SidebarMenu>
                  ) : null}
                </div>
              )}
            </div>
          </SidebarSection>

          {recentThreads.length > 0 ? (
            <SidebarSection
              id="recent"
              label={copy.sidebar.recent}
              dropActive={recentDropActive}
              headerProps={
                finePointer
                  ? {
                      onDragOver: handleRecentDragOver,
                      onDragLeave: handleRecentDragLeave,
                      onDrop: handleRecentDrop,
                    }
                  : undefined
              }
            >
              <div className="px-2">
                <SidebarMenu>
                  <AnimatePresence initial={false}>
                    {visibleRecent.map((thread) => (
                      <ThreadItem
                        key={thread.id}
                        thread={thread}
                        notebooks={notebooks}
                        active={activeThreadId === thread.id}
                        onNavigate={onNavigate}
                        now={now}
                      />
                    ))}
                  </AnimatePresence>
                </SidebarMenu>
                {recentThreads.length > RECENT_LIMIT ? (
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        render={<Link to="/chats" onClick={onNavigate} />}
                        size="default"
                        className="sidebar-row rounded-xl text-sidebar-foreground/80"
                      >
                        <ChevronRightIcon aria-hidden="true" className="size-3.5" />
                        <span className="min-w-0 flex-1 truncate text-xs font-medium">
                          {copy.sidebar.seeAllChats.replace('{count}', String(threads.length))}
                        </span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                ) : null}
              </div>
            </SidebarSection>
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
      </nav>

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
