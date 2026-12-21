// Small desk-checklist status mark shared by WorkTrace rows: an inked checkbox
// with a spinner while a step runs and a tick when it is done. Tokens only;
// reduced motion stops the spinner (and the global reduced rule snaps CSS).
import { CheckIcon, LoaderCircleIcon } from 'lucide-react'
import { cn } from 'cn'

export type ChecklistMarkProps = {
  running?: boolean
  className?: string
}

export function ChecklistMark({ running = false, className }: ChecklistMarkProps) {
  return (
    <span
      aria-hidden="true"
      data-slot="checklist-mark"
      data-state={running ? 'running' : 'done'}
      className={cn(
        'flex size-5 shrink-0 items-center justify-center rounded-[5px] border-2 border-foreground/50 bg-paper text-foreground',
        className,
      )}
    >
      {running ? (
        <LoaderCircleIcon className="size-3.5 animate-spin motion-reduce:animate-none" />
      ) : (
        <CheckIcon className="size-3.5" strokeWidth={2.75} />
      )}
    </span>
  )
}
