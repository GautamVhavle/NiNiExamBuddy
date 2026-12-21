// src/features/shell/ThreadActionsMenu.tsx, the ⋯ menu for one chat: rename,
// pin/unpin, move to folder (with create-new), delete with undo. Shared by the
// sidebar rows and the /chats page.
import type { Ref } from 'react'
import { useNavigate } from 'react-router'
import {
  FolderInputIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PinIcon,
  PinOffIcon,
  Trash2Icon,
} from 'lucide-react'
import { cn } from 'cn'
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
import { copy } from '@/copy'
import type { Notebook, Thread } from '@/lib/db'
import { updateThread } from '@/lib/repos/threads'
import { MoveToFolderMenu } from './MoveToFolderMenu'
import { useMoveToFolder } from './use-move-to-folder'
import { deleteThreadWithUndo } from './thread-delete'

/** Shared row grammar: 44 px on touch, compact 36 px on desktop fine pointers. */
const MENU_ROW =
  'min-h-11 min-w-0 gap-2 rounded-lg px-2 py-1.5 sm:min-h-11 md:pointer-fine:min-h-9'
const MENU_ICON = 'size-4 shrink-0'
const MENU_LABEL = 'min-w-0 flex-1 truncate text-sm'
const MENU_PANEL =
  'min-w-56 max-w-[calc(100vw-1rem)] motion-reduce:animate-none motion-reduce:transition-none'

export type ThreadActionsMenuProps = {
  thread: Thread
  notebooks: readonly Notebook[]
  /** Visible title, used for the trigger's accessible label. */
  displayTitle: string
  /** Starts inline rename (sidebar rows); omit on surfaces without inline editing. */
  onRename?: () => void
  /** Extra classes for the icon trigger (positioning, hover reveal, density). */
  triggerClassName?: string
  /** Focus target for keyboard users after inline rename ends. */
  triggerRef?: Ref<HTMLButtonElement>
  align?: 'start' | 'end'
  /** Called after the chat was soft-deleted (e.g. to clear selection). */
  onDeleted?: () => void
}

/** `⋯` trigger + actions menu for one chat row. */
export function ThreadActionsMenu({
  thread,
  notebooks,
  displayTitle,
  onRename,
  triggerClassName,
  triggerRef,
  align = 'end',
  onDeleted,
}: ThreadActionsMenuProps) {
  const navigate = useNavigate()
  const move = useMoveToFolder()

  const handleDelete = () => {
    void deleteThreadWithUndo(thread).then((deleted) => {
      if (!deleted) return
      // The deleted chat's own route must not stay open while it is soft-deleted.
      if (window.location.pathname === `/c/${thread.id}`) navigate('/chat')
      onDeleted?.()
    })
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              ref={triggerRef}
              type="button"
              variant="ghost"
              size="icon-lg"
              className={triggerClassName}
              aria-label={`${copy.sidebar.thread.actionsLabel}: ${displayTitle}`}
            />
          }
        >
          <MoreHorizontalIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align={align} className={MENU_PANEL}>
          {onRename ? (
            <DropdownMenuItem className={MENU_ROW} onClick={onRename}>
              <PencilIcon aria-hidden="true" className={MENU_ICON} />
              <span className={MENU_LABEL}>{copy.sidebar.thread.rename}</span>
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            className={MENU_ROW}
            onClick={() =>
              void updateThread(thread.id, {
                pinned: !thread.pinned,
                updatedAt: thread.updatedAt,
              })
            }
          >
            {thread.pinned ? (
              <PinOffIcon aria-hidden="true" className={MENU_ICON} />
            ) : (
              <PinIcon aria-hidden="true" className={MENU_ICON} />
            )}
            <span className={MENU_LABEL}>
              {thread.pinned ? copy.sidebar.thread.unpin : copy.sidebar.thread.pin}
            </span>
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className={MENU_ROW}>
              <FolderInputIcon aria-hidden="true" className={MENU_ICON} />
              <span className={MENU_LABEL}>{copy.sidebar.thread.moveToNotebook}</span>
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent
              sideOffset={4}
              className={cn(MENU_PANEL, 'border border-border')}
            >
              <MoveToFolderMenu
                threads={[thread]}
                notebooks={notebooks}
                onMoved={(targets, folderId) => void move.moveThreads(targets, folderId)}
                onCreateFolder={move.createFolderFor}
              />
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSeparator className="-mx-1 my-1" />
          <DropdownMenuItem
            variant="destructive"
            className={MENU_ROW}
            onClick={handleDelete}
          >
            <Trash2Icon aria-hidden="true" className={MENU_ICON} />
            <span className={MENU_LABEL}>{copy.sidebar.thread.delete}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {move.dialog}
    </>
  )
}
