import { AnimatePresence, motion } from 'motion/react'
import { cn } from 'cn'
import { QuestionnaireChoice, QuestionnaireChoices } from '@/components/ui/questionnaire'
import { Slider } from '@/components/ui/slider'
import { haptic, presets } from '@/lib/motion'
import { clampRoastLevel } from '../../onboarding-steps'
import type { VibeStep as VibeStepConfig } from '../../onboarding-steps'
import { SEGMENT_CHOICE_CLASS, SelectedCheck, usePointerActivation, type StepComponentProps } from './shared'

export function VibeStep({ step, draft, reduced, update }: StepComponentProps<VibeStepConfig>) {
  const { pointerRef, capture } = usePointerActivation()
  const hinglish = step.hinglishOptions.find((option) => option.value === draft.hinglish)
  const sample = hinglish?.sample ?? ''
  const roastSample = step.roastSamples[draft.roastLevel] ?? ''

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="flex min-w-0 flex-col gap-2">
        <p className="min-w-0 font-hand text-base leading-snug font-bold text-foreground">
          {step.hinglishQuestion}
        </p>
        <QuestionnaireChoices
          {...capture}
          className="grid grid-cols-3 gap-1 rounded-xl border-2 border-foreground/80 bg-background p-1 shadow-ink"
        >
          {step.hinglishOptions.map((option) => {
            const checked = draft.hinglish === option.value
            return (
              <motion.div
                key={option.value}
                tabIndex={-1}
                whileTap={reduced ? undefined : { scale: 0.98 }}
                className="min-w-0"
              >
                <QuestionnaireChoice
                  value={option.value}
                  checked={checked}
                  onChange={() => {
                    if (pointerRef.current) haptic('tap')
                    update({ hinglish: option.value }, 'hinglish')
                  }}
                  className={cn(
                    SEGMENT_CHOICE_CLASS,
                    'h-full w-full',
                    checked && 'shadow-ink',
                  )}
                >
                  <span className="flex min-w-0 items-center justify-center gap-1">
                    {checked ? (
                      <span className="flex shrink-0 text-primary">
                        <SelectedCheck checked={checked} reduced={reduced} />
                      </span>
                    ) : null}
                    <span className="block min-w-0 text-center text-xs leading-tight font-semibold sm:text-sm">
                      {option.label}
                    </span>
                  </span>
                </QuestionnaireChoice>
              </motion.div>
            )
          })}
        </QuestionnaireChoices>
        <div
          data-slot="vibe-sample"
          className="min-w-0 rounded-md border border-border bg-paper px-3 py-2 text-sm leading-relaxed text-foreground"
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.p
              key={sample}
              variants={presets.fadeSwap}
              initial={reduced ? false : 'initial'}
              animate="animate"
              exit="exit"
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
              'min-w-0 flex-1 pt-8 pb-2',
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
            thumbLabel={() => step.roastEmojis[draft.roastLevel] ?? ''}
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
              variants={presets.fadeSwap}
              initial={reduced ? false : 'initial'}
              animate="animate"
              exit="exit"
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
