// src/features/shell/ThreadActionsMenu.tsx, the ⋯ menu for one chat: rename,
// pin/unpin, move to folder (with create-new), delete with undo. Shared by the
// sidebar rows and the /chats page.
import { useNavigate } from 'react-router'
import {
  FolderInputIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PinIcon,
  PinOffIcon,
  Trash2Icon,
} from 'lucide-react'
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

export type ThreadActionsMenuProps = {
  thread: Thread
  notebooks: readonly Notebook[]
  /** Visible title, used for the trigger's accessible label. */
  displayTitle: string
  /** Starts inline rename (sidebar rows); omit on surfaces without inline editing. */
  onRename?: () => void
  /** Extra classes for the icon trigger (positioning, hover reveal, density). */
  triggerClassName?: string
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
        <DropdownMenuContent align={align} className="min-w-52">
          {onRename ? (
            <DropdownMenuItem className="min-h-11 sm:min-h-9" onClick={onRename}>
              <PencilIcon aria-hidden="true" />
              {copy.sidebar.thread.rename}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            className="min-h-11 sm:min-h-9"
            onClick={() =>
              void updateThread(thread.id, {
                pinned: !thread.pinned,
                updatedAt: thread.updatedAt,
              })
            }
          >
            {thread.pinned ? <PinOffIcon aria-hidden="true" /> : <PinIcon aria-hidden="true" />}
            {thread.pinned ? copy.sidebar.thread.unpin : copy.sidebar.thread.pin}
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className="min-h-11 sm:min-h-9">
              <FolderInputIcon aria-hidden="true" />
              {copy.sidebar.thread.moveToNotebook}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="min-w-52">
              <MoveToFolderMenu
                threads={[thread]}
                notebooks={notebooks}
                onMoved={(targets, folderId) => void move.moveThreads(targets, folderId)}
                onCreateFolder={move.createFolderFor}
              />
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            className="min-h-11 sm:min-h-9"
            onClick={handleDelete}
          >
            <Trash2Icon aria-hidden="true" />
            {copy.sidebar.thread.delete}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {move.dialog}
    </>
  )
}
