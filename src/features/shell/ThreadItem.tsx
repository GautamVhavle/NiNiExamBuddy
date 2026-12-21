import { memo, useEffect, useRef, useState } from 'react'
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
import { formatAgo } from '@/lib/time-ago'
import {
  THREAD_DRAG_CURSOR_CLASS,
  THREAD_DRAG_MIME,
  useFinePointer,
} from './thread-dnd'
import { ThreadActionsMenu } from './ThreadActionsMenu'
import { ThreadRenameInput } from './ThreadRenameInput'
import type { ThreadRenameOutcome } from './ThreadRenameInput'

/** `⋯` reveal classes: always visible on touch, hover/focus-revealed on desktop mouse. */
const MENU_TRIGGER =
  'thread-menu absolute top-1/2 right-0 size-11 -translate-y-1/2 rounded-xl text-sidebar-foreground/85 transition-opacity opacity-100 md:pointer-fine:size-7 md:pointer-fine:opacity-0 md:pointer-fine:group-hover/thread-item:opacity-100 md:pointer-fine:group-focus-within/thread-item:opacity-100 md:pointer-fine:aria-expanded:opacity-100'

export type ThreadItemProps = {
  thread: Thread
  notebooks: readonly Notebook[]
  active: boolean
  onNavigate: () => void
  /** Shared clock for the relative time; ThreadList refreshes it every minute. */
  now: number
}

/**
 * One chat row: folder-colour dot (or pin) in a consistent marker slot, active
 * highlighter tint, pending-title shimmer, relative time on fine pointers,
 * inline rename (clear edit frame, empty error, focus returns to the menu
 * trigger on save or cancel) and the `⋯` actions menu (rename, pin/unpin, move
 * to folder, delete with 5 s undo). Desktop mouse users can drag the row onto
 * a folder row or the Recent header to file or unfile it.
 */
export const ThreadItem = memo(function ThreadItem({
  thread,
  notebooks,
  active,
  onNavigate,
  now,
}: ThreadItemProps) {
  const { reduced } = useMotionPrefs()
  const finePointer = useFinePointer()
  const [editing, setEditing] = useState(false)
  const [dragging, setDragging] = useState(false)
  const menuTriggerRef = useRef<HTMLButtonElement>(null)
  const restoreFocusRef = useRef(false)

  const pending = thread.titleStatus === 'pending'
  const rawTitle = thread.title.trim()
  const displayTitle = rawTitle ? stripEmDashes(rawTitle) : copy.empty.loading.titlePending
  const notebook = thread.notebookId
    ? notebooks.find((item) => item.id === thread.notebookId)
    : undefined
  const accent = notebook ? notebookAccent(notebook.colorIndex) : 'var(--sidebar-primary)'
  const rowStyle = { '--row-accent': accent } as CSSProperties

  const startRename = () => setEditing(true)

  useEffect(() => {
    if (editing || !restoreFocusRef.current) return
    restoreFocusRef.current = false
    menuTriggerRef.current?.focus()
  }, [editing])

  const handleRenameDone = (outcome: ThreadRenameOutcome) => {
    // A blur means the learner clicked elsewhere; only save/cancel return focus.
    restoreFocusRef.current = outcome !== 'blurred'
    setEditing(false)
  }

  const handleDragStart = (event: DragEvent<HTMLElement>) => {
    if (!finePointer) return
    event.dataTransfer.setData(THREAD_DRAG_MIME, thread.id)
    event.dataTransfer.effectAllowed = 'move'
    setDragging(true)
  }

  const handleDragEnd = () => setDragging(false)

  return (
    <motion.li
      data-slot="thread-item"
      data-active={active ? 'true' : undefined}
      data-dragging={dragging ? 'true' : undefined}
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
        <div className="flex min-h-11 min-w-0 items-center px-2" data-slot="thread-rename-row">
          <ThreadRenameInput
            threadId={thread.id}
            initialTitle={thread.title}
            onDone={handleRenameDone}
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
            onDragEnd={handleDragEnd}
            className={cn(
              'sidebar-thread-row sidebar-row min-w-0 rounded-xl pr-12 pl-2.5 md:pointer-fine:pr-2.5',
              finePointer && THREAD_DRAG_CURSOR_CLASS,
            )}
          >
            <span
              aria-hidden="true"
              data-slot="thread-marker"
              className="flex size-4 shrink-0 items-center justify-center"
            >
              {thread.pinned ? (
                <PinIcon className="size-3.5 shrink-0 text-margin" />
              ) : (
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: accent }}
                />
              )}
            </span>
            <span className="flex min-w-0 flex-1 items-center gap-2 text-left">
              <span
                data-slot="thread-title"
                className={cn(
                  'inline-block min-w-0 max-w-full truncate align-bottom',
                  pending
                    ? reduced
                      ? 'shimmer-none'
                      : 'shimmer motion-reduce:shimmer-none'
                    : !reduced && 'animate-in fade-in duration-150 motion-reduce:animate-none',
                )}
              >
                {displayTitle}
              </span>
              {!pending ? (
                <span
                  data-slot="thread-time"
                  className="ml-auto hidden shrink-0 font-hand text-[0.7rem] leading-none font-bold whitespace-nowrap text-sidebar-foreground/75 tabular-nums md:pointer-fine:inline"
                >
                  {formatAgo(thread.updatedAt, now)}
                </span>
              ) : null}
            </span>
            {thread.pinned ? (
              <span className="sr-only">{copy.sidebar.thread.pinnedBadge}</span>
            ) : null}
          </SidebarMenuButton>

          <ThreadActionsMenu
            thread={thread}
            notebooks={notebooks}
            displayTitle={displayTitle}
            onRename={startRename}
            triggerRef={menuTriggerRef}
            triggerClassName={MENU_TRIGGER}
          />
        </>
      )}
    </motion.li>
  )
})
