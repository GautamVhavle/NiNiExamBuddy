// App-faithful primitives for the landing demos: the same ruled paper,
// highlighter and teacher stamps the real chat and studio use, rebuilt with the
// landing tokens so the previews stay 1:1 with the product.
import type { ReactNode } from 'react'
import { cn } from 'cn'

export type StampTone = 'ok' | 'redo' | 'fail'

const STAMP_TONE_CLASS: Record<StampTone, string> = {
  ok: 'bg-ld-mint text-ld-ink',
  redo: 'bg-ld-blue text-white',
  fail: 'bg-ld-pink text-ld-ink',
}

/** Highlighter swipe for a key term, like bold Markdown in the real chat. */
export function Highlight({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return <mark className={cn('ld-highlight font-bold', className)}>{children}</mark>
}

/** Ruled paper sheet with the red margin line (real `RuledSheet` look). */
export function PaperSheet({
  children,
  className,
  ruled = true,
}: {
  children: ReactNode
  className?: string
  ruled?: boolean
}) {
  return (
    <div
      className={cn(
        'relative rounded-xl border-2 border-ld-ink/80 bg-[#fffdf8] shadow-[4px_4px_0_var(--ld-ink)]',
        ruled && 'ld-sheet',
        className,
      )}
    >
      {children}
    </div>
  )
}

/** Teacher-stamp feedback button (`Stamp` variant="stamp" in the real app). */
export function FeedbackStamp({
  tone,
  pressed = false,
  onClick,
  children,
  className,
}: {
  tone: StampTone
  pressed?: boolean
  onClick?: () => void
  children: ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-9 items-center justify-center rounded-full border-2 border-ld-ink px-3 py-1 font-hand text-xs leading-none font-bold shadow-[3px_3px_0_var(--ld-ink)] transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none sm:text-sm',
        STAMP_TONE_CLASS[tone],
        pressed && 'translate-x-0.5 translate-y-0.5 shadow-none',
        className,
      )}
    >
      {children}
    </button>
  )
}

/** Small paper chip used for meta labels in the app chrome. */
export function PaperPill({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex min-h-6 items-center gap-1 rounded-full border border-ld-ink/15 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-ld-muted uppercase',
        className,
      )}
    >
      {children}
    </span>
  )
}
