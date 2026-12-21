// src/features/tiers/TierPicker.tsx, Model Selector menu 2
// (docs/ai-elements.md §4.5): DropdownMenuRadioGroup of the five levels with
// the highlighter size tile (same grammar as the trigger and the character
// picker rows), Hinglish label + blurb, EyeIcon for photo support and a
// text-only hint for the higher levels. Level names/blurbs live in
// shared/tiers.ts.
import { ChevronDownIcon, EyeIcon } from 'lucide-react'
import { cn } from 'cn'
import type { TierId } from '@shared/types'
import { DEFAULT_TIER, TIERS } from '@shared/tiers'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { InputGroupButton } from '@/components/ui/input-group'
import { copy } from '@/copy'

const GROUP_LABEL =
  'font-hand text-sm leading-tight font-bold tracking-wide text-muted-foreground'

/** Tier order in the menu (docs/ai-elements.md §4.5: S → XXL). */
const TIER_ORDER: readonly TierId[] = [
  'chhota',
  'medium',
  'bada',
  'xl',
  'baahubali',
]

function isTierId(value: unknown): value is TierId {
  return typeof value === 'string' && value in TIERS
}

export type TierRadioItemsProps = {
  value: TierId
  onValueChange: (tier: TierId) => void
  className?: string
}

/** The five level radio rows; shared by TierPicker and the phone picker chip. */
export function TierRadioItems({ value, onValueChange, className }: TierRadioItemsProps) {
  const selected = isTierId(value) ? value : DEFAULT_TIER

  return (
    <DropdownMenuRadioGroup
      value={selected}
      onValueChange={(next) => {
        if (isTierId(next)) onValueChange(next)
      }}
    >
      {TIER_ORDER.map((id) => {
        const tier = TIERS[id]
        return (
          <DropdownMenuRadioItem
            key={tier.id}
            value={tier.id}
            closeOnClick
            data-slot="tier-option"
            className={cn('min-h-11 items-start gap-2.5 py-2', className)}
          >
            <span
              aria-hidden="true"
              className="mt-0.5 inline-flex h-7 min-w-8 shrink-0 items-center justify-center rounded-md border border-foreground/20 bg-hl-1 px-1.5 font-mono text-xs font-bold text-hl-ink"
            >
              {tier.size}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="min-w-0 truncate font-medium">{tier.label}</span>
                {tier.vision ? (
                  <span
                    title={copy.composer.tier.vision}
                    className="inline-flex shrink-0 items-center text-muted-foreground"
                  >
                    <EyeIcon aria-hidden="true" className="size-3.5" />
                    <span className="sr-only">{copy.composer.tier.vision}</span>
                  </span>
                ) : (
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {copy.composer.tier.textOnly}
                  </span>
                )}
              </span>
              <span className="min-w-0 text-xs leading-snug font-normal text-muted-foreground wrap-break-word">
                {copy.tiers.hints[tier.id]}
              </span>
            </span>
          </DropdownMenuRadioItem>
        )
      })}
    </DropdownMenuRadioGroup>
  )
}

export type TierPickerProps = {
  value: TierId
  onChange: (tier: TierId) => void
  disabled?: boolean
  side?: 'top' | 'bottom'
  align?: 'start' | 'end'
  className?: string
}

/** Model Selector menu 2: trigger shows the size Badge + Hinglish level name. */
export function TierPicker({
  value,
  onChange,
  disabled = false,
  side = 'top',
  align = 'end',
  className,
}: TierPickerProps) {
  const current = TIERS[value] ?? TIERS[DEFAULT_TIER]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <InputGroupButton
            size="sm"
            variant="outline"
            disabled={disabled}
            className={cn(
              'h-11 max-w-52 min-w-0 shrink gap-1.5 rounded-full px-3',
              className,
            )}
            aria-label={copy.composer.tier.triggerAria.replace('{label}', current.label)}
            title={current.label}
          />
        }
      >
        <span
          aria-hidden="true"
          className="inline-flex h-7 min-w-8 shrink-0 items-center justify-center rounded-md border border-foreground/20 bg-hl-1 px-1.5 font-mono text-xs font-bold text-hl-ink"
        >
          {current.size}
        </span>
        <span aria-hidden="true" className="shrink-0 text-muted-foreground">
          ·
        </span>
        <span className="min-w-0 truncate">{current.label}</span>
        <ChevronDownIcon
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={align}
        side={side}
        aria-label={copy.composer.tier.menuLabel}
        className="max-h-[min(30rem,var(--available-height,30rem))] w-80 max-w-[calc(100vw-1rem)]"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className={GROUP_LABEL}>
            {copy.composer.tier.menuLabel}
          </DropdownMenuLabel>
          <TierRadioItems value={current.id} onValueChange={onChange} />
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
