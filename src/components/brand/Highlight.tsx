import type * as React from 'react'
import { cn } from 'cn'
import { motion } from 'motion/react'
import { useSettings } from '@/stores/settings'
import { duration, ease, useMotionPrefs } from '@/lib/motion'

/** Gradient images so `background-size` can actually swipe the highlight (background-color can't). */
const HIGHLIGHT_IMAGE = [
  'linear-gradient(var(--hl-1), var(--hl-1))',
  'linear-gradient(var(--hl-2), var(--hl-2))',
  'linear-gradient(var(--hl-3), var(--hl-3))',
] as const

// Full-height swipe keeps the dark ink readable across the whole glyph (the
// lower-0.72em band used to leave ascenders dark-on-dark in dark themes).
const REST_STATE = { backgroundSize: '100% 100%', backgroundPosition: '0 50%' }
const START_STATE = { backgroundSize: '0% 100%', backgroundPosition: '0 50%' }

export type HighlightProps = {
  colorIndex?: 0 | 1 | 2
  children: React.ReactNode
  className?: string
}

/**
 * Highlighter swipe for bold terms: `background-size 0% → 100%` once per
 * element (design-system §3). Respects `settings.highlighter` and reduced motion.
 */
export function Highlight({ colorIndex = 0, children, className }: HighlightProps) {
  const highlighter = useSettings((state) => state.highlighter)
  const { reduced } = useMotionPrefs()
  const backgroundImage = HIGHLIGHT_IMAGE[colorIndex] ?? HIGHLIGHT_IMAGE[0]
  const markClass = cn(
    'box-decoration-clone rounded-[0.22em] bg-transparent bg-no-repeat px-1 py-0.5 font-semibold text-hl-ink',
    className,
  )

  if (!highlighter) {
    return (
      <strong
        data-slot="highlight"
        data-color={colorIndex}
        className={cn('font-semibold text-foreground', className)}
      >
        {children}
      </strong>
    )
  }

  if (reduced) {
    return (
      <mark
        data-slot="highlight"
        data-color={colorIndex}
        className={markClass}
        style={{ ...REST_STATE, backgroundImage }}
      >
        {children}
      </mark>
    )
  }

  return (
    <motion.mark
      data-slot="highlight"
      data-color={colorIndex}
      className={markClass}
      style={{ backgroundImage }}
      initial={START_STATE}
      animate={REST_STATE}
      transition={{ duration: duration.slow, ease: ease.out }}
    >
      {children}
    </motion.mark>
  )
}
