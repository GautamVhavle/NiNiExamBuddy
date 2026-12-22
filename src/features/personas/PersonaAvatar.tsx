// src/features/personas/PersonaAvatar.tsx, lightweight character art used by
// chat turns and previews without pulling the picker's menus into the chunk.
import type { RefObject } from 'react'
import { cn } from 'cn'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import type { PersonaConfig } from '@shared/types'
import { Mascot } from '@/components/brand/Mascot'
import type { NiniCatHandle } from '@/components/brand/NiniCat'
import { PixelBuddy } from '@/components/brand/PixelBuddy'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { copy } from '@/copy'
import { personaPixelCharacter, isLegacyPersonaAvatar } from '@/lib/pixel-buddies/avatar'

export type PersonaAvatarProps = {
  persona: PersonaConfig
  size?: 'sm' | 'default' | 'lg'
  thinking?: boolean
  /** Taps play NiNi's tricks or poke a pixel character. */
  interactive?: boolean
  /** Handle to NiNi's cat controller (used when a parent button owns the click). */
  niniRef?: RefObject<NiniCatHandle | null>
  className?: string
}

const PIXEL_SIZE: Record<NonNullable<PersonaAvatarProps['size']>, string> = {
  sm: 'size-8',
  default: 'size-11',
  lg: 'size-12',
}

const FALLBACK_TEXT: Record<NonNullable<PersonaAvatarProps['size']>, string> = {
  sm: 'text-xl',
  default: 'text-2xl',
  lg: 'text-3xl',
}

/**
 * Character art: NiNi is the interactive hero pixel cat; the five teaching
 * personas, custom `pixel:<buddy>` avatars and legacy `/assets/personas/*`
 * presets animate with the pixel engine; uploaded images use `avatar` with an
 * emoji fallback.
 */
export function PersonaAvatar({
  persona,
  size = 'default',
  thinking = false,
  interactive = false,
  niniRef,
  className,
}: PersonaAvatarProps) {
  if (persona.id === DEFAULT_PERSONA_ID) {
    return (
      <Mascot
        mood={thinking ? 'thinking' : 'default'}
        size={size}
        interactive={interactive}
        niniRef={niniRef}
        className={className}
      />
    )
  }

  const pixelCharacter = personaPixelCharacter(persona)
  if (pixelCharacter) {
    return (
      <span
        data-slot="persona-avatar"
        data-pixel={pixelCharacter}
        className={cn(
          'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-paper after:pointer-events-none after:absolute after:inset-0 after:rounded-full after:border after:border-foreground/30',
          PIXEL_SIZE[size],
          className,
        )}
      >
        <PixelBuddy
          body={pixelCharacter}
          mood={thinking ? 'thinking' : 'idle'}
          fluid
          track
          tappable={interactive}
          decorative={!interactive}
          label={
            interactive
              ? copy.pixelBuddies.pokeLabel.replace('{name}', persona.name)
              : undefined
          }
          className="size-full"
        />
      </span>
    )
  }

  const src = persona.avatar && !isLegacyPersonaAvatar(persona.avatar) ? persona.avatar : undefined

  return (
    <Avatar
      size="default"
      className={cn(
        'relative bg-paper after:border-foreground/30',
        PIXEL_SIZE[size],
        className,
      )}
    >
      {src ? (
        <AvatarImage src={src} alt="" className="object-contain p-0.5" />
      ) : null}
      <AvatarFallback
        className={cn('bg-paper leading-none font-hand text-foreground', FALLBACK_TEXT[size])}
      >
        {persona.emoji || '🙂'}
      </AvatarFallback>
    </Avatar>
  )
}
