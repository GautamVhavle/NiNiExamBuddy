import { cn } from 'cn'
import type { StudioModelChoice, TierId } from '@shared/types'
import tierChhota from '@/assets/model-logos/tier-chhota.svg'
import tierMedium from '@/assets/model-logos/tier-medium.svg'
import tierBada from '@/assets/model-logos/tier-bada.svg'
import tierXl from '@/assets/model-logos/tier-xl.svg'
import tierBaahubali from '@/assets/model-logos/tier-baahubali.svg'
import modelAuto from '@/assets/model-logos/model-auto.svg'
import modelFast from '@/assets/model-logos/model-fast.svg'
import modelPro from '@/assets/model-logos/model-pro.svg'

const TIER_LOGOS: Record<TierId, string> = {
  chhota: tierChhota,
  medium: tierMedium,
  bada: tierBada,
  xl: tierXl,
  baahubali: tierBaahubali,
}

const STUDIO_MODEL_LOGOS: Record<StudioModelChoice, string> = {
  auto: modelAuto,
  fast: modelFast,
  pro: modelPro,
}

export type TierLogoProps = {
  tier: TierId
  /** Rendered square size in CSS px. 32 keeps every pixel of the 16x16 grid exact. */
  size?: number
  className?: string
}

/** Standalone pixel-art tier emblem: no tile, border or background. Decorative; the tier label sits beside it. */
export function TierLogo({ tier, size = 32, className }: TierLogoProps) {
  return (
    <img
      src={TIER_LOGOS[tier]}
      alt=""
      width={size}
      height={size}
      draggable={false}
      aria-hidden="true"
      data-slot="tier-logo"
      data-tier={tier}
      className={cn('pointer-events-none inline-block shrink-0 select-none border-0 bg-transparent', className)}
    />
  )
}

export type StudioModelLogoProps = {
  model: StudioModelChoice
  size?: number
  className?: string
}

/** Standalone pixel-art emblem for the studio Model chuno choices. Decorative; the label sits beside it. */
export function StudioModelLogo({ model, size = 24, className }: StudioModelLogoProps) {
  return (
    <img
      src={STUDIO_MODEL_LOGOS[model]}
      alt=""
      width={size}
      height={size}
      draggable={false}
      aria-hidden="true"
      data-slot="studio-model-logo"
      data-model={model}
      className={cn('pointer-events-none inline-block shrink-0 select-none border-0 bg-transparent', className)}
    />
  )
}
