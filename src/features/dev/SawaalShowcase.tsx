import { useRef, useState } from 'react'
import { Sawaal, SawaalChar, type SawaalCharHandle } from '@/components/brand/Sawaal'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import {
  SAWAAL_MOODS,
  SAWAAL_REACTIONS,
  type SawaalMood,
  type SawaalReaction,
} from '@/lib/sawaal/types'

/**
 * Kitchen-sink showcase for Sawaal, the faceless question-mark draft on the
 * create card: a big tappable sheet, every mood, every reaction and the sizes.
 */
export function SawaalShowcase() {
  const [mood, setMood] = useState<SawaalMood>('curious')
  const [lastReaction, setLastReaction] = useState<SawaalReaction | null>(null)
  const charRef = useRef<SawaalCharHandle>(null)

  const play = (kind: SawaalReaction) => {
    charRef.current?.react(kind)
    setLastReaction(kind)
  }

  return (
    <div className="@container flex min-w-0 max-w-4xl flex-col gap-5">
      <div className="flex min-w-0 flex-col gap-4 @md:flex-row @md:items-center">
        <button
          type="button"
          aria-label={copy.kitchen.sawaalBigLabel}
          data-slot="sawaal-hero"
          onClick={() => {
            const played = charRef.current?.poke() ?? null
            if (played) setLastReaction(played)
          }}
          className="relative inline-flex size-36 shrink-0 cursor-pointer appearance-none items-center justify-center self-center rounded-full border-0 bg-paper p-0 leading-none shadow-ink outline-none after:pointer-events-none after:absolute after:inset-0 after:rounded-full after:border after:border-foreground/30 motion-safe:transition-transform motion-safe:active:scale-[0.97] focus-visible:inset-ring-2 focus-visible:inset-ring-ring @md:self-start"
        >
          <SawaalChar
            ref={charRef}
            mood={mood}
            onReact={setLastReaction}
            className="pointer-events-none"
          />
        </button>

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <p className="min-w-0 font-hand text-sm leading-relaxed text-muted-foreground wrap-break-word">
            {copy.kitchen.sawaalBible.replace('{name}', copy.sawaal.name)}
          </p>
          <div className="flex min-w-0 flex-col gap-2">
            <p className="font-hand text-sm font-bold text-muted-foreground">
              {copy.kitchen.sawaalMoodLabel}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {SAWAAL_MOODS.map((item) => (
                <Button
                  key={item}
                  type="button"
                  size="sm"
                  variant={mood === item ? 'tab' : 'outline'}
                  aria-pressed={mood === item}
                  className="min-h-11"
                  onClick={() => setMood(item)}
                >
                  {copy.sawaal.moods[item]}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-2">
            <p className="font-hand text-sm font-bold text-muted-foreground">
              {copy.kitchen.sawaalReactionLabel}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {SAWAAL_REACTIONS.map((item) => (
                <Button
                  key={item}
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => play(item)}
                >
                  {copy.sawaal.reactions[item]}
                </Button>
              ))}
            </div>
            <p
              role="status"
              className="min-w-0 font-hand text-xs font-bold text-muted-foreground wrap-break-word"
            >
              {copy.kitchen.sawaalLastReaction.replace(
                '{name}',
                lastReaction ? copy.sawaal.reactions[lastReaction] : '...',
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <p className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.sawaalSizesLabel}
        </p>
        <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-card p-3">
          <Sawaal size="sm" mood={mood} />
          <Sawaal size="default" mood={mood} />
          <Sawaal size="lg" mood={mood} />
          <Sawaal size="xl" mood={mood} />
          <Sawaal size="xl" mood={mood} interactive onReact={setLastReaction} />
        </div>
      </div>
    </div>
  )
}
