// src/components/experience/DeskNote.tsx, the deterministic daily sticky note
// on NiNi's desk (docs/design-system.md §3, §7 Chat). Same local day always
// shows the same line; Seedha mode holds the plain first pool line. No dismiss.
import { cn } from 'cn'
import { copy, pickLine } from '@/copy'
import { localDateKey, useLocalDate } from '@/lib/desk'

export type DeskNoteProps = {
  className?: string
}

export function DeskNote({ className }: DeskNoteProps) {
  const today = useLocalDate()
  const line = pickLine(copy.rituals.deskNotes, localDateKey(today))

  return (
    <div
      data-slot="desk-note"
      className={cn(
        'relative w-full max-w-sm min-w-0 -rotate-1 rounded-[4px] border-2 border-foreground/70 bg-sticky px-3.5 pt-3 pb-2.5 text-left text-foreground shadow-ink',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="absolute -top-1.5 right-5 h-3 w-9 -rotate-2 rounded-[2px] border border-foreground/20 bg-hl-1/70"
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="min-w-0 font-hand text-xs leading-tight font-bold text-foreground/75">
          {copy.rituals.deskNoteLabel}
        </span>
        <p className="min-w-0 font-hand text-sm leading-snug font-bold wrap-break-word text-foreground">
          {line}
        </p>
      </div>
    </div>
  )
}
