import { useRef, useState } from 'react'
import { Logo } from '@/components/brand/Logo'
import { Mascot, MASCOT_MOODS } from '@/components/brand/Mascot'
import { NiniCat, type NiniCatHandle } from '@/components/brand/NiniCat'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import { CAT_TRICKS, type CatMood, type CatTrick } from '@/lib/nini-cat/types'

/**
 * Kitchen-sink showcase for NiNi the hero pixel cat: a big tappable face,
 * every mood, all ten tricks, the interactive logo and the avatar sizes.
 */
export function NiniCatShowcase() {
  const [mood, setMood] = useState<CatMood>('idle')
  const [lastTrick, setLastTrick] = useState<CatTrick | null>(null)
  const catRef = useRef<NiniCatHandle>(null)

  const play = (kind: CatTrick) => {
    const played = catRef.current?.trick(kind) ?? null
    if (played) setLastTrick(played)
  }

  return (
    <div className="@container flex min-w-0 max-w-4xl flex-col gap-5">
      <div className="flex min-w-0 flex-col gap-4 @md:flex-row @md:items-center">
        <button
          type="button"
          aria-label={copy.kitchen.niniCatBigLabel}
          data-slot="nini-cat-hero"
          onClick={(event) => {
            const played = catRef.current?.interact(event.clientX, event.clientY) ?? null
            if (played) setLastTrick(played)
          }}
          className="relative inline-flex size-36 shrink-0 cursor-pointer appearance-none items-center justify-center self-center rounded-full border-0 bg-paper p-0 leading-none shadow-ink outline-none after:pointer-events-none after:absolute after:inset-0 after:rounded-full after:border after:border-foreground/30 motion-safe:transition-transform motion-safe:active:scale-[0.97] focus-visible:inset-ring-2 focus-visible:inset-ring-ring @md:self-start"
        >
          <NiniCat
            ref={catRef}
            mood={mood}
            onTrick={setLastTrick}
            className="pointer-events-none"
          />
        </button>

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex min-w-0 flex-col gap-2">
            <p className="font-hand text-sm font-bold text-muted-foreground">
              {copy.kitchen.niniCatMoodLabel}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {MASCOT_MOODS.map((item) => (
                <Button
                  key={item}
                  type="button"
                  size="sm"
                  variant={mood === item ? 'tab' : 'outline'}
                  aria-pressed={mood === item}
                  className="min-h-11"
                  onClick={() => setMood(item)}
                >
                  {copy.niniCat.moods[item]}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-2">
            <p className="font-hand text-sm font-bold text-muted-foreground">
              {copy.kitchen.niniCatTrickLabel}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {CAT_TRICKS.map((item) => (
                <Button
                  key={item}
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => play(item)}
                >
                  {copy.niniCat.tricks[item]}
                </Button>
              ))}
            </div>
            <p
              role="status"
              className="min-w-0 font-hand text-xs font-bold text-muted-foreground wrap-break-word"
            >
              {copy.kitchen.niniCatTrickHint}{' '}
              {copy.kitchen.niniCatLastTrick.replace(
                '{name}',
                lastTrick ? copy.niniCat.tricks[lastTrick] : '...',
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <p className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.niniCatSizesLabel}
        </p>
        <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-card p-3">
          <Logo />
          <Mascot size="sm" mood={mood} />
          <Mascot size="default" mood={mood} />
          <Mascot size="lg" mood={mood} />
          <Mascot size="xl" mood={mood} interactive onTrick={setLastTrick} />
        </div>
        <p className="min-w-0 font-hand text-xs text-muted-foreground">
          {copy.kitchen.niniCatLogoTricksLabel}
        </p>
      </div>
    </div>
  )
}
