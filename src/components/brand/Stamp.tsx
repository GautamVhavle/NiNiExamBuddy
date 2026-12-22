import type * as React from 'react'
import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { motion, useAnimationControls } from 'motion/react'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import { ease, haptic, presets, useMotionPrefs } from '@/lib/motion'

/** Design-system §3: the ink-splat SVG fades out in 300 ms. */
const SPLAT_FADE_MS = 300

export type StampTone = 'ok' | 'redo' | 'fail'

export type StampProps = Omit<
  React.ComponentProps<typeof Button>,
  'variant' | 'data-tone' | 'children'
> & {
  tone: StampTone
  pressed?: boolean
  children?: React.ReactNode
}

/**
 * Teacher-stamp feedback button: `Button variant="stamp"`, `stampPress`,
 * an ink-splat fade and `haptic('success')` (design-system §3).
 */
export function Stamp({
  tone,
  pressed = false,
  children,
  onClick,
  className,
  disabled,
  ...props
}: StampProps) {
  const { reduced } = useMotionPrefs()
  const controls = useAnimationControls()
  const [splatKey, setSplatKey] = useState(0)

  useEffect(() => {
    if (splatKey === 0) return
    const timeout = window.setTimeout(() => setSplatKey(0), SPLAT_FADE_MS)
    return () => window.clearTimeout(timeout)
  }, [splatKey])

  return (
    <motion.div
      data-slot="stamp"
      data-tone={tone}
      initial={{
        rotate: presets.stampPress.animate.rotate,
        scale: presets.stampPress.animate.scale,
        opacity: presets.stampPress.animate.opacity,
      }}
      animate={controls}
      className="relative inline-flex max-w-full"
    >
      <Button
        type="button"
        variant="stamp"
        data-tone={tone}
        data-pressed={pressed ? 'true' : undefined}
        aria-pressed={pressed}
        disabled={disabled}
        className={cn(
          'relative transition-[color,background-color,border-color,box-shadow,translate,rotate,opacity] duration-150 ease-out motion-reduce:transition-none',
          'data-[pressed]:-rotate-2',
          className,
        )}
        onClick={(event) => {
          onClick?.(event)
          haptic('success')
          setSplatKey((key) => key + 1)
          if (!reduced) {
            // `presets.stampPress` (design-system §3): 1.12 → 1 from −4°, bouncy.
            void controls.start({
              opacity: presets.stampPress.animate.opacity,
              scale: [presets.stampPress.initial.scale, presets.stampPress.animate.scale],
              rotate: presets.stampPress.initial.rotate,
              transition: presets.stampPress.animate.transition,
            })
          }
        }}
        {...props}
      >
        {children ?? copy.stamps.labels[tone]}
        <span
          aria-hidden="true"
          data-slot="stamp-ink-dot"
          className={cn(
            'pointer-events-none absolute -top-1 -right-1 size-2.5 rounded-full border-2 border-paper bg-foreground transition-opacity duration-150 ease-out motion-reduce:transition-none',
            pressed ? 'opacity-100' : 'opacity-0',
          )}
        />
        {/* The ink ring lives inside the button so it follows the pressed
            translate/rotate and stays concentric with the pill. -inset-1.5
            lands 4 px outside the 2 px border (padding-box offset). */}
        <span
          aria-hidden="true"
          data-slot="stamp-pressed-ring"
          className={cn(
            'pointer-events-none absolute -inset-1.5 rounded-full border-2 border-foreground/60 transition-opacity duration-150 ease-out motion-reduce:transition-none',
            pressed ? 'opacity-100' : 'opacity-0',
          )}
        />
        {splatKey > 0 ? (
          <motion.span
            key={`ring-${splatKey}`}
            aria-hidden="true"
            data-slot="stamp-ink-ring"
            className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-foreground/45"
            initial={{ opacity: 0.55, scale: reduced ? 1 : 0.92 }}
            animate={{ opacity: 0, scale: reduced ? 1 : 1.04 }}
            transition={{ duration: SPLAT_FADE_MS / 1000, ease: ease.out }}
          />
        ) : null}
      </Button>
      {splatKey > 0 ? (
        <motion.svg
          key={`splat-${splatKey}`}
          aria-hidden="true"
          viewBox="0 0 120 60"
          className="pointer-events-none absolute top-1/2 left-1/2 h-[150%] w-[130%] -translate-x-1/2 -translate-y-1/2 overflow-visible text-foreground/60"
          initial={{ opacity: 0.75 }}
          animate={{ opacity: 0 }}
          transition={{ duration: SPLAT_FADE_MS / 1000, ease: ease.out }}
        >
          <path
            fill="currentColor"
            d="M17 30c0-7 6-11 14-10 4-9 16-13 26-10 8-7 23-8 31-2 10-3 21 2 22 10 6 5 6 14 0 19-5 7-17 9-26 6-6 7-19 8-27 4-8 5-21 4-26-1-8-1-14-7-14-16Z"
          />
          <circle cx="27" cy="14" r="4" fill="currentColor" />
          <circle cx="101" cy="47" r="3.5" fill="currentColor" />
          <circle cx="108" cy="15" r="2.5" fill="currentColor" />
        </motion.svg>
      ) : null}
    </motion.div>
  )
}
