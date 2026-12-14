import type * as React from 'react'
import { useEffect, useRef } from 'react'
import { cn } from 'cn'
import { motion } from 'motion/react'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { haptic, presets, useMotionPrefs } from '@/lib/motion'

export type StickyNoteProps = {
  children: React.ReactNode
  align?: 'start' | 'end'
  tilt?: 'left' | 'right'
  /** Slap in on mount (new turns). History turns pass `animate={false}`. */
  animate?: boolean
  className?: string
  contentClassName?: string
}

/** User message skin: `Bubble variant="sticky"` + the sticky-note `slap` (design-system §3). */
export function StickyNote({
  children,
  align = 'end',
  tilt,
  animate = true,
  className,
  contentClassName,
}: StickyNoteProps) {
  const { reduced } = useMotionPrefs()
  const slapped = useRef(false)

  useEffect(() => {
    if (!animate || slapped.current) return
    slapped.current = true
    haptic('tap')
  }, [animate])

  return (
    <motion.div
      data-slot="sticky-note"
      variants={presets.slap}
      initial={animate && !reduced ? 'hidden' : false}
      animate="visible"
      className={cn(
        'flex w-full min-w-0',
        align === 'end' ? 'justify-end' : 'justify-start',
        className,
      )}
    >
      <Bubble align={align} variant="sticky" tilt={tilt}>
        <BubbleContent className={cn('min-w-0', contentClassName)}>{children}</BubbleContent>
      </Bubble>
    </motion.div>
  )
}
