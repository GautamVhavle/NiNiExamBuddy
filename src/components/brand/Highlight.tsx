import type * as React from 'react'
import { cn } from 'cn'
import { motion } from 'motion/react'
import { useSettings } from '@/stores/settings'
import { duration, ease, useMotionPrefs } from '@/lib/motion'

const HIGHLIGHT_BG = ['bg-hl-1', 'bg-hl-2', 'bg-hl-3'] as const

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
  const colorClass = HIGHLIGHT_BG[colorIndex] ?? HIGHLIGHT_BG[0]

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

  return (
    <motion.mark
      data-slot="highlight"
      data-color={colorIndex}
      className={cn(
        'box-decoration-clone rounded-xs bg-no-repeat px-0.5 font-semibold text-hl-ink',
        colorClass,
        className,
      )}
      initial={reduced ? false : { backgroundSize: '0% 0.72em', backgroundPosition: '0 82%' }}
      animate={{ backgroundSize: '100% 0.72em', backgroundPosition: '0 82%' }}
      transition={{ duration: duration.slow, ease: ease.out }}
    >
      {children}
    </motion.mark>
  )
}
