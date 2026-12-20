// The small sticky hint shown when an unfinished "Pehle intro" draft resumes
// from sessionStorage. One line, one job: tell the learner nothing was lost.
import { AnimatePresence, motion } from 'motion/react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { presets } from '@/lib/motion'

export type ResumeHintProps = {
  visible: boolean
  reduced?: boolean
  className?: string
}

export function ResumeHint({ visible, reduced = false, className }: ResumeHintProps) {
  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          key="onboarding-resume-hint"
          role="status"
          data-slot="onboarding-resume-hint"
          variants={reduced ? presets.fadeSwap : presets.enterUp}
          initial={reduced ? 'initial' : 'hidden'}
          animate={reduced ? 'animate' : 'visible'}
          exit="exit"
          className={cn(
            'mb-2 self-start rounded-[6px] border-2 border-foreground/80 bg-sticky px-3 py-1.5 font-hand text-sm leading-snug font-bold text-foreground shadow-ink',
            className,
          )}
        >
          {copy.onboarding.experience.resumeHint}
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
