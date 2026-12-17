import { AnimatePresence, motion } from 'motion/react'
import { cn } from 'cn'
import { QuestionnaireChoice, QuestionnaireChoices } from '@/components/ui/questionnaire'
import { Slider } from '@/components/ui/slider'
import { duration, ease, haptic } from '@/lib/motion'
import { clampRoastLevel } from '../../onboarding-steps'
import type { VibeStep as VibeStepConfig } from '../../onboarding-steps'
import { SEGMENT_CHOICE_CLASS, type StepComponentProps } from './shared'

export function VibeStep({ step, draft, reduced, update }: StepComponentProps<VibeStepConfig>) {
  const hinglish = step.hinglishOptions.find((option) => option.value === draft.hinglish)
  const sample = hinglish?.sample ?? ''
  const roastSample = step.roastSamples[draft.roastLevel] ?? ''

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="flex min-w-0 flex-col gap-2">
        <p className="min-w-0 font-hand text-base leading-snug font-bold text-foreground">
          {step.hinglishQuestion}
        </p>
        <QuestionnaireChoices className="grid grid-cols-3 gap-1 rounded-xl border-2 border-foreground/80 bg-background p-1 shadow-ink">
          {step.hinglishOptions.map((option) => (
            <QuestionnaireChoice
              key={option.value}
              value={option.value}
              checked={draft.hinglish === option.value}
              onChange={() => {
                haptic('tap')
                update({ hinglish: option.value }, 'hinglish')
              }}
              className={SEGMENT_CHOICE_CLASS}
            >
              <span className="block min-w-0 text-center text-xs leading-tight font-semibold sm:text-sm">
                {option.label}
              </span>
            </QuestionnaireChoice>
          ))}
        </QuestionnaireChoices>
        <div
          data-slot="vibe-sample"
          className="min-w-0 rounded-md border border-border bg-paper px-3 py-2 text-sm leading-relaxed text-foreground"
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.p
              key={sample}
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: duration.fast, ease: ease.out }}
              className="min-w-0 wrap-break-word"
            >
              {sample}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <p className="min-w-0 font-hand text-base leading-snug font-bold text-foreground">
          {step.roastQuestion}
        </p>
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="font-mono text-xs text-muted-foreground">
            0
          </span>
          <Slider
            className={cn(
              'min-w-0 flex-1 py-2',
              '[&_[data-slot=slider-track]]:h-2',
              '[&_[data-slot=slider-thumb]]:size-5',
              '[&_[data-slot=slider-thumb]]:after:-inset-3',
            )}
            min={0}
            max={5}
            step={1}
            value={[draft.roastLevel]}
            onValueChange={(value) => {
              const next = Array.isArray(value) ? value[0] : value
              if (typeof next === 'number') {
                update({ roastLevel: clampRoastLevel(next) }, 'roast')
              }
            }}
            aria-label={step.roastSliderAria}
          />
          <span aria-hidden="true" className="font-mono text-xs text-muted-foreground">
            5
          </span>
        </div>
        <p className="min-w-0 font-hand text-sm font-bold text-foreground">
          {step.roastEmojis[draft.roastLevel] ?? ''} {step.roastLabels[draft.roastLevel] ?? ''}
        </p>
        <div
          data-slot="roast-sample"
          className="min-h-10 min-w-0 text-sm leading-relaxed text-muted-foreground wrap-break-word"
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.p
              key={roastSample}
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: duration.fast, ease: ease.out }}
              className="min-w-0 wrap-break-word"
            >
              {roastSample}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
