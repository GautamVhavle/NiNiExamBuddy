// src/features/chat/TurnHeader.tsx, shared turn header chrome (Task 4.3):
// character name in the display font, the character role in Kalam and the
// timestamp that reveals on hover/focus for fine pointers while staying
// visible on touch. The MessageHeader data-slot stays intact for RuledSheet.
import type { PersonaConfig } from '@shared/types'
import { cn } from 'cn'
import { MessageHeader } from '@/components/ui/message'
import { personaRoleLine } from './persona-role'
import { turnTimeLabel, turnTimeTitle } from './turn-time'

export type TurnHeaderProps = {
  persona: PersonaConfig
  /** When present, the timestamp reveals on hover/focus (always visible on touch). */
  createdAt?: number
  className?: string
}

export function TurnHeader({ persona, createdAt, className }: TurnHeaderProps) {
  const role = personaRoleLine(persona)

  return (
    <MessageHeader
      data-turn-header="true"
      className={cn(
        'flex min-w-0 max-w-full flex-wrap items-center gap-x-2 gap-y-1',
        className,
      )}
    >
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="min-w-0 font-display text-base leading-none text-foreground wrap-break-word">
          {persona.name}
        </span>
        {role ? (
          <span
            data-slot="character-role"
            className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word"
          >
            {role}
          </span>
        ) : null}
      </span>
      {typeof createdAt === 'number' ? (
        <time
          data-slot="turn-timestamp"
          dateTime={new Date(createdAt).toISOString()}
          title={turnTimeTitle(createdAt)}
          className="ml-auto inline-flex shrink-0 items-center font-hand text-xs leading-none text-muted-foreground tabular-nums transition-opacity duration-150 ease-out motion-reduce:transition-none pointer-fine:opacity-0 pointer-fine:group-hover/message:opacity-100 pointer-fine:group-focus-within/message:opacity-100 pointer-fine:group-has-[[aria-expanded=true]]/message:opacity-100"
        >
          {turnTimeLabel(createdAt)}
        </time>
      ) : null}
    </MessageHeader>
  )
}
