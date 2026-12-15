// src/features/personas/PersonaAvatar.tsx — lightweight character art used by
// chat turns and previews without pulling the picker's menus into the chunk.
import { cn } from 'cn'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import type { PersonaConfig } from '@shared/types'
import { Mascot } from '@/components/brand/Mascot'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'

export type PersonaAvatarProps = {
  persona: PersonaConfig
  size?: 'sm' | 'default' | 'lg'
  thinking?: boolean
  className?: string
}

/**
 * Character art: NiNi is the mascot; built-ins use `/assets/personas/<id>.svg`;
 * customs use `avatar` (uploaded data URL or preset path) with an emoji fallback.
 */
export function PersonaAvatar({
  persona,
  size = 'default',
  thinking = false,
  className,
}: PersonaAvatarProps) {
  if (persona.id === DEFAULT_PERSONA_ID) {
    return (
      <Mascot
        mood={thinking ? 'thinking' : 'default'}
        size={size}
        className={className}
      />
    )
  }

  const src =
    persona.avatar ?? (persona.builtIn ? `/assets/personas/${persona.id}.svg` : undefined)

  return (
    <Avatar size={size} className={cn('bg-paper after:border-foreground/30', className)}>
      {src ? (
        <AvatarImage src={src} alt="" className="object-contain p-0.5" />
      ) : null}
      <AvatarFallback className="bg-paper font-hand text-foreground">
        {persona.emoji || '🙂'}
      </AvatarFallback>
    </Avatar>
  )
}
