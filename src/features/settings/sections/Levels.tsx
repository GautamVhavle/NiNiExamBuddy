// Levels.tsx — Settings › Levels (Task 8.3): default level with the tier
// blurbs, "what each is good for", relative speed and vision-support notes.
import { EyeIcon, GaugeIcon } from 'lucide-react'
import { TIERS } from '@shared/tiers'
import type { TierId } from '@shared/types'
import { PageSection } from '@/components/layout/PageSection'
import { Badge } from '@/components/ui/badge'
import { copy } from '@/copy'
import { ChoiceGroup } from '../ChoiceGroup'
import { useSavedFlash } from '../SavedNotice'
import { useSettings } from '@/stores/settings'

const TIER_ORDER: readonly TierId[] = ['chhota', 'medium', 'bada', 'xl', 'baahubali']

function isTierId(value: string): value is TierId {
  return Object.hasOwn(TIERS, value)
}

export default function LevelsSection() {
  const defaultTier = useSettings((state) => state.defaultTier)
  const setSettings = useSettings((state) => state.set)
  const flash = useSavedFlash()
  const section = copy.settings.levels

  const options = TIER_ORDER.map((id) => {
    const tier = TIERS[id]
    const selected = defaultTier === id
    return {
      value: id,
      leading: (
        <span className="flex min-w-0 flex-wrap items-center gap-1.5">
          <Badge variant="secondary" className="shrink-0 px-1.5 text-xs font-bold">
            {tier.size}
          </Badge>
          <span aria-hidden="true" className="shrink-0 text-base leading-none">
            {tier.emoji}
          </span>
        </span>
      ),
      label: (
        <span className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="min-w-0 font-semibold">{tier.label}</span>
          {selected ? (
            <Badge variant="hand" className="shrink-0">
              {section.selected}
            </Badge>
          ) : null}
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border px-1.5 py-0.5 text-xs text-muted-foreground">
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
      ),
      description: (
        <span className="flex min-w-0 flex-col gap-1">
          <span className="min-w-0 text-sm text-foreground wrap-break-word">{tier.blurb}</span>
          <span className="flex min-w-0 flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
            <span className="min-w-0 wrap-break-word">
              <span className="font-hand font-bold">{section.speedLabel}:</span>{' '}
              {section.speeds[id]}
            </span>
            <span className="min-w-0 wrap-break-word">
              <span className="font-hand font-bold">{section.goodForLabel}:</span>{' '}
              {section.goodFor[id]}
            </span>
          </span>
        </span>
      ),
    }
  })

  return (
    <PageSection
      eyebrow={section.eyebrow}
      title={section.title}
      description={section.description}
    >
      <ChoiceGroup
        value={defaultTier}
        onChange={(value) => {
          if (!isTierId(value) || value === defaultTier) return
          setSettings({ defaultTier: value })
          flash()
        }}
        options={options}
        ariaLabel={section.listAria}
        layout="list"
      />
      <p className="flex min-w-0 items-start gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
        <GaugeIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
        <span className="min-w-0 wrap-break-word">{section.visionNote}</span>
      </p>
    </PageSection>
  )
}
