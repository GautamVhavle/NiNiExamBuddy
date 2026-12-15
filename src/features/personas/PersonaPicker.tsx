// src/features/personas/PersonaPicker.tsx — Model Selector menu 1
// (docs/ai-elements.md §4.5): trigger with avatar + name; menu lists built-in +
// custom characters with avatar, name, tagline, roast meter, selected radio and
// a "Naya character bana" link to the studio. Also exports the phone combined
// chip ("🦉 NiNi · M") with both radio groups.
import { Link } from 'react-router'
import { ChevronDownIcon, PlusIcon } from 'lucide-react'
import { cn } from 'cn'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import { DEFAULT_TIER, TIERS } from '@shared/tiers'
import type { PersonaConfig, TierId } from '@shared/types'
import { Mascot } from '@/components/brand/Mascot'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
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
import { copy } from '@/copy'
import { TierRadioItems } from '@/features/tiers/TierPicker'
import { usePersonas } from './usePersonas'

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

/** 0–5 dot roast meter (sarcasm level) — target of the roast, never the learner. */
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

export type PersonaRadioItemsProps = {
  value: string
  onValueChange: (id: string) => void
  className?: string
}

/** Character radio rows (built-ins + custom from Dexie); shared with the phone chip. */
export function PersonaRadioItems({
  value,
  onValueChange,
  className,
}: PersonaRadioItemsProps) {
  const { all } = usePersonas()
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
      {all.map((persona) => (
        <DropdownMenuRadioItem
          key={persona.id}
          value={persona.id}
          closeOnClick
          className={cn('min-h-11 items-start gap-2 py-2', className)}
        >
          <PersonaAvatar persona={persona} size="sm" className="mt-0.5" />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="min-w-0 truncate font-medium">{persona.name}</span>
              {!persona.builtIn ? (
                <Badge variant="secondary" className="shrink-0 px-1.5 text-[0.65rem]">
                  {copy.composer.persona.customTag}
                </Badge>
              ) : null}
              <RoastMeter level={persona.sarcasm} />
            </span>
            <span className="min-w-0 text-xs font-normal whitespace-normal text-muted-foreground">
              {persona.tagline}
            </span>
          </span>
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  )
}

/** "Naya character bana" menu link to the Characters studio. */
export function NewCharacterMenuItem() {
  return (
    <DropdownMenuGroup>
      <DropdownMenuItem
        className="min-h-11 gap-2 font-medium"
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
                : 'max-w-44 min-w-0 px-3',
              className,
            )}
            aria-label={copy.composer.persona.triggerAria.replace('{name}', current.name)}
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
        className="w-80 max-w-[calc(100vw-1rem)]"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>{copy.composer.persona.menuLabel}</DropdownMenuLabel>
          <PersonaRadioItems value={current.id} onValueChange={onChange} />
        </DropdownMenuGroup>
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
            className="h-11 max-w-44 min-w-0 gap-1 rounded-full px-2.5"
            aria-label={copy.composer.mobilePickerAria
              .replace('{persona}', currentPersona.name)
              .replace('{tier}', currentTier.label)}
          />
        }
      >
        <PersonaAvatar persona={currentPersona} size="sm" />
        <span className="min-w-0 truncate">{currentPersona.name}</span>
        <span aria-hidden="true" className="shrink-0 text-muted-foreground">
          ·
        </span>
        <span className="shrink-0 font-mono text-xs font-bold">{currentTier.size}</span>
        <ChevronDownIcon
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        side="top"
        className="w-80 max-w-[calc(100vw-1rem)]"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>{copy.composer.persona.menuLabel}</DropdownMenuLabel>
          <PersonaRadioItems value={currentPersona.id} onValueChange={onPersonaChange} />
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <NewCharacterMenuItem />
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>{copy.composer.tier.menuLabel}</DropdownMenuLabel>
          <TierRadioItems value={currentTier.id} onValueChange={onTierChange} />
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
