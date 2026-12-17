// src/features/shell/MoveToFolderMenu.tsx, folder picker items shared by the
// chat row menu and the /chats bulk bar.
import { useMemo, useState } from 'react'
import { CheckIcon, FolderMinusIcon, FolderPlusIcon } from 'lucide-react'
import { NotebookIcon } from '@/components/brand/NotebookIcon'
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { copy } from '@/copy'
import type { Notebook, Thread } from '@/lib/db'
import { buildNotebookTree } from '@/lib/notebook-tree'

/** Show the filter box once the learner has more folders than this. */
const FILTER_THRESHOLD = 6

export type MoveToFolderMenuProps = {
  threads: readonly Thread[]
  notebooks: readonly Notebook[]
  /** Called with the target folder id (`null` = no folder). */
  onMoved: (threads: readonly Thread[], folderId: string | null) => void
  /** Opens the create-folder flow hosted by `useMoveToFolder`. */
  onCreateFolder: (threads: readonly Thread[]) => void
}

/**
 * Items for a dropdown menu (content or submenu content): optional filter,
 * nested folders indented by depth with a check on the current one, "folder
 * se nikaal" when relevant, and "naya folder bana ke bhej".
 */
export function MoveToFolderMenu({
  threads,
  notebooks,
  onMoved,
  onCreateFolder,
}: MoveToFolderMenuProps) {
  const [filter, setFilter] = useState('')

  const flat = useMemo(() => {
    const out: { notebook: Notebook; depth: number }[] = []
    const walk = (nodes: ReturnType<typeof buildNotebookTree>, depth: number) => {
      for (const node of nodes) {
        out.push({ notebook: node.notebook, depth })
        walk(node.children, depth + 1)
      }
    }
    walk(buildNotebookTree(notebooks), 0)
    return out
  }, [notebooks])

  const query = filter.trim().toLowerCase()
  const visible = query
    ? flat.filter(({ notebook }) => notebook.name.toLowerCase().includes(query))
    : flat
  const anyInFolder = threads.some((thread) => (thread.notebookId ?? null) !== null)
  const allInFolder = (folderId: string) =>
    threads.length > 0 && threads.every((thread) => (thread.notebookId ?? null) === folderId)

  return (
    <>
      {notebooks.length > FILTER_THRESHOLD ? (
        <div className="px-1 pb-1" onKeyDown={(event) => event.stopPropagation()}>
          <Input
            autoFocus
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder={copy.sidebar.folderFilter}
            aria-label={copy.sidebar.folderFilter}
            className="h-8 text-base md:text-sm"
          />
        </div>
      ) : null}
      {visible.map(({ notebook, depth }) => (
        <DropdownMenuItem
          key={notebook.id}
          className="min-h-11 sm:min-h-9"
          style={{ paddingLeft: `${6 + depth * 14}px` }}
          onClick={() => onMoved(threads, notebook.id)}
        >
          <NotebookIcon
            icon={notebook.icon}
            emoji={notebook.emoji}
            colorIndex={notebook.colorIndex}
            size="sm"
          />
          <span className="min-w-0 flex-1 truncate">{notebook.name}</span>
          {allInFolder(notebook.id) ? <CheckIcon aria-hidden="true" /> : null}
        </DropdownMenuItem>
      ))}
      {visible.length === 0 && query ? (
        <p className="min-w-0 px-2 py-1.5 text-xs text-muted-foreground wrap-break-word">
          {copy.sidebar.folderFilterEmpty}
        </p>
      ) : null}
      {anyInFolder ? (
        <DropdownMenuItem className="min-h-11 sm:min-h-9" onClick={() => onMoved(threads, null)}>
          <FolderMinusIcon aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate">{copy.sidebar.removeFromFolder}</span>
        </DropdownMenuItem>
      ) : null}
      {notebooks.length > 0 || anyInFolder ? <DropdownMenuSeparator /> : null}
      <DropdownMenuItem className="min-h-11 sm:min-h-9" onClick={() => onCreateFolder(threads)}>
        <FolderPlusIcon aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{copy.sidebar.newFolderAndMove}</span>
      </DropdownMenuItem>
    </>
  )
}
