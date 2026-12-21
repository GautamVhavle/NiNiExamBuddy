import type * as React from 'react'
import { cn } from 'cn'
import type { PersonaConfig } from '@shared/types'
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
import { CastAvatar } from '@/features/personas/CastAvatar'
import { activeCastPersona } from '@/features/personas/cast-persona'

export type EmptyStateProps = {
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  /** NiNi's mood for the interactive pixel-cat mascot. */
  mood?: MascotMood
  /**
   * Active character to front this empty state instead of NiNi (the default
   * persona from settings). Omit or pass NiNi to keep the default mascot.
   */
  persona?: PersonaConfig | null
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
  persona,
  doodles = false,
  className,
}: EmptyStateProps) {
  const character = activeCastPersona(persona)
  const showMedia = Boolean(mood) || character !== null

  return (
    <Empty
      data-slot="empty-state"
      data-doodles={doodles ? 'true' : undefined}
      data-character={character?.id}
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
        {showMedia ? (
          <EmptyMedia className="mb-2">
            {character ? (
              <CastAvatar persona={character} className="size-20" />
            ) : (
              <Mascot mood={mood} size="xl" className="size-20" interactive />
            )}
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
