import { useRef, useState } from 'react'
import { PixelBuddy, type PixelBuddyHandle } from '@/components/brand/PixelBuddy'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import {
  BUDDY_IDS,
  BUDDY_MOODS,
  BUDDY_REACTIONS,
  type BuddyId,
  type BuddyMood,
  type BuddyReaction,
} from '@/lib/pixel-buddies/types'

/**
 * Kitchen-sink showcase for the interactive pixel buddies: mood switcher,
 * reaction buttons, every character in a tappable grid, and three ready-made
 * usage cases (working, celebrating, sleeping).
 */
export function PixelBuddyShowcase() {
  const [mood, setMood] = useState<BuddyMood>('idle')
  const buddies = useRef<Partial<Record<BuddyId, PixelBuddyHandle | null>>>({})

  const reactAll = (kind: BuddyReaction): void => {
    for (const id of BUDDY_IDS) buddies.current[id]?.react(kind)
  }

  return (
    <div className="@container flex min-w-0 max-w-4xl flex-col gap-4">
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
        aria-label={copy.kitchen.pixelBuddiesGridLabel}
        className="grid grid-cols-2 gap-3 @md:grid-cols-4"
      >
        {BUDDY_IDS.map((id) => (
          <li
            key={id}
            className="flex min-w-0 flex-col items-center gap-1 rounded-lg border border-border bg-card p-2 text-center @md:p-3"
          >
            <PixelBuddy
              ref={(node) => {
                buddies.current[id] = node
              }}
              body={id}
              mood={mood}
              size={128}
              tappable
            />
            <span className="font-display text-base leading-tight text-foreground">
              {copy.pixelBuddies.names[id]}
            </span>
            <span className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {copy.pixelBuddies.roles[id]}
            </span>
          </li>
        ))}
      </ul>

      <div className="flex min-w-0 flex-col gap-2">
        <h3 className="font-sans text-sm font-semibold text-foreground">
          {copy.kitchen.pixelBuddiesUseCasesTitle}
        </h3>
        <p className="min-w-0 text-sm text-muted-foreground wrap-break-word">
          {copy.kitchen.pixelBuddiesUseCasesDescription}
        </p>
        <div className="grid gap-3 @lg:grid-cols-3">
          <div className="flex min-w-0 items-center gap-3 rounded-[6px] border-2 border-foreground/80 bg-sticky p-3 shadow-ink">
            <PixelBuddy body="bulb" mood="working" size={96} tappable className="shrink-0" />
            <p className="min-w-0 font-hand text-sm leading-snug text-foreground wrap-break-word">
              {copy.kitchen.pixelBuddyUseWorking}
            </p>
          </div>
          <div className="flex min-w-0 items-center gap-3 rounded-[6px] border-2 border-foreground/80 bg-paper p-3 shadow-ink">
            <PixelBuddy body="tara" mood="celebrating" size={96} tappable className="shrink-0" />
            <p className="min-w-0 font-hand text-sm leading-snug text-foreground wrap-break-word">
              {copy.kitchen.pixelBuddyUseDone}
            </p>
          </div>
          <div className="flex min-w-0 items-center gap-3 rounded-[6px] border-2 border-foreground/80 bg-card p-3 shadow-ink">
            <PixelBuddy body="cloud" mood="sleeping" size={96} tappable className="shrink-0" />
            <p className="min-w-0 font-hand text-sm leading-snug text-foreground wrap-break-word">
              {copy.kitchen.pixelBuddyUseSleep}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
