import { memo } from 'react'
import { cn } from 'cn'
import { AnimatePresence } from 'motion/react'
import {
  ChevronRightIcon,
  MoreHorizontalIcon,
  PencilIcon,
  Trash2Icon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SidebarMenu } from '@/components/ui/sidebar'
import { copy } from '@/copy'
import type { Notebook, Thread } from '@/lib/db'
import { useMotionPrefs } from '@/lib/motion'
import { ThreadItem } from './ThreadItem'

/** Notebook colours reuse the highlighter tokens (`colorIndex` 0–2). */
const NOTEBOOK_TINTS = [
  'bg-hl-1 text-hl-ink',
  'bg-hl-2 text-hl-ink',
  'bg-hl-3 text-hl-ink',
] as const

export type NotebookGroupProps = {
  notebook: Notebook
  threads: readonly Thread[]
  notebooks: readonly Notebook[]
  activeThreadId: string | null
  onNavigate: () => void
  onEdit: (notebook: Notebook) => void
  onDelete: (notebook: Notebook) => void
}

/** Collapsible notebook section: emoji + name + active-chat count, then its chats. */
export const NotebookGroup = memo(function NotebookGroup({
  notebook,
  threads,
  notebooks,
  activeThreadId,
  onNavigate,
  onEdit,
  onDelete,
}: NotebookGroupProps) {
  const { reduced } = useMotionPrefs()
  const count = threads.length
  const countLabel = copy.notebooks.countLabel.replace('{count}', String(count))

  return (
    <Collapsible defaultOpen className="group/collapsible min-w-0 rounded-md">
      <div className="flex min-w-0 items-center gap-0.5">
        <CollapsibleTrigger
          render={<button type="button" />}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left text-sm font-medium text-sidebar-foreground outline-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <ChevronRightIcon
            aria-hidden="true"
            className={cn(
              'size-4 shrink-0 text-sidebar-foreground/70 group-data-[open]/collapsible:rotate-90',
              !reduced && 'transition-transform duration-150 motion-reduce:transition-none',
            )}
          />
          <span
            aria-hidden="true"
            className={cn(
              'flex size-7 shrink-0 items-center justify-center rounded-md text-base',
              NOTEBOOK_TINTS[notebook.colorIndex],
            )}
          >
            {notebook.emoji}
          </span>
          <span className="min-w-0 flex-1 truncate">{notebook.name}</span>
          <span
            className="shrink-0 rounded-full px-1.5 py-0.5 text-xs tabular-nums text-sidebar-foreground/70"
            aria-label={countLabel}
          >
            {count}
          </span>
        </CollapsibleTrigger>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="size-11 shrink-0 text-sidebar-foreground/80"
                aria-label={`${copy.notebooks.actionsLabel} — ${notebook.name}`}
              />
            }
          >
            <MoreHorizontalIcon aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-48">
            <DropdownMenuItem className="min-h-11" onClick={() => onEdit(notebook)}>
              <PencilIcon aria-hidden="true" />
              {copy.notebooks.edit}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              className="min-h-11"
              onClick={() => onDelete(notebook)}
            >
              <Trash2Icon aria-hidden="true" />
              {copy.notebooks.delete}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <CollapsibleContent>
        <div className="min-w-0 pl-4">
          {count === 0 ? (
            <p className="min-w-0 px-2 py-1.5 text-xs text-sidebar-foreground/70 wrap-break-word">
              {copy.notebooks.empty}
            </p>
          ) : (
            <SidebarMenu>
              <AnimatePresence initial={false}>
                {threads.map((thread) => (
                  <ThreadItem
                    key={thread.id}
                    thread={thread}
                    notebooks={notebooks}
                    active={activeThreadId === thread.id}
                    onNavigate={onNavigate}
                  />
                ))}
              </AnimatePresence>
            </SidebarMenu>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
})
