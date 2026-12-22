// src/features/personas/PersonaPicker.tsx, Model Selector menu 1
// (docs/ai-elements.md §4.5): trigger with avatar + name; menu lists built-in +
// custom characters with avatar, name, tagline, roast meter, selected radio,
// a "Default" tag on the settings default persona and a "Naya character bana"
// link to the studio. Also exports the phone combined chip ("🦉 NiNi · M")
// with both radio groups.
import { Link } from 'react-router'
import { ChevronDownIcon, PlusIcon } from 'lucide-react'
import { cn } from 'cn'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import { DEFAULT_TIER, TIERS } from '@shared/tiers'
import type { PersonaConfig, TierId } from '@shared/types'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { InputGroupButton } from '@/components/ui/input-group'
import { TierLogo } from '@/components/brand/ModelLogo'
import { copy } from '@/copy'
import { TierRadioItems } from '@/features/tiers/TierPicker'
import { PersonaAvatar } from './PersonaAvatar'
import { useEffectiveDefaultPersonaId, usePersonas } from './usePersonas'

export { PersonaAvatar } from './PersonaAvatar'
export type { PersonaAvatarProps } from './PersonaAvatar'

/** 0–5 dot roast meter (sarcasm level), target of the roast, never the learner. */
export function RoastMeter({ level }: { level: PersonaConfig['sarcasm'] }) {
  return (
    <span
      role="img"
      aria-label={copy.composer.persona.roastAria.replace('{level}', String(level))}
      className="inline-flex shrink-0 items-center gap-0.5"
    >
      {[1, 2, 3, 4, 5].map((step) => (
        <span
          key={step}
          aria-hidden="true"
          data-filled={step <= level ? 'true' : 'false'}
          className={cn(
            'size-1.5 rounded-full',
            step <= level ? 'bg-margin' : 'bg-border',
          )}
        />
      ))}
    </span>
  )
}

const GROUP_LABEL =
  'font-hand text-sm leading-tight font-bold tracking-wide text-muted-foreground'

function PersonaRow({
  persona,
  isDefault,
  className,
}: {
  persona: PersonaConfig
  isDefault?: boolean
  className?: string
}) {
  return (
    <DropdownMenuRadioItem
      value={persona.id}
      closeOnClick
      data-slot="persona-option"
      data-default={isDefault ? 'true' : undefined}
      className={cn('min-h-14 items-center gap-3 py-2.5', className)}
    >
      <PersonaAvatar persona={persona} size="default" className="size-11" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
          <span title={persona.name} className="min-w-0 max-w-full truncate font-medium">
            {persona.name}
          </span>
          {!persona.builtIn ? (
            <Badge variant="secondary" className="shrink-0 px-1.5 text-xs">
              {copy.composer.persona.customTag}
            </Badge>
          ) : null}
          {isDefault ? (
            <Badge
              variant="hand"
              title={copy.composer.persona.defaultHint}
              className="shrink-0 px-1.5"
            >
              {copy.composer.persona.defaultTag}
            </Badge>
          ) : null}
          <RoastMeter level={persona.sarcasm} />
        </span>
        <span
          title={persona.tagline}
          className="min-w-0 truncate text-xs font-normal text-muted-foreground"
        >
          {persona.tagline}
        </span>
      </span>
    </DropdownMenuRadioItem>
  )
}

export type PersonaRadioItemsProps = {
  value: string
  onValueChange: (id: string) => void
  className?: string
}

/** Character radio rows grouped as Built-in + Mere characters; shared with the phone chip. */
export function PersonaRadioItems({
  value,
  onValueChange,
  className,
}: PersonaRadioItemsProps) {
  const { all } = usePersonas()
  const defaultPersonaId = useEffectiveDefaultPersonaId()
  const builtIns = all.filter((persona) => persona.builtIn)
  const customs = all.filter((persona) => !persona.builtIn)
  const selected = all.some((persona) => persona.id === value)
    ? value
    : DEFAULT_PERSONA_ID

  return (
    <DropdownMenuRadioGroup
      value={selected}
      onValueChange={(next) => {
        if (typeof next === 'string') onValueChange(next)
      }}
    >
      <DropdownMenuGroup>
        <DropdownMenuLabel className={GROUP_LABEL}>
          {copy.composer.persona.builtInGroup}
        </DropdownMenuLabel>
        {builtIns.map((persona) => (
          <PersonaRow
            key={persona.id}
            persona={persona}
            isDefault={persona.id === defaultPersonaId}
            className={className}
          />
        ))}
      </DropdownMenuGroup>
      <DropdownMenuGroup>
        <DropdownMenuLabel className={GROUP_LABEL}>
          {copy.composer.persona.customGroup}
        </DropdownMenuLabel>
        {customs.length > 0 ? (
          customs.map((persona) => (
            <PersonaRow
              key={persona.id}
              persona={persona}
              isDefault={persona.id === defaultPersonaId}
              className={className}
            />
          ))
        ) : (
          <p
            data-slot="persona-empty"
            className="min-w-0 px-1.5 py-1 font-hand text-xs leading-snug text-muted-foreground wrap-break-word"
          >
            {copy.composer.persona.customEmpty}
          </p>
        )}
      </DropdownMenuGroup>
    </DropdownMenuRadioGroup>
  )
}

/** "Naya character bana" menu link to the Characters studio. */
export function NewCharacterMenuItem() {
  return (
    <DropdownMenuGroup>
      <DropdownMenuItem
        className="min-h-11 gap-2 font-medium sm:min-h-11"
        render={<Link to="/characters" />}
        aria-label={copy.composer.persona.newCharacterAria}
      >
        <PlusIcon aria-hidden="true" />
        <span className="min-w-0">{copy.composer.persona.newCharacter}</span>
      </DropdownMenuItem>
    </DropdownMenuGroup>
  )
}

export type PersonaPickerProps = {
  value: string
  onChange: (id: string) => void
  disabled?: boolean
  side?: 'top' | 'bottom'
  align?: 'start' | 'end'
  /** Header variant: avatar-only trigger on phones, avatar + name from `sm` up. */
  compactOnMobile?: boolean
  className?: string
}

/** Model Selector menu 1: avatar + name trigger, rich character list. */
export function PersonaPicker({
  value,
  onChange,
  disabled = false,
  side = 'top',
  align = 'end',
  compactOnMobile = false,
  className,
}: PersonaPickerProps) {
  const { get } = usePersonas()
  const current = get(value)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <InputGroupButton
            size="sm"
            variant="outline"
            disabled={disabled}
            className={cn(
              'h-11 gap-1.5 rounded-full',
              compactOnMobile
                ? 'min-w-11 justify-center px-2 sm:max-w-44 sm:justify-start sm:px-3'
                : 'max-w-44 min-w-0 shrink px-3',
              className,
            )}
            aria-label={copy.composer.persona.triggerAria.replace('{name}', current.name)}
            title={current.name}
          />
        }
      >
        <PersonaAvatar persona={current} size="sm" />
        <span
          className={cn('min-w-0 truncate', compactOnMobile && 'hidden sm:inline')}
        >
          {current.name}
        </span>
        <ChevronDownIcon
          aria-hidden="true"
          className={cn(
            'size-3.5 shrink-0 text-muted-foreground',
            compactOnMobile && 'hidden sm:block',
          )}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={align}
        side={side}
        aria-label={copy.composer.persona.menuLabel}
        className="max-h-[min(34rem,var(--available-height,34rem))] w-80 max-w-[calc(100vw-1rem)]"
      >
        <PersonaRadioItems value={current.id} onValueChange={onChange} />
        <DropdownMenuSeparator />
        <NewCharacterMenuItem />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export type MobileCharacterTierPickerProps = {
  personaId: string
  tierId: TierId
  onPersonaChange: (id: string) => void
  onTierChange: (tier: TierId) => void
  disabled?: boolean
}

/**
 * Phone (< 640 px) Model Selector: one chip "🦉 NiNi · M" whose menu holds
 * both DropdownMenuRadioGroups (docs/ai-elements.md §4.5).
 */
export function MobileCharacterTierPicker({
  personaId,
  tierId,
  onPersonaChange,
  onTierChange,
  disabled = false,
}: MobileCharacterTierPickerProps) {
  const { get } = usePersonas()
  const currentPersona = get(personaId)
  const currentTier = TIERS[tierId] ?? TIERS[DEFAULT_TIER]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <InputGroupButton
            size="sm"
            variant="outline"
            disabled={disabled}
            className="h-11 max-w-44 min-w-0 shrink gap-1 rounded-full px-2.5 max-[359px]:gap-0.5 max-[359px]:px-2"
            aria-label={copy.composer.mobilePickerAria
              .replace('{persona}', currentPersona.name)
              .replace('{tier}', currentTier.label)}
            title={currentPersona.name}
          />
        }
      >
        <PersonaAvatar persona={currentPersona} size="sm" />
        <span className="min-w-0 truncate">{currentPersona.name}</span>
        <span aria-hidden="true" className="shrink-0 text-muted-foreground">
          ·
        </span>
        <TierLogo tier={currentTier.id} size={24} />
        <ChevronDownIcon
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        side="top"
        aria-label={copy.composer.mobilePickerAria
          .replace('{persona}', currentPersona.name)
          .replace('{tier}', currentTier.label)}
        className="max-h-[min(34rem,var(--available-height,34rem))] w-80 max-w-[calc(100vw-1rem)]"
      >
        <PersonaRadioItems value={currentPersona.id} onValueChange={onPersonaChange} />
        <DropdownMenuSeparator />
        <NewCharacterMenuItem />
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel className={GROUP_LABEL}>
            {copy.composer.tier.menuLabel}
          </DropdownMenuLabel>
          <TierRadioItems value={currentTier.id} onValueChange={onTierChange} />
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
