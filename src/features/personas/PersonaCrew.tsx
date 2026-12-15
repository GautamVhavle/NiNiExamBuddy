// src/features/personas/PersonaCrew.tsx, the chatbox crew shelf: every
// character sits inside the composer, pixel characters wander in their lane
// (engine `roam`), others bob gently. Tapping a tile picks that character;
// tapping the already-selected pixel character pokes it.
import { useEffect, useRef, type RefObject } from 'react'
import { Link } from 'react-router'
import { PlusIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import type { PersonaConfig } from '@shared/types'
import { cn } from 'cn'
import { PixelBuddy } from '@/components/brand/PixelBuddy'
import type { PixelBuddyHandle } from '@/components/brand/PixelBuddy'
import { copy } from '@/copy'
import { haptic, useMotionPrefs } from '@/lib/motion'
import { personaPixelCharacter } from '@/lib/pixel-buddies/avatar'
import type { NiniCatHandle } from '@/components/brand/NiniCat'
import { PersonaAvatar } from './PersonaAvatar'
import { usePersonas } from './usePersonas'

export type PersonaCrewProps = {
  value: string
  onChange: (id: string) => void
  disabled?: boolean
  className?: string
}

function FloatAvatar({
  persona,
  seed,
  reduced,
  niniRef,
}: {
  persona: PersonaConfig
  seed: number
  reduced: boolean
  niniRef?: RefObject<NiniCatHandle | null>
}) {
  const direction = seed % 2 === 0 ? 1 : -1
  const drift = direction * (1.4 + (seed % 3) * 0.5)
  const duration = 3.4 + (seed % 4) * 0.45

  return (
    <motion.span
      aria-hidden="true"
      className="pointer-events-none inline-flex items-center justify-center"
      animate={
        reduced
          ? undefined
          : {
              x: [0, drift, 0, -drift, 0],
              y: [0, -1.6, 0, 1.2, 0],
            }
      }
      transition={reduced ? undefined : { duration, repeat: Infinity, ease: 'easeInOut' }}
    >
      <PersonaAvatar persona={persona} size="default" niniRef={niniRef} className="size-10" />
    </motion.span>
  )
}

/**
 * Horizontal crew shelf rendered inside the Composer (`crewSlot`). Built-in
 * personas, NiNi and custom characters are all selectable; a trailing tile
 * opens the Characters studio to create a new one.
 */
export function PersonaCrew({ value, onChange, disabled = false, className }: PersonaCrewProps) {
  const { all } = usePersonas()
  const { reduced } = useMotionPrefs()
  const handles = useRef(new Map<string, PixelBuddyHandle | null>())
  const niniRef = useRef<NiniCatHandle | null>(null)
  const itemRefs = useRef(new Map<string, HTMLButtonElement>())
  const rowRef = useRef<HTMLDivElement>(null)

  // Keep the selected character visible when it changes (e.g. Filmy picked
  // from the header menu on a narrow phone).
  useEffect(() => {
    const row = rowRef.current
    const item = itemRefs.current.get(value)
    if (!row || !item) return
    const rowRect = row.getBoundingClientRect()
    const itemRect = item.getBoundingClientRect()
    if (row.scrollWidth <= row.clientWidth) return
    const itemLeft = itemRect.left - rowRect.left + row.scrollLeft
    const target = Math.max(
      0,
      Math.min(row.scrollWidth - row.clientWidth, itemLeft - (rowRect.width - itemRect.width) / 2),
    )
    row.scrollTo({ left: target, behavior: reduced ? 'auto' : 'smooth' })
  }, [value, reduced])

  const handlePick = (persona: PersonaConfig) => {
    if (disabled) return
    haptic('tap')
    if (persona.id === DEFAULT_PERSONA_ID) {
      // NiNi plays a new trick each tap, whether she is being picked or poked.
      niniRef.current?.trick()
      if (persona.id !== value) onChange(persona.id)
      return
    }
    if (persona.id === value) {
      handles.current.get(persona.id)?.react('poke')
      return
    }
    onChange(persona.id)
    handles.current.get(persona.id)?.react('hop')
  }

  return (
    <div
      data-slot="persona-crew"
      className={cn('flex min-w-0 flex-col', className)}
    >
      <div
        ref={rowRef}
        role="group"
        aria-label={copy.composer.crew.label}
        className="flex scroll-fade-x scrollbar-none min-w-0 items-end gap-1 overflow-x-auto overscroll-x-contain px-0.5 pt-0.5 pb-1"
      >
        {all.map((persona, index) => {
          const selected = persona.id === value
          const pixelCharacter = personaPixelCharacter(persona)
          return (
            <button
              key={persona.id}
              ref={(node) => {
                if (node) itemRefs.current.set(persona.id, node)
                else itemRefs.current.delete(persona.id)
              }}
              type="button"
              data-slot="persona-crew-item"
              data-persona-id={persona.id}
              data-selected={selected ? 'true' : undefined}
              aria-pressed={selected}
              aria-label={(selected ? copy.composer.crew.selectedAria : copy.composer.crew.selectAria).replace(
                '{name}',
                persona.name,
              )}
              disabled={disabled}
              onClick={() => handlePick(persona)}
              className={cn(
                'flex min-w-[52px] shrink-0 cursor-pointer snap-start flex-col items-center gap-0.5 rounded-[6px] border-2 px-0.5 pt-1 pb-0.5 text-center outline-none transition-[background-color,box-shadow,transform] duration-150',
                'focus-visible:inset-ring-2 focus-visible:inset-ring-ring',
                'disabled:cursor-not-allowed disabled:opacity-60',
                selected
                  ? 'border-foreground/80 bg-sticky text-foreground shadow-ink -rotate-1'
                  : 'border-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground active:scale-95',
              )}
            >
              <span aria-hidden="true" className="flex size-12 items-center justify-center">
                {pixelCharacter ? (
                  <PixelBuddy
                    ref={(handle) => {
                      handles.current.set(persona.id, handle)
                    }}
                    body={pixelCharacter}
                    fluid
                    roam
                    track
                    decorative
                    className="pointer-events-none size-full"
                  />
                ) : (
                  <FloatAvatar
                    persona={persona}
                    seed={index}
                    reduced={reduced}
                    niniRef={persona.id === DEFAULT_PERSONA_ID ? niniRef : undefined}
                  />
                )}
              </span>
              <span className="max-w-[48px] truncate font-hand text-[11px] leading-tight font-bold">
                {persona.name.split(' ')[0] ?? persona.name}
              </span>
            </button>
          )
        })}
        <Link
          to="/characters"
          aria-label={copy.composer.crew.newCharacterAria}
          className={cn(
            'flex min-h-14 min-w-[52px] shrink-0 snap-start flex-col items-center justify-center gap-0.5 self-stretch rounded-[6px] border-2 border-dashed border-foreground/40 px-1 font-hand text-[11px] leading-tight font-bold text-muted-foreground outline-none transition-colors',
            'hover:bg-muted/70 hover:text-foreground focus-visible:inset-ring-2 focus-visible:inset-ring-ring',
          )}
        >
          <PlusIcon aria-hidden="true" className="size-4" />
          <span>{copy.composer.crew.newCharacter}</span>
        </Link>
      </div>
    </div>
  )
}
