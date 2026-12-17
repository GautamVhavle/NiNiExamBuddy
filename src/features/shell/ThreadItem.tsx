import { memo, useState } from 'react'
import type { CSSProperties, DragEvent } from 'react'
import { cn } from 'cn'
import { motion } from 'motion/react'
import { NavLink } from 'react-router'
import { PinIcon } from 'lucide-react'
import { stripEmDashes } from '@shared/text'
import { SidebarMenuButton } from '@/components/ui/sidebar'
import { copy } from '@/copy'
import { presets, spring, useMotionPrefs } from '@/lib/motion'
import type { Notebook, Thread } from '@/lib/db'
import { notebookAccent } from '@/lib/notebook-style'
import { THREAD_DRAG_MIME, useFinePointer } from './thread-dnd'
import { ThreadActionsMenu } from './ThreadActionsMenu'
import { ThreadRenameInput } from './ThreadRenameInput'

/** `⋯` reveal classes: always visible on touch, hover/focus-revealed on desktop mouse. */
const MENU_TRIGGER =
  'thread-menu absolute top-1/2 right-0 size-11 -translate-y-1/2 rounded-xl text-sidebar-foreground/85 transition-opacity opacity-100 md:pointer-fine:size-7 md:pointer-fine:opacity-0 md:pointer-fine:group-hover/thread-item:opacity-100 md:pointer-fine:group-focus-within/thread-item:opacity-100 md:pointer-fine:aria-expanded:opacity-100'

export type ThreadItemProps = {
  thread: Thread
  notebooks: readonly Notebook[]
  active: boolean
  onNavigate: () => void
}

/**
 * One chat row: folder-colour dot (or pin), active highlighter tint,
 * pending-title shimmer, inline rename and the `⋯` actions menu (rename,
 * pin/unpin, move to folder, delete with 5 s undo). Desktop mouse users can
 * drag the row onto a folder row to file it.
 */
export const ThreadItem = memo(function ThreadItem({
  thread,
  notebooks,
  active,
  onNavigate,
}: ThreadItemProps) {
  const { reduced } = useMotionPrefs()
  const finePointer = useFinePointer()
  const [editing, setEditing] = useState(false)

  const pending = thread.titleStatus === 'pending'
  const rawTitle = thread.title.trim()
  const displayTitle = rawTitle ? stripEmDashes(rawTitle) : copy.empty.loading.titlePending
  const notebook = thread.notebookId
    ? notebooks.find((item) => item.id === thread.notebookId)
    : undefined
  const accent = notebook ? notebookAccent(notebook.colorIndex) : 'var(--sidebar-primary)'
  const rowStyle = { '--row-accent': accent } as CSSProperties

  const startRename = () => setEditing(true)

  const handleDragStart = (event: DragEvent<HTMLElement>) => {
    if (!finePointer) return
    event.dataTransfer.setData(THREAD_DRAG_MIME, thread.id)
    event.dataTransfer.effectAllowed = 'move'
  }

  return (
    <motion.li
      data-slot="thread-item"
      data-active={active ? 'true' : undefined}
      data-folder-color={notebook?.colorIndex}
      layout={reduced ? false : 'position'}
      layoutId={reduced ? undefined : `thread-row-${thread.id}`}
      transition={spring.gentle}
      variants={presets.listItem}
      initial={reduced ? false : 'hidden'}
      animate="visible"
      exit="exit"
      style={rowStyle}
      className="group/thread-item relative min-w-0"
    >
      {editing ? (
        <div className="flex min-h-11 min-w-0 items-center px-2">
          <ThreadRenameInput
            threadId={thread.id}
            initialTitle={thread.title}
            onDone={() => setEditing(false)}
            className="h-11"
          />
        </div>
      ) : (
        <>
          <SidebarMenuButton
            render={<NavLink to={`/c/${thread.id}`} onClick={onNavigate} />}
            isActive={active}
            aria-current={active ? 'page' : undefined}
            aria-label={
              pending
                ? `${displayTitle}, ${copy.empty.loading.skeletonAria}`
                : undefined
            }
            title={pending ? undefined : displayTitle}
            size="default"
            draggable={finePointer || undefined}
            onDragStart={handleDragStart}
            className="sidebar-thread-row sidebar-row min-w-0 rounded-xl pr-12 pl-2.5 md:pointer-fine:pr-2.5"
          >
            {thread.pinned ? (
              <PinIcon
                aria-hidden="true"
                className="size-3.5 shrink-0 text-margin"
              />
            ) : (
              <span
                aria-hidden="true"
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: accent }}
              />
            )}
            {pending ? (
              <span
                className={cn(
                  'min-w-0 flex-1 truncate text-left',
                  reduced ? 'shimmer-none' : 'shimmer motion-reduce:shimmer-none',
                )}
              >
                {displayTitle}
              </span>
            ) : (
              <span
                className={cn(
                  'min-w-0 flex-1 truncate text-left',
                  !reduced && 'animate-in fade-in duration-150 motion-reduce:animate-none',
                )}
              >
                {displayTitle}
              </span>
            )}
            {thread.pinned ? (
              <span className="sr-only">{copy.sidebar.thread.pinnedBadge}</span>
            ) : null}
          </SidebarMenuButton>

          <ThreadActionsMenu
            thread={thread}
            notebooks={notebooks}
            displayTitle={displayTitle}
            onRename={startRename}
            triggerClassName={cn(MENU_TRIGGER)}
          />
        </>
      )}
    </motion.li>
  )
})
