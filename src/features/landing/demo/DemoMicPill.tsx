// Shared landing mic control: idle 44 px circle that expands into a 140 px
// primary pill with six symmetric wave bars and a dedicated stop button.
// Matches the real composer MicButton geometry and collapse motion.
import { SquareIcon, MicIcon } from 'lucide-react'
import { cn } from 'cn'
import { useMotionPrefs } from '@/lib/motion'

const WAVE_BARS = [0.38, 0.62, 1, 1, 0.62, 0.38] as const

export type DemoMicPillProps = {
  listening: boolean
  level: number
  onStart: () => void
  onStop: () => void
  labels: {
    start: string
    stop: string
    listening: string
  }
  /** Hide the control visually on very narrow composer rows while listening. */
  className?: string
  pillWidth?: number
  dataSlot?: string
  disabled?: boolean
}

export function DemoMicPill({
  listening,
  level,
  onStart,
  onStop,
  labels,
  className,
  pillWidth = 140,
  dataSlot = 'landing-demo-mic',
  disabled = false,
}: DemoMicPillProps) {
  const { reduced } = useMotionPrefs()

  const waveScale = (base: number): number => {
    if (reduced) return base * 0.55
    return Math.max(0.14, Math.min(1, base * (0.42 + level * 0.9)))
  }

  return (
    <span
      data-slot={dataSlot}
      data-state={listening ? 'listening' : 'idle'}
      style={listening ? { width: pillWidth } : undefined}
      className={cn(
        'relative inline-flex h-11 shrink-0 items-center overflow-hidden rounded-full border-2 align-middle transition-[width,background-color,border-color,color] duration-200 ease-out motion-reduce:transition-none',
        listening
          ? 'border-transparent bg-primary text-primary-foreground'
          : 'w-11 border-border bg-background text-foreground hover:bg-accent hover:text-accent-foreground',
        className,
      )}
    >
      {listening ? (
        <>
          <span
            aria-hidden="true"
            data-slot="demo-mic-waves"
            className="flex h-11 min-w-0 flex-1 items-center justify-center gap-[4px] pl-3"
          >
            {WAVE_BARS.map((base, index) => (
              <span
                key={index}
                data-slot="demo-wave-bar"
                style={{ transform: `scaleY(${waveScale(base).toFixed(3)})` }}
                className={cn(
                  'h-5 w-[3px] shrink-0 origin-center rounded-full bg-current',
                  !reduced && 'transition-transform duration-100 ease-out',
                )}
              />
            ))}
          </span>
          <button
            type="button"
            data-slot="demo-mic-stop"
            aria-label={labels.stop}
            title={labels.stop}
            onClick={onStop}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-primary-foreground outline-none transition-colors hover:bg-primary-foreground/15 focus-visible:ring-2 focus-visible:ring-primary-foreground focus-visible:ring-inset motion-reduce:transition-none"
          >
            <SquareIcon aria-hidden="true" className="size-3.5 fill-current" />
          </button>
        </>
      ) : (
        <button
          type="button"
          data-slot="demo-mic-start"
          aria-label={labels.start}
          title={labels.start}
          disabled={disabled}
          onClick={onStart}
          className="inline-flex size-full items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50"
        >
          <MicIcon aria-hidden="true" className="size-4" />
        </button>
      )}
    </span>
  )
}
