import type * as React from 'react'
import { cn } from 'cn'
import { Mascot, type MascotMood } from '@/components/brand/Mascot'
import { ThemeDoodles } from '@/components/experience/ThemeDoodles'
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
  /** NiNi's mood for the interactive pixel-cat mascot. */
  mood?: MascotMood
  /** Optional subtle `ThemeDoodles scene="empty"` backdrop; use sparingly behind mascots. */
  doodles?: boolean
  className?: string
}

/** Mascot + headline + one primary action, built on shadcn `Empty`. */
export function EmptyState({
  title,
  description,
  actions,
  mood,
  doodles = false,
  className,
}: EmptyStateProps) {
  return (
    <Empty
      data-slot="empty-state"
      data-doodles={doodles ? 'true' : undefined}
      className={cn(
        'min-w-0 border border-dashed border-border/70 bg-card/40 px-4 py-8',
        doodles && 'relative isolate overflow-hidden',
        className,
      )}
    >
      {doodles ? (
        <ThemeDoodles
          scene="empty"
          className="pointer-events-none absolute inset-0 z-0 opacity-30"
        />
      ) : null}
      <EmptyHeader className="relative z-10 max-w-md min-w-0">
        {mood ? (
          <EmptyMedia className="mb-2">
            <Mascot mood={mood} size="xl" className="size-20" interactive />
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
        <EmptyContent className="relative z-10 flex-row flex-wrap justify-center gap-2">
          {actions}
        </EmptyContent>
      ) : null}
    </Empty>
  )
}
