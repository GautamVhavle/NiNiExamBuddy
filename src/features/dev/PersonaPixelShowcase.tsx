import { useRef, useState } from 'react'
import { BUILT_IN_PERSONAS } from '@shared/personas'
import { PixelBuddy, type PixelBuddyHandle } from '@/components/brand/PixelBuddy'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { PersonaCrew } from '@/features/personas/PersonaCrew'
import { usePersonas } from '@/features/personas/usePersonas'
import {
  BUDDY_MOODS,
  BUDDY_REACTIONS,
  PIXEL_PERSONA_IDS,
  type BuddyMood,
  type BuddyReaction,
  type PixelPersonaId,
} from '@/lib/pixel-buddies/types'

const PIXEL_PERSONAS = PIXEL_PERSONA_IDS.map((id) =>
  BUILT_IN_PERSONAS.find((persona) => persona.id === id),
).filter((persona): persona is NonNullable<typeof persona> => persona !== undefined)

/**
 * Kitchen-sink showcase for the five built-in personas reimagined as original
 * pixel characters, plus the chatbox crew shelf and chat-message avatars.
 */
export function PersonaPixelShowcase() {
  const [mood, setMood] = useState<BuddyMood>('idle')
  const [crewPersona, setCrewPersona] = useState<string>(PIXEL_PERSONA_IDS[0])
  const { get } = usePersonas()
  const handles = useRef<Partial<Record<PixelPersonaId, PixelBuddyHandle | null>>>({})

  const reactAll = (kind: BuddyReaction): void => {
    for (const id of PIXEL_PERSONA_IDS) handles.current[id]?.react(kind)
  }

  const selectedCrewPersona = get(crewPersona)

  return (
    <div className="@container flex min-w-0 max-w-4xl flex-col gap-5">
      <div className="flex min-w-0 flex-col gap-2">
        <p className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.pixelBuddiesMood}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {BUDDY_MOODS.map((item) => (
            <Button
              key={item}
              type="button"
              size="sm"
              variant={mood === item ? 'tab' : 'outline'}
              aria-pressed={mood === item}
              className="min-h-11"
              onClick={() => setMood(item)}
            >
              {copy.pixelBuddies.moods[item]}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <p className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.pixelBuddiesReact}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {BUDDY_REACTIONS.map((item) => (
            <Button
              key={item}
              type="button"
              size="sm"
              variant="outline"
              className="min-h-11"
              onClick={() => reactAll(item)}
            >
              {copy.pixelBuddies.reactions[item]}
            </Button>
          ))}
        </div>
      </div>

      <ul
        aria-label={copy.kitchen.pixelPersonasGridLabel}
        className="grid grid-cols-2 gap-3 @md:grid-cols-3 @lg:grid-cols-5"
      >
        {PIXEL_PERSONAS.map((persona) => (
          <li
            key={persona.id}
            className="flex min-w-0 flex-col items-center gap-1 rounded-lg border border-border bg-card p-2 text-center @md:p-3"
          >
            <PixelBuddy
              ref={(node) => {
                handles.current[persona.id as PixelPersonaId] = node
              }}
              body={persona.id as PixelPersonaId}
              mood={mood}
              size={128}
              tappable
            />
            <span className="font-display text-base leading-tight text-foreground">
              {persona.name}
            </span>
            <span className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {copy.pixelBuddies.roles[persona.id as PixelPersonaId]}
            </span>
          </li>
        ))}
      </ul>

      <div className="flex min-w-0 flex-col gap-2">
        <h3 className="font-sans text-sm font-semibold text-foreground">
          {copy.kitchen.pixelPersonasCrewTitle}
        </h3>
        <p className="min-w-0 text-sm text-muted-foreground wrap-break-word">
          {copy.kitchen.pixelPersonasCrewDescription}
        </p>
        <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-input bg-background p-2">
          <PersonaCrew value={crewPersona} onChange={setCrewPersona} />
          <p
            role="status"
            className="px-1 font-hand text-xs font-bold text-muted-foreground"
          >
            {copy.kitchen.pixelPersonasCrewSelected.replace(
              '{name}',
              selectedCrewPersona.name,
            )}
          </p>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <h3 className="font-sans text-sm font-semibold text-foreground">
          {copy.kitchen.pixelPersonasAvatarsTitle}
        </h3>
        <div className="flex flex-wrap items-end gap-4 rounded-lg border border-border bg-card p-3">
          {PIXEL_PERSONAS.map((persona) => (
            <div key={persona.id} className="flex flex-col items-center gap-1">
              <PersonaAvatar persona={persona} interactive />
              <span className="font-hand text-xs text-muted-foreground">
                {persona.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
