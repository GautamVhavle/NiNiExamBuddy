// Calm paper note for quiz generation errors: shocked NiNi, the existing
// user-safe error message (`role="alert"`) and the caller's existing actions
// (retry + cancel in the in-chat sheet, retry + back to app in `/quiz`).
import type { ReactNode } from 'react'
import { cn } from 'cn'
import { Mascot } from '@/components/brand/Mascot'

export type QuizErrorNoteProps = {
  message: string
  className?: string
  children?: ReactNode
}

export function QuizErrorNote({ message, className, children }: QuizErrorNoteProps) {
  return (
    <div
      data-slot="quiz-error-note"
      className={cn(
        'relative w-full max-w-sm min-w-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper text-foreground shadow-ink',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-5 w-0.5 bg-margin"
      />
      <div className="flex min-w-0 flex-col items-center gap-3 py-6 pr-5 pl-10 text-center">
        <Mascot mood="shocked" size="xl" interactive />
        <p
          role="alert"
          className="min-w-0 max-w-xs font-hand text-sm leading-snug text-foreground wrap-break-word [overflow-wrap:anywhere]"
        >
          {message}
        </p>
        {children ? (
          <div className="flex w-full min-w-0 flex-col items-stretch gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center">
            {children}
          </div>
        ) : null}
      </div>
    </div>
  )
}
