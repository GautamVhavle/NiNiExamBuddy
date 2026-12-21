// src/features/shell/MoveToFolderMenu.tsx, folder picker items shared by the
// chat row menu and the /chats bulk bar.
import { useMemo, useState } from 'react'
import { CheckIcon, FolderMinusIcon, FolderPlusIcon, SearchIcon } from 'lucide-react'
import { cn } from 'cn'
import { NotebookIcon } from '@/components/brand/NotebookIcon'
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { copy } from '@/copy'
import type { Notebook, Thread } from '@/lib/db'
import { buildNotebookTree } from '@/lib/notebook-tree'

/** Show the filter box once the learner has more folders than this. */
const FILTER_THRESHOLD = 6

/** Shared row grammar: 44 px target on every pointer, 14 px indent per depth. */
const ROW_CLASS = 'min-h-11 min-w-0 gap-2 rounded-lg px-2 py-1.5 sm:min-h-11'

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
 * nested folders indented by depth with a tinted icon and a check on the
 * current one, "folder se nikaal" when relevant, and "naya folder bana ke bhej".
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
        <div
          className="px-1 pb-1.5"
          onKeyDown={(event) => {
            if (event.key !== 'Escape') event.stopPropagation()
          }}
        >
          <div className="relative min-w-0">
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              autoFocus
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder={copy.sidebar.folderFilter}
              aria-label={copy.sidebar.folderFilter}
              className="h-11 min-w-0 rounded-lg border-2 border-foreground/25 bg-background pr-2.5 pl-8 text-base md:text-base"
            />
          </div>
        </div>
      ) : null}
      {visible.map(({ notebook, depth }) => {
        const current = allInFolder(notebook.id)
        return (
          <DropdownMenuItem
            key={notebook.id}
            data-current={current ? 'true' : undefined}
            className={cn(ROW_CLASS, current && 'bg-accent/60')}
            style={{ paddingLeft: `${8 + depth * 14}px` }}
            onClick={() => onMoved(threads, notebook.id)}
          >
            <NotebookIcon
              icon={notebook.icon}
              emoji={notebook.emoji}
              colorIndex={notebook.colorIndex}
              size="sm"
            />
            <span title={notebook.name} className="min-w-0 flex-1 truncate text-sm">
              {notebook.name}
            </span>
            {current ? (
              <CheckIcon aria-hidden="true" className="ml-auto size-4 shrink-0 text-primary" />
            ) : null}
          </DropdownMenuItem>
        )
      })}
      {visible.length === 0 && query ? (
        <p className="mx-1 my-1 min-w-0 rounded-lg border border-dashed border-foreground/20 px-2.5 py-2 font-hand text-xs leading-snug font-bold text-muted-foreground wrap-break-word">
          {copy.sidebar.folderFilterEmpty}
        </p>
      ) : null}
      {anyInFolder ? (
        <DropdownMenuItem className={ROW_CLASS} onClick={() => onMoved(threads, null)}>
          <FolderMinusIcon aria-hidden="true" className="shrink-0" />
          <span className="min-w-0 flex-1 truncate text-sm">
            {copy.sidebar.removeFromFolder}
          </span>
        </DropdownMenuItem>
      ) : null}
      {notebooks.length > 0 || anyInFolder ? (
        <DropdownMenuSeparator className="-mx-1 my-1" />
      ) : null}
      <DropdownMenuItem className={ROW_CLASS} onClick={() => onCreateFolder(threads)}>
        <FolderPlusIcon aria-hidden="true" className="shrink-0" />
        <span className="min-w-0 flex-1 truncate text-sm">
          {copy.sidebar.newFolderAndMove}
        </span>
      </DropdownMenuItem>
    </>
  )
}
