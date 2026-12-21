// QuizScoreChip, header score with a PointsChip-style count-up spring on the
// displayed score only (no data changes). Shared by the in-chat QuizSheet
// header and the /quiz exam-centre header (docs/design-system.md §3).
import { useEffect, useRef, useState } from 'react'
import { animate, motion, useAnimationControls } from 'motion/react'
import { cn } from 'cn'
import { spring, useMotionPrefs } from '@/lib/motion'
import { formatQuizScore } from './QuizReportCard'

export type QuizScoreChipProps = {
  score: number
  total: number
  /** Full accessible score label, e.g. `copy.quiz.scoreChipAria` filled in. */
  ariaLabel: string
  className?: string
}

export function QuizScoreChip({ score, total, ariaLabel, className }: QuizScoreChipProps) {
  const { reduced } = useMotionPrefs()
  const [displayScore, setDisplayScore] = useState(score)
  const previousRef = useRef(score)
  const controls = useAnimationControls()

  // Count the displayed number up with the snappy spring and bump the chip once
  // when the score grows. Reduced: snap to the real value, no bump.
  useEffect(() => {
    if (reduced) return
    const from = previousRef.current
    previousRef.current = score
    if (from === score) return
    if (score > from) {
      void controls.start({
        scale: [1, 1.15, 1],
        transition: spring.bouncy,
      })
    }
    const countUp = animate(from, score, {
      ...spring.snappy,
      onUpdate: (value) => setDisplayScore(Math.round(value * 10) / 10),
      onComplete: () => setDisplayScore(score),
    })
    return () => countUp.stop()
  }, [score, reduced, controls])

  const shown = reduced ? score : displayScore

  return (
    <motion.span
      data-slot="quiz-score-chip"
      data-score={score}
      data-total={total}
      aria-label={ariaLabel}
      animate={controls}
      className={cn(
        'inline-flex shrink-0 items-center rounded-full border border-border bg-background px-2 py-0.5 font-mono text-xs text-muted-foreground tabular-nums',
        className,
      )}
    >
      {formatQuizScore(shown)} / {total}
    </motion.span>
  )
}

export default QuizScoreChip
