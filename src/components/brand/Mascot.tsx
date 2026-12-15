import { useRef, type RefObject } from 'react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { NiniCat, type NiniCatHandle } from '@/components/brand/NiniCat'
import { haptic } from '@/lib/motion'
import { CAT_MOODS, type CatMood, type CatTrick } from '@/lib/nini-cat/types'

/** Every mood NiNi can wear (docs/design-system.md §6). `default` aliases `idle`. */
export const MASCOT_MOODS = CAT_MOODS

export type MascotMood = (typeof MASCOT_MOODS)[number] | 'default'

export type MascotProps = {
  mood?: MascotMood
  size?: 'sm' | 'default' | 'lg' | 'xl'
  className?: string
  alt?: string
  decorative?: boolean
  /** Render as a button: taps play NiNi's tricks or poke a prop on screen. */
  interactive?: boolean
  /** Follow a fine pointer with eyes and head tilt (default on). */
  track?: boolean
  onTrick?: (trick: CatTrick) => void
  /** Optional handle to the inner cat (e.g. so a parent button can play a trick). */
  niniRef?: RefObject<NiniCatHandle | null>
}

const SIZE_CLASS: Record<NonNullable<MascotProps['size']>, string> = {
  sm: 'size-8',
  default: 'size-11',
  lg: 'size-12',
  xl: 'size-16',
}

const FRAME_CLASS =
  'relative inline-flex shrink-0 items-center justify-center rounded-full bg-paper after:pointer-events-none after:absolute after:inset-0 after:rounded-full after:border after:border-foreground/30'

function toCatMood(mood: MascotMood): CatMood {
  return mood === 'default' ? 'idle' : mood
}

/**
 * NiNi's avatar: the interactive pixel cat face. Safe inside `MessageAvatar`,
 * empty states, onboarding and quiz headers; set `interactive` where the
 * wrapper is not already a button or menu item.
 */
export function Mascot({
  mood = 'default',
  size = 'default',
  className,
  alt,
  decorative = true,
  interactive = false,
  track = true,
  onTrick,
  niniRef,
}: MascotProps) {
  const catRef = useRef<NiniCatHandle>(null)
  const catMood = toCatMood(mood)
  const bindCatRef = (handle: NiniCatHandle | null) => {
    catRef.current = handle
    if (niniRef) niniRef.current = handle
  }

  if (interactive) {
    return (
      <button
        type="button"
        data-slot="mascot"
        data-mood={catMood}
        aria-label={alt ?? copy.niniCat.trickAria}
        onClick={(event) => {
          catRef.current?.interact(event.clientX, event.clientY)
          haptic('tap')
        }}
        className={cn(
          FRAME_CLASS,
          SIZE_CLASS[size],
          'cursor-pointer appearance-none border-0 p-0 leading-none outline-none',
          'motion-safe:transition-transform motion-safe:active:scale-95',
          'focus-visible:inset-ring-2 focus-visible:inset-ring-ring',
          className,
        )}
      >
        <NiniCat
          ref={bindCatRef}
          mood={catMood}
          track={track}
          onTrick={onTrick}
          className="pointer-events-none"
        />
      </button>
    )
  }

  return (
    <span
      data-slot="mascot"
      data-mood={catMood}
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : (alt ?? copy.common.mascotAlt)}
      className={cn(FRAME_CLASS, SIZE_CLASS[size], className)}
    >
      <NiniCat ref={bindCatRef} mood={catMood} track={track} onTrick={onTrick} />
    </span>
  )
}
