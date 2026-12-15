import { cn } from 'cn'
import { PencilIcon } from 'lucide-react'
import { copy } from '@/copy'

export type LogoProps = {
  className?: string
  showMark?: boolean
  showWordmark?: boolean
}

/** NiNi wordmark + mascot mark (docs/design-system.md §6). */
export function Logo({ className, showMark = true, showWordmark = true }: LogoProps) {
  return (
    <span data-slot="logo" className={cn('inline-flex min-w-0 items-center gap-2', className)}>
      {showMark ? (
        <img
          src="/assets/nini/default.svg"
          alt=""
          aria-hidden="true"
          width={32}
          height={32}
          className="size-8 shrink-0 object-contain"
        />
      ) : null}
      {showWordmark ? (
        <span aria-hidden="true" className="flex min-w-0 items-center gap-1">
          <span className="font-display text-xl leading-none tracking-tight text-foreground">
            NiNi
          </span>
          <PencilIcon className="size-4 shrink-0 -rotate-12 text-primary" />
        </span>
      ) : null}
      <span className="sr-only">{copy.common.logoLabel}</span>
    </span>
  )
}
