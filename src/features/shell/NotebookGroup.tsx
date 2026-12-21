import { memo, useMemo, useState } from 'react'
import type { CSSProperties, DragEvent, ReactNode } from 'react'
import { cn } from 'cn'
import { AnimatePresence, motion } from 'motion/react'
import { Link, useLocation } from 'react-router'
import {
  ChevronRightIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from 'lucide-react'
import { NotebookIcon } from '@/components/brand/NotebookIcon'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SidebarMenu } from '@/components/ui/sidebar'
import { copy } from '@/copy'
import type { Notebook, Thread } from '@/lib/db'
import { spring, useMotionPrefs } from '@/lib/motion'
import { notebookAccent, notebookTint } from '@/lib/notebook-style'
import { notebookPath } from '@/lib/notebook-tree'
import { useSidebarPrefs } from '@/stores/sidebar-prefs'
import { moveThreadIdToFolder } from './move-threads'
import { SidebarDropCue } from './SidebarDropCue'
import { isThreadDrag, THREAD_DRAG_MIME, useFinePointer } from './thread-dnd'
import { ThreadItem } from './ThreadItem'

export type NotebookGroupProps = {
  notebook: Notebook
  /** Every chat in this folder (pinned included, so the count stays truthful). */
  threads: readonly Thread[]
  notebooks: readonly Notebook[]
  activeThreadId: string | null
  onNavigate: () => void
  onEdit: (notebook: Notebook) => void
  onDelete: (notebook: Notebook) => void
  /** Shared clock for inline row relative times. */
  now: number
  /** Static drop-active preview for the kitchen sink; real drag state stays local. */
  dropPreview?: boolean
  /** Nested subfolder branches rendered inside this folder's collapsible body. */
  children?: ReactNode
}

/**
 * One folder row: chevron toggle (expands inline to its chats, remembered in
 * `useSidebarPrefs`), the folder name links to its workspace `/f/:id`, and a
 * `+` starts a new chat in it. Drop target for dragged chat rows.
 */
export const NotebookGroup = memo(function NotebookGroup({
  notebook,
  threads,
  notebooks,
  activeThreadId,
  onNavigate,
  onEdit,
  onDelete,
  now,
  dropPreview = false,
  children,
}: NotebookGroupProps) {
  const { reduced } = useMotionPrefs()
  const { pathname } = useLocation()
  const open = useSidebarPrefs((state) => state.expandedFolders[notebook.id] ?? false)
  const setFolderExpanded = useSidebarPrefs((state) => state.setFolderExpanded)
  const count = threads.length
  const countLabel = copy.notebooks.countLabel.replace('{count}', String(count))
  const accent = notebookAccent(notebook.colorIndex)
  const containsActive = threads.some((thread) => thread.id === activeThreadId)
  const rawPageFolder = pathname.startsWith('/f/')
    ? (pathname.slice(3).split('/')[0] ?? '')
    : ''
  let pageFolderId = ''
  if (rawPageFolder) {
    try {
      pageFolderId = decodeURIComponent(rawPageFolder)
    } catch {
      pageFolderId = rawPageFolder
    }
  }
  const onFolderPage =
    pageFolderId.length > 0 &&
    notebookPath(notebooks, pageFolderId).some((item) => item.id === notebook.id)
  const style = { '--folder-accent': accent } as CSSProperties
  const inlineThreads = useMemo(() => threads.filter((thread) => !thread.pinned), [threads])
  const finePointer = useFinePointer()
  const [dropActive, setDropActive] = useState(false)
  const dropVisible = dropActive || dropPreview

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!finePointer || !isThreadDrag(event)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    if (!dropActive) setDropActive(true)
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    setDropActive(false)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!finePointer || !isThreadDrag(event)) return
    event.preventDefault()
    setDropActive(false)
    const threadId = event.dataTransfer.getData(THREAD_DRAG_MIME)
    if (threadId) void moveThreadIdToFolder(threadId, notebook.id)
  }

  return (
    <Collapsible
      open={open}
      onOpenChange={(next) => setFolderExpanded(notebook.id, next)}
      className="group/collapsible min-w-0"
    >
      <div
        data-slot="folder-row"
        data-active={containsActive || onFolderPage ? 'true' : undefined}
        data-drop-active={dropVisible ? 'true' : undefined}
        style={style}
        className="sidebar-folder-row sidebar-row sidebar-drop-target sidebar-drop-scale group/folder-row relative flex min-w-0 items-center gap-0 rounded-xl"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <CollapsibleTrigger
          render={<button type="button" />}
          aria-label={copy.folders.toggleChats}
          title={copy.folders.toggleChats}
          className="flex size-11 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/75 outline-none hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring md:pointer-fine:size-7"
        >
          <motion.span
            aria-hidden="true"
            initial={false}
            animate={{ rotate: open ? 90 : 0 }}
            transition={reduced ? { duration: 0 } : spring.snappy}
            className="inline-flex shrink-0"
          >
            <ChevronRightIcon className="size-4 shrink-0" />
          </motion.span>
        </CollapsibleTrigger>

        <Link
          to={`/f/${encodeURIComponent(notebook.id)}`}
          onClick={onNavigate}
          title={notebook.name}
          className="flex min-w-0 flex-1 items-center gap-1.5 self-stretch rounded-lg px-1 text-left text-sm font-medium text-sidebar-foreground outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <NotebookIcon
            icon={notebook.icon}
            emoji={notebook.emoji}
            colorIndex={notebook.colorIndex}
            size="sm"
          />
          <span className="min-w-0 flex-1 truncate">{notebook.name}</span>
        </Link>

        <span
          className="folder-count pointer-coarse:hidden shrink-0 rounded-full px-1.5 py-0.5 text-[0.68rem] font-semibold tabular-nums text-sidebar-foreground transition-opacity"
          style={{ backgroundColor: notebookTint(notebook.colorIndex, 20) }}
          aria-label={countLabel}
        >
          {count}
        </span>

        <div className="folder-actions flex shrink-0 items-center gap-0.5">
          <Link
            to={`/chat?folder=${encodeURIComponent(notebook.id)}`}
            onClick={onNavigate}
            aria-label={copy.folders.newChatHereAria.replace('{name}', notebook.name)}
            title={copy.folders.newChatHere}
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'icon-lg' }),
              'size-11 shrink-0 rounded-lg text-sidebar-foreground/85 md:pointer-fine:size-7',
            )}
          >
            <PlusIcon aria-hidden="true" />
          </Link>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="size-11 shrink-0 rounded-lg text-sidebar-foreground/85 md:pointer-fine:size-7"
                  aria-label={`${copy.notebooks.actionsLabel}: ${notebook.name}`}
                />
              }
            >
              <MoreHorizontalIcon aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52">
              <DropdownMenuItem
                className="min-h-11 min-w-0 gap-2 rounded-lg px-2 py-1.5 sm:min-h-11"
                onClick={() => onEdit(notebook)}
              >
                <PencilIcon aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-sm">
                  {copy.notebooks.edit}
                </span>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="-mx-1 my-1" />
              <DropdownMenuItem
                variant="destructive"
                className="min-h-11 min-w-0 gap-2 rounded-lg px-2 py-1.5 sm:min-h-11"
                onClick={() => onDelete(notebook)}
              >
                <Trash2Icon aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-sm">
                  {copy.notebooks.delete}
                </span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {dropVisible ? <SidebarDropCue /> : null}
      </div>

      <CollapsibleContent className="sidebar-collapsible-panel">
        <div
          className="mt-0.5 ml-[1.15rem] min-w-0 border-l-2 pl-1.5"
          style={{ borderColor: notebookTint(notebook.colorIndex, 44) }}
        >
          {count === 0 && !children ? (
            <p className="min-w-0 px-2 py-1.5 font-hand text-xs text-sidebar-foreground/80 wrap-break-word">
              {copy.notebooks.empty}
            </p>
          ) : inlineThreads.length > 0 ? (
            <SidebarMenu>
              <AnimatePresence initial={false}>
                {inlineThreads.map((thread) => (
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
          ) : null}
          {children ? <div className="min-w-0 pt-0.5">{children}</div> : null}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
})
