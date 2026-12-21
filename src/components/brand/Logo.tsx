import { useRef } from 'react'
import { cn } from 'cn'
import { PencilIcon } from 'lucide-react'
import { copy } from '@/copy'
import { NiniCat, type NiniCatHandle } from '@/components/brand/NiniCat'
import { haptic } from '@/lib/motion'
import { showToast } from '@/lib/toast'
import { useSettings } from '@/stores/settings'

export type LogoProps = {
  className?: string
  showMark?: boolean
  showWordmark?: boolean
}

function Wordmark() {
  return (
    <span aria-hidden="true" className="flex min-w-0 items-center gap-1">
      <span className="font-display text-xl leading-none tracking-tight text-foreground">
        NiNi
      </span>
      <PencilIcon className="size-4 shrink-0 -rotate-12 text-primary" />
    </span>
  )
}

/**
 * NiNi wordmark + interactive cat mark (docs/design-system.md §6). Clicking
 * the logo plays the next of NiNi's tricks, so every tap feels alive.
 */
export function Logo({ className, showMark = true, showWordmark = true }: LogoProps) {
  const catRef = useRef<NiniCatHandle>(null)
  const tapTimesRef = useRef<number[]>([])
  const copyTone = useSettings((state) => state.copyTone)

  if (!showMark) {
    return (
      <span data-slot="logo" className={cn('inline-flex min-w-0 items-center gap-2', className)}>
        {showWordmark ? <Wordmark /> : null}
        <span className="sr-only">{copy.common.logoLabel}</span>
      </span>
    )
  }

  return (
    <button
      type="button"
      data-slot="logo"
      aria-label={copy.niniCat.logoTrickAria}
      onClick={(event) => {
        catRef.current?.interact(event.clientX, event.clientY)
        haptic('tap')
        if (copyTone === 'seedha') return
        const now = Date.now()
        const recent = tapTimesRef.current.filter((time) => now - time <= 2500)
        recent.push(now)
        if (recent.length >= 5) {
          tapTimesRef.current = []
          showToast(copy.easterEggs.logoTaps)
        } else {
          tapTimesRef.current = recent
        }
      }}
      className={cn(
        'inline-flex min-w-0 cursor-pointer appearance-none items-center gap-2 border-0 bg-transparent p-0 text-left leading-none outline-none',
        'focus-visible:rounded-lg focus-visible:inset-ring-2 focus-visible:inset-ring-ring',
        'motion-safe:transition-transform motion-safe:active:scale-[0.97]',
        className,
      )}
    >
      <span className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-paper after:pointer-events-none after:absolute after:inset-0 after:rounded-full after:border after:border-foreground/30">
        <NiniCat ref={catRef} mood="idle" track className="pointer-events-none" />
      </span>
      {showWordmark ? <Wordmark /> : null}
    </button>
  )
}
