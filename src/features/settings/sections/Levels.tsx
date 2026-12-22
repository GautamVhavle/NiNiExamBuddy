// Levels.tsx, Settings › Levels (Task 8.3 + Task 10.4): default level cards
// restyled as speed-vs-depth exam-shop cards. Tier names/labels/blurbs/hints
// stay in shared/tiers.ts + copy; no model names and no limits change.
import { EyeIcon, GaugeIcon } from 'lucide-react'
import { cn } from 'cn'
import { TIERS } from '@shared/tiers'
import type { TierId } from '@shared/types'
import { PageSection } from '@/components/layout/PageSection'
import { Badge } from '@/components/ui/badge'
import { copy } from '@/copy'
import { ChoiceGroup, type ChoiceOption } from '../ChoiceGroup'
import { useSavedFlash } from '../SavedNotice'
import { useSettings } from '@/stores/settings'

const TIER_ORDER: readonly TierId[] = ['chhota', 'medium', 'bada', 'xl', 'baahubali']

/** Ordinal speed/depth steps derived from the existing copy ordering (fast -> slow, shallow -> deep). */
const SPEED_STEPS: Record<TierId, number> = {
  chhota: 5,
  medium: 4,
  bada: 3,
  xl: 2,
  baahubali: 1,
}
const DEPTH_STEPS: Record<TierId, number> = {
  chhota: 1,
  medium: 2,
  bada: 3,
  xl: 4,
  baahubali: 5,
}
const METER_BLOCKS = 5

function TierMeter({
  label,
  steps,
  caption,
  toneClass,
}: {
  label: string
  steps: number
  caption?: string
  toneClass: string
}) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs leading-snug text-muted-foreground">
      <span className="shrink-0 font-hand font-bold text-foreground">{label}</span>
      <span aria-hidden="true" className="inline-flex shrink-0 items-center gap-0.5">
        {Array.from({ length: METER_BLOCKS }, (_, index) => (
          <span
            key={index}
            className={cn(
              'h-1.5 w-2.5 rounded-[1px]',
              index < steps ? toneClass : 'bg-muted',
            )}
          />
        ))}
      </span>
      {caption ? <span className="min-w-0 wrap-break-word">{caption}</span> : null}
    </span>
  )
}

export type TierShopCardsProps = {
  value: TierId
  onChange: (value: TierId) => void
  className?: string
}

/** Presentational exam-shop tier cards on top of the shared ChoiceGroup list. */
export function TierShopCards({ value, onChange, className }: TierShopCardsProps) {
  const section = copy.settings.levels

  const options: ChoiceOption<TierId>[] = TIER_ORDER.map((id) => {
    const tier = TIERS[id]
    const selected = value === id
    return {
      value: id,
      leading: (
        <span className="flex shrink-0 items-center gap-1.5">
          <span className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-1 px-1.5 font-mono text-xs font-bold text-hl-ink shadow-ink">
            {tier.size}
          </span>
          <span aria-hidden="true" className="text-base leading-none">
            {tier.emoji}
          </span>
        </span>
      ),
      label: (
        <span className="min-w-0 font-display text-base leading-tight wrap-break-word">
          {tier.label}
        </span>
      ),
      description: (
        <span className="flex min-w-0 flex-col gap-2">
          <span className="flex min-w-0 flex-wrap items-center gap-1.5">
            {selected ? (
              <Badge variant="hand" className="shrink-0">
                {section.selected}
              </Badge>
            ) : null}
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-background/60 px-1.5 py-0.5 text-xs text-muted-foreground">
              {tier.vision ? (
                <>
                  <EyeIcon aria-hidden="true" className="size-3" />
                  {section.visionYes}
                </>
              ) : (
                section.visionNo
              )}
            </span>
          </span>
          <span className="min-w-0 text-sm leading-relaxed text-foreground wrap-break-word">
            {tier.blurb}
          </span>
          <span className="flex min-w-0 flex-col gap-1.5 rounded-lg border border-border bg-background/60 px-2.5 py-2">
            <TierMeter
              label={section.speedLabel}
              steps={SPEED_STEPS[id]}
              caption={section.speeds[id]}
              toneClass="bg-primary"
            />
            <TierMeter
              label={section.depthLabel}
              steps={DEPTH_STEPS[id]}
              toneClass="bg-hl-3"
            />
          </span>
          <span className="min-w-0 text-xs leading-snug text-foreground wrap-break-word">
            <span className="font-hand font-bold">{section.goodForLabel}:</span>{' '}
            {section.goodFor[id]}
          </span>
        </span>
      ),
    }
  })

  return (
    <div data-slot="tier-shop" className={cn('min-w-0', className)}>
      <ChoiceGroup
        value={value}
        onChange={onChange}
        options={options}
        ariaLabel={section.listAria}
        layout="list"
        className="min-w-0 [&_[data-slot=toggle-group-item]]:rounded-xl [&_[data-slot=toggle-group-item]]:border-2 [&_[data-slot=toggle-group-item]]:border-foreground/80 [&_[data-slot=toggle-group-item]]:bg-paper [&_[data-slot=toggle-group-item]]:p-3 [&_[data-slot=toggle-group-item]]:shadow-ink [&_[data-slot=toggle-group-item][data-pressed]]:border-primary [&_[data-slot=toggle-group-item][data-pressed]]:bg-accent/50"
      />
    </div>
  )
}

export default function LevelsSection() {
  const defaultTier = useSettings((state) => state.defaultTier)
  const setSettings = useSettings((state) => state.set)
  const flash = useSavedFlash()
  const section = copy.settings.levels

  return (
    <PageSection
      eyebrow={section.eyebrow}
      title={section.title}
      description={section.description}
    >
      <TierShopCards
        value={defaultTier}
        onChange={(next) => {
          if (next === defaultTier) return
          setSettings({ defaultTier: next })
          flash()
        }}
      />
      <p className="flex min-w-0 items-start gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
        <GaugeIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
        <span className="min-w-0 wrap-break-word">{section.visionNote}</span>
      </p>
    </PageSection>
  )
}
