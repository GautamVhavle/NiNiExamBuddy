import type * as React from 'react'
import { cn } from 'cn'
import { Mascot, type MascotMood } from '@/components/brand/Mascot'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'

export type EmptyStateProps = {
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  /** Illustration under `/assets/empty/*.svg` (decorative). */
  art?: string
  /** Alternative to `art`: a Mascot mood. */
  mood?: MascotMood
  className?: string
}

/** Illustration + headline + one primary action, built on shadcn `Empty`. */
export function EmptyState({ title, description, actions, art, mood, className }: EmptyStateProps) {
  return (
    <Empty
      data-slot="empty-state"
      className={cn('min-w-0 border border-dashed border-border/70 bg-card/40 px-4 py-8', className)}
    >
      <EmptyHeader className="max-w-md min-w-0">
        {art ? (
          <EmptyMedia className="mb-2">
            <img src={art} alt="" width={200} height={160} className="h-32 w-auto max-w-full object-contain" />
          </EmptyMedia>
        ) : mood ? (
          <EmptyMedia className="mb-2">
            <Mascot mood={mood} size="xl" className="size-16" interactive />
          </EmptyMedia>
        ) : null}
        <EmptyTitle className="min-w-0 font-display text-xl leading-snug wrap-break-word">
          {title}
        </EmptyTitle>
        {description ? (
          <EmptyDescription className="min-w-0 wrap-break-word">{description}</EmptyDescription>
        ) : null}
      </EmptyHeader>
      {actions ? (
        <EmptyContent className="flex-row flex-wrap justify-center gap-2">{actions}</EmptyContent>
      ) : null}
    </Empty>
  )
}
