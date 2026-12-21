// Lazy wrapper around PersonaAvatar so empty states and desk scenes only
// load the pixel-character art when a non-NiNi character is actually shown.
import { lazy, Suspense } from 'react'
import { cn } from 'cn'
import type { PersonaConfig } from '@shared/types'

const PersonaAvatar = lazy(() =>
  import('./PersonaAvatar').then((module) => ({ default: module.PersonaAvatar })),
)

export type CastAvatarProps = {
  persona: PersonaConfig
  className?: string
}

/**
 * The active cast character for empty-state art. Same size and frame as the
 * `Mascot` it replaces (`size="default"` lets the caller's size classes win
 * for every avatar type); shows a quiet paper circle while the character art
 * arrives.
 */
export function CastAvatar({ persona, className }: CastAvatarProps) {
  return (
    <Suspense
      fallback={
        <span
          aria-hidden="true"
          className={cn('inline-block shrink-0 rounded-full bg-paper opacity-60', className)}
        />
      }
    >
      <PersonaAvatar persona={persona} size="default" interactive className={className} />
    </Suspense>
  )
}
