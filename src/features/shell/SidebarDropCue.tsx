import { FolderInputIcon } from 'lucide-react'
import { cn } from 'cn'
import { copy } from '@/copy'

/**
 * "Yahan chhodo" pill shown on an active sidebar drop target (a folder row or
 * the Recent header) while a chat row hovers it. Purely visual: drag handlers
 * and move semantics stay in NotebookGroup / ThreadList.
 */
export function SidebarDropCue({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-slot="drop-cue"
      className={cn(
        'pointer-events-none absolute top-1/2 right-1.5 inline-flex -translate-y-1/2 items-center gap-1 rounded-md border border-sidebar-primary/60 bg-sidebar px-1.5 py-0.5 font-hand text-[0.7rem] leading-none font-bold whitespace-nowrap text-sidebar-foreground shadow-soft',
        className,
      )}
    >
      <FolderInputIcon aria-hidden="true" className="size-3 shrink-0 text-sidebar-primary" />
      {copy.sidebar.thread.dropHere}
    </span>
  )
}
