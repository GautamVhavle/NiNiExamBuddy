import { memo, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { cn } from 'cn'
import { motion } from 'motion/react'
import { NavLink } from 'react-router'
import {
  CheckIcon,
  FolderInputIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PinIcon,
  PinOffIcon,
  Trash2Icon,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { SidebarMenuButton } from '@/components/ui/sidebar'
import { copy } from '@/copy'
import { presets, spring, useMotionPrefs } from '@/lib/motion'
import type { Notebook, Thread } from '@/lib/db'
import { purgeDeleted, restoreThread, softDeleteThread, updateThread } from '@/lib/repos/threads'

const UNDO_WINDOW_MS = 5_000
const TITLE_MAX = 80

/** Purge timers survive ThreadItem unmount so a soft-deleted chat can't leave a ghost. */
const purgeTimers = new Map<string, ReturnType<typeof setTimeout>>()

async function deleteThreadWithUndo(thread: Thread): Promise<void> {
  const deleted = await softDeleteThread(thread.id)
  if (!deleted) return
  // Only purge chats soft-deleted before this one's undo window closes.
  const cutoff = Date.now() + UNDO_WINDOW_MS
  let undone = false
  const existing = purgeTimers.get(thread.id)
  if (existing) clearTimeout(existing)
  const timer = setTimeout(() => {
    purgeTimers.delete(thread.id)
    if (!undone) void purgeDeleted(cutoff)
  }, UNDO_WINDOW_MS)
  purgeTimers.set(thread.id, timer)

  toast(copy.toasts.chatDeleted, {
    duration: UNDO_WINDOW_MS,
    action: {
      label: copy.toasts.undo,
      onClick: () => {
        undone = true
        clearTimeout(timer)
        purgeTimers.delete(thread.id)
        void restoreThread(thread.id)
      },
    },
  })
}

export type ThreadItemProps = {
  thread: Thread
  notebooks: readonly Notebook[]
  active: boolean
  onNavigate: () => void
}

/**
 * One chat row: active highlight, pending-title shimmer, inline rename and
 * the `⋯` menu (Rename · Pin/Unpin · Move to notebook · Delete with 5 s undo).
 * The menu trigger is always visible on touch, hover/focus-revealed on desktop.
 */
export const ThreadItem = memo(function ThreadItem({
  thread,
  notebooks,
  active,
  onNavigate,
}: ThreadItemProps) {
  const { reduced } = useMotionPrefs()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(thread.title)
  const inputRef = useRef<HTMLInputElement>(null)
  const finishedRef = useRef(false)
  const editingStartedAt = useRef(0)

  const pending = thread.titleStatus === 'pending'
  const displayTitle = thread.title.trim() || copy.empty.loading.titlePending

  useEffect(() => {
    if (!editing) return
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [editing])

  const startRename = () => {
    finishedRef.current = false
    editingStartedAt.current = Date.now()
    setDraft(thread.title)
    setEditing(true)
  }

  const finishRename = (save: boolean) => {
    if (finishedRef.current) return
    finishedRef.current = true
    setEditing(false)
    if (!save) return
    const next = draft.trim().slice(0, TITLE_MAX)
    if (!next || next === thread.title) return
    void updateThread(thread.id, { title: next, titleStatus: 'manual' })
  }

  const handleBlur = () => {
    if (finishedRef.current) return
    // Closing the menu can restore focus for a beat; keep the editor open and refocus.
    if (Date.now() - editingStartedAt.current < 250) {
      requestAnimationFrame(() => {
        if (!finishedRef.current) inputRef.current?.focus()
      })
      return
    }
    finishRename(true)
  }

  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      finishRename(true)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      event.nativeEvent.stopPropagation()
      finishRename(false)
    }
  }

  const moveTo = (notebookId: string | null) => {
    if ((thread.notebookId ?? null) === notebookId) return
    void updateThread(thread.id, { notebookId })
  }

  return (
    <motion.li
      data-slot="thread-item"
      data-active={active ? 'true' : undefined}
      layout={reduced ? false : 'position'}
      transition={spring.gentle}
      variants={presets.listItem}
      initial={reduced ? false : 'hidden'}
      animate="visible"
      exit="exit"
      className="group/thread-item relative min-w-0"
    >
      {editing ? (
        <div className="flex min-h-11 min-w-0 items-center px-2">
          <Input
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onInputKeyDown}
            onBlur={handleBlur}
            maxLength={TITLE_MAX}
            aria-label={copy.sidebar.thread.renameInputLabel}
            className="h-11 min-w-0 flex-1 text-base md:text-sm"
          />
        </div>
      ) : (
        <>
          <SidebarMenuButton
            render={<NavLink to={`/c/${thread.id}`} onClick={onNavigate} />}
            isActive={active}
            aria-current={active ? 'page' : undefined}
            aria-label={
              pending ? `${displayTitle} — ${copy.empty.loading.skeletonAria}` : undefined
            }
            title={pending ? undefined : displayTitle}
            size="default"
            className="min-h-11 min-w-0 pr-12"
          >
            {thread.pinned ? (
              <PinIcon
                aria-hidden="true"
                className="size-3.5 shrink-0 text-sidebar-foreground/70"
              />
            ) : null}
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

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className={cn(
                    'absolute top-1/2 right-0 size-11 -translate-y-1/2 text-sidebar-foreground/80 transition-opacity',
                    'opacity-100',
                    'md:pointer-fine:opacity-0 md:pointer-fine:group-hover/thread-item:opacity-100 md:pointer-fine:group-focus-within/thread-item:opacity-100 md:pointer-fine:aria-expanded:opacity-100',
                  )}
                  aria-label={`${copy.sidebar.thread.actionsLabel} — ${displayTitle}`}
                />
              }
            >
              <MoreHorizontalIcon aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52">
              <DropdownMenuItem className="min-h-11" onClick={startRename}>
                <PencilIcon aria-hidden="true" />
                {copy.sidebar.thread.rename}
              </DropdownMenuItem>
              <DropdownMenuItem
                className="min-h-11"
                onClick={() => void updateThread(thread.id, { pinned: !thread.pinned })}
              >
                {thread.pinned ? (
                  <PinOffIcon aria-hidden="true" />
                ) : (
                  <PinIcon aria-hidden="true" />
                )}
                {thread.pinned ? copy.sidebar.thread.unpin : copy.sidebar.thread.pin}
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="min-h-11">
                  <FolderInputIcon aria-hidden="true" />
                  {copy.sidebar.thread.moveToNotebook}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="min-w-52">
                  <DropdownMenuItem className="min-h-11" onClick={() => moveTo(null)}>
                    <span className="flex size-4 shrink-0 items-center justify-center">
                      {thread.notebookId === null ? <CheckIcon aria-hidden="true" /> : null}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {copy.sidebar.thread.noNotebook}
                    </span>
                  </DropdownMenuItem>
                  {notebooks.map((notebook) => (
                    <DropdownMenuItem
                      key={notebook.id}
                      className="min-h-11"
                      onClick={() => moveTo(notebook.id)}
                    >
                      <span aria-hidden="true" className="shrink-0">
                        {notebook.emoji}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{notebook.name}</span>
                      {thread.notebookId === notebook.id ? (
                        <CheckIcon aria-hidden="true" />
                      ) : null}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                className="min-h-11"
                onClick={() => void deleteThreadWithUndo(thread)}
              >
                <Trash2Icon aria-hidden="true" />
                {copy.sidebar.thread.delete}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}
    </motion.li>
  )
})
