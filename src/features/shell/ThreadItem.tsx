import { memo, useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import { cn } from 'cn'
import { motion } from 'motion/react'
import { NavLink, useNavigate } from 'react-router'
import {
  CheckIcon,
  FolderInputIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PinIcon,
  PinOffIcon,
  Trash2Icon,
} from 'lucide-react'
import { stripEmDashes } from '@shared/text'
import { NotebookIcon } from '@/components/brand/NotebookIcon'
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
import { notebookAccent } from '@/lib/notebook-style'
import { updateThread } from '@/lib/repos/threads'
import { deleteThreadWithUndo } from './thread-delete'

const TITLE_MAX = 80

export type ThreadItemProps = {
  thread: Thread
  notebooks: readonly Notebook[]
  active: boolean
  onNavigate: () => void
}

/**
 * One chat row: folder-color coding, active highlighter tint, pending-title shimmer,
 * inline rename and the `⋯` menu (Rename · Pin/Unpin · Move to folder · Delete with 5 s undo).
 * The menu trigger is always visible on touch, hover/focus-revealed on desktop.
 */
export const ThreadItem = memo(function ThreadItem({
  thread,
  notebooks,
  active,
  onNavigate,
}: ThreadItemProps) {
  const { reduced } = useMotionPrefs()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(thread.title)
  const inputRef = useRef<HTMLInputElement>(null)
  const finishedRef = useRef(false)
  const editingStartedAt = useRef(0)

  const pending = thread.titleStatus === 'pending'
  const rawTitle = thread.title.trim()
  const displayTitle = rawTitle ? stripEmDashes(rawTitle) : copy.empty.loading.titlePending
  const notebook = thread.notebookId
    ? notebooks.find((item) => item.id === thread.notebookId)
    : undefined
  const accent = notebook ? notebookAccent(notebook.colorIndex) : 'var(--sidebar-primary)'
  const rowStyle = { '--row-accent': accent } as CSSProperties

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
    void updateThread(thread.id, { notebookId, updatedAt: thread.updatedAt })
  }

  const handleDelete = () => {
    void deleteThreadWithUndo(thread).then((deleted) => {
      // The deleted chat's own route must not stay open while it's soft-deleted.
      if (deleted && window.location.pathname === `/c/${thread.id}`) navigate('/chat')
    })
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
              pending
                ? `${displayTitle}, ${copy.empty.loading.skeletonAria}`
                : undefined
            }
            title={pending ? undefined : displayTitle}
            size="default"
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

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className={cn(
                    'thread-menu absolute top-1/2 right-0 size-11 -translate-y-1/2 rounded-xl text-sidebar-foreground/85 transition-opacity md:pointer-fine:size-7',
                    'opacity-100',
                    'md:pointer-fine:opacity-0 md:pointer-fine:group-hover/thread-item:opacity-100 md:pointer-fine:group-focus-within/thread-item:opacity-100 md:pointer-fine:aria-expanded:opacity-100',
                  )}
                  aria-label={`${copy.sidebar.thread.actionsLabel}: ${displayTitle}`}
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
                onClick={() =>
                  void updateThread(thread.id, {
                    pinned: !thread.pinned,
                    updatedAt: thread.updatedAt,
                  })
                }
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
                  {notebooks.map((item) => (
                    <DropdownMenuItem
                      key={item.id}
                      className="min-h-11"
                      onClick={() => moveTo(item.id)}
                    >
                      <NotebookIcon
                        icon={item.icon}
                        emoji={item.emoji}
                        colorIndex={item.colorIndex}
                        size="sm"
                      />
                      <span className="min-w-0 flex-1 truncate">{item.name}</span>
                      {thread.notebookId === item.id ? (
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
                onClick={handleDelete}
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
