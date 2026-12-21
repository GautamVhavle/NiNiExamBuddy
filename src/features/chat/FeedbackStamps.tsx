// src/features/chat/FeedbackStamps.tsx, teacher-stamp feedback under a completed
// assistant reply (docs/ai-elements.md §4.3, design-system §3, Task 7.5).
import type { Feedback } from '@shared/types'
import type { Variants } from 'motion/react'
import { motion } from 'motion/react'
import { cn } from 'cn'
import { Stamp } from '@/components/brand/Stamp'
import type { StampTone } from '@/components/brand/Stamp'
import { copy } from '@/copy'
import { spring, useMotionPrefs } from '@/lib/motion'

export type FeedbackStampsProps = {
  messageId: string
  value?: Feedback
  onChange: (feedback: Feedback) => void
  disabled?: boolean
  /**
   * Pop-stagger entrance for the newest completed reply only. Historical
   * replies keep the default false and mount still.
   */
  animateIn?: boolean
  className?: string
}

const STAMPS: readonly { feedback: Feedback; tone: StampTone }[] = [
  { feedback: 'got-it', tone: 'ok' },
  { feedback: 'simpler', tone: 'redo' },
  { feedback: 'lost', tone: 'fail' },
]

// Design-system §3: reply finishes → feedback stamps pop in, stagger 40 ms.
const STAGGER_S = 0.04

function stampVariants(index: number): Variants {
  return {
    hidden: { opacity: 0, scale: 0.9 },
    visible: {
      opacity: 1,
      scale: 1,
      transition: { ...spring.snappy, delay: index * STAGGER_S },
    },
  }
}

export function FeedbackStamps({
  messageId,
  value,
  onChange,
  disabled = false,
  animateIn = false,
  className,
}: FeedbackStampsProps) {
  const { reduced } = useMotionPrefs()
  const playEntrance = animateIn && !reduced

  return (
    <div
      data-slot="feedback-stamps"
      data-message-id={messageId}
      data-animate-in={animateIn ? 'true' : undefined}
      role="group"
      aria-label={copy.stamps.ariaLabel}
      className={cn('flex min-w-0 flex-wrap items-center gap-2 max-sm:gap-1', className)}
    >
      {STAMPS.map(({ feedback, tone }, index) => (
        <motion.div
          key={feedback}
          variants={stampVariants(index)}
          initial={playEntrance ? 'hidden' : false}
          animate="visible"
          className="min-w-0"
        >
          <Stamp
            tone={tone}
            pressed={value === feedback}
            disabled={disabled}
            data-feedback={feedback}
            className="max-sm:min-h-10 max-sm:px-2 max-sm:py-1 max-sm:text-[0.8rem] max-sm:leading-tight"
            onClick={() => onChange(feedback)}
          >
            {copy.stamps.labels[tone]}
          </Stamp>
        </motion.div>
      ))}
    </div>
  )
}
