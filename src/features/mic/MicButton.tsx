// src/features/mic/MicButton.tsx, composer mic with in-button download progress:
// the ring and percentage sit inside the 44 px mic control and align to its
// circle; hover/focus tooltip explains every background stage without exposing
// model internals. While listening, the circle expands into a pill with six
// symmetric live wave bars on the left and a dedicated stop button on the right.
import { useEffect } from 'react'
import { MicIcon, SquareIcon } from 'lucide-react'
import { cn } from 'cn'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Spinner } from '@/components/ui/spinner'
import { copy } from '@/copy'
import { useMotionPrefs } from '@/lib/motion'
import { stopListening, toggleMic } from './dictation'
import { refreshModelCacheState } from './engine'
import {
  MIC_MODEL_APPROX_BYTES,
  MIC_MODEL_SIZE_LABEL,
  formatBytes,
  formatRate,
  isMicHardwareSupported,
} from './model'
import { useMic } from './micStore'

const RADIUS = 20.5
const CIRCUMFERENCE = 2 * Math.PI * RADIUS
const PILL_WIDTH = 140
const WAVE_BARS = [0.38, 0.62, 1, 1, 0.62, 0.38] as const

export type MicButtonProps = {
  disabled?: boolean
  className?: string
}

export function MicButton({ disabled = false, className }: MicButtonProps) {
  const engineStatus = useMic((state) => state.engineStatus)
  const stage = useMic((state) => state.stage)
  const progress = useMic((state) => state.progress)
  const downloadedBytes = useMic((state) => state.downloadedBytes)
  const totalBytes = useMic((state) => state.totalBytes)
  const rateBytesPerSec = useMic((state) => state.rateBytesPerSec)
  const cached = useMic((state) => state.cached)
  const micStatus = useMic((state) => state.micStatus)
  const level = useMic((state) => state.level)
  const supported = isMicHardwareSupported()
  const { reduced } = useMotionPrefs()

  useEffect(() => {
    if (useMic.getState().cached === null) void refreshModelCacheState()
    return () => {
      const status = useMic.getState().micStatus
      if (status === 'listening' || status === 'starting') void stopListening()
    }
  }, [])

  const percent = progress === null ? null : Math.max(0, Math.min(100, Math.round(progress * 100)))
  const ringPercent =
    engineStatus === 'downloading' || (engineStatus === 'loading' && percent !== null)
      ? (percent ?? 0)
      : null
  const showSpinner =
    ringPercent === null &&
    (engineStatus === 'loading' ||
      engineStatus === 'warming' ||
      micStatus === 'starting' ||
      micStatus === 'stopping')
  const listening = micStatus === 'listening'
  const busy =
    engineStatus === 'downloading' ||
    engineStatus === 'loading' ||
    engineStatus === 'warming' ||
    micStatus === 'starting' ||
    micStatus === 'stopping'

  const tooltip = (() => {
    if (!supported) return copy.mic.unsupportedHover
    if (micStatus === 'listening') return copy.mic.listeningHover
    if (micStatus === 'starting') return copy.mic.startingHover
    if (micStatus === 'stopping') return copy.mic.stoppingHover
    if (engineStatus === 'downloading') {
      const p = percent ?? 0
      const done = formatBytes(downloadedBytes)
      const total = formatBytes(totalBytes || MIC_MODEL_APPROX_BYTES)
      const rate = formatRate(rateBytesPerSec)
      return `${copy.mic.downloadingHover
        .replace('{percent}', String(p))
        .replace('{done}', done)
        .replace('{total}', total)
        .replace('{rate}', rate)} · ${copy.mic.downloadingCancel}`
    }
    if (engineStatus === 'loading') {
      if (stage === 'cache') return copy.mic.cacheHover
      if (percent !== null) return copy.mic.unpackingHover.replace('{percent}', String(percent))
      return copy.mic.unpackingIndeterminate
    }
    if (engineStatus === 'warming') return copy.mic.warmingHover
    if (engineStatus === 'ready') return copy.mic.readyHover
    return cached
      ? copy.mic.cachedHover
      : copy.mic.needsDownloadHover.replace('{size}', MIC_MODEL_SIZE_LABEL)
  })()

  const announcement = !supported
    ? copy.mic.unsupported
    : micStatus === 'listening'
      ? copy.mic.status.listening
      : engineStatus === 'downloading'
        ? copy.mic.status.downloading
        : engineStatus === 'loading'
          ? copy.mic.status.loading
          : engineStatus === 'warming'
            ? copy.mic.status.warming
            : engineStatus === 'ready'
              ? copy.mic.status.ready
              : ''

  const visualState = !supported
    ? 'unsupported'
    : micStatus !== 'idle'
      ? micStatus
      : engineStatus === 'ready'
        ? 'ready'
        : engineStatus

  const waveScale = (base: number): number => {
    if (reduced) return base * 0.55
    return Math.max(0.14, Math.min(1, base * (0.42 + level * 0.9)))
  }

  const icon = showSpinner ? (
    <Spinner className="relative size-4" aria-hidden="true" />
  ) : ringPercent !== null ? (
    <span className="relative text-[10px] leading-none font-bold tabular-nums">
      {ringPercent}%
    </span>
  ) : (
    <MicIcon aria-hidden="true" className="size-4" />
  )

  return (
    <>
      <span
        data-slot="mic-button"
        data-mic-state={visualState}
        data-engine-status={engineStatus}
        data-mic-status={micStatus}
        style={listening ? { width: PILL_WIDTH } : undefined}
        className={cn(
          'relative inline-flex h-11 shrink-0 items-center overflow-hidden rounded-full align-middle transition-[width,background-color,color] duration-200 ease-out motion-reduce:transition-none',
          listening
            ? 'bg-primary text-primary-foreground'
            : 'w-11 bg-transparent',
          className,
        )}
      >
        {listening ? (
          <span
            data-slot="mic-listening"
            className="flex h-11 shrink-0 items-center"
            style={{ width: PILL_WIDTH }}
          >
            <span
              aria-hidden="true"
              data-slot="mic-waves"
              className="flex h-11 min-w-0 flex-1 items-center justify-center gap-[4px] pl-3"
            >
              {WAVE_BARS.map((base, index) => (
                <span
                  key={index}
                  data-slot="mic-wave-bar"
                  style={{ transform: `scaleY(${waveScale(base).toFixed(3)})` }}
                  className={cn(
                    'h-5 w-[3px] shrink-0 origin-center rounded-full bg-current',
                    !reduced && 'transition-transform duration-100 ease-out',
                  )}
                />
              ))}
            </span>
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    data-slot="mic-stop"
                    aria-label={copy.mic.stopButton}
                    title={copy.mic.stopButton}
                    onClick={() => void stopListening()}
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-primary-foreground outline-none transition-colors hover:bg-primary-foreground/15 focus-visible:ring-2 focus-visible:ring-primary-foreground focus-visible:ring-inset motion-reduce:transition-none"
                  />
                }
              >
                <SquareIcon aria-hidden="true" className="size-3.5 fill-current" />
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-72">
                <p className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">
                  {copy.mic.listeningHover}
                </p>
              </TooltipContent>
            </Tooltip>
          </span>
        ) : (
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  aria-label={tooltip}
                  aria-busy={busy || undefined}
                  aria-disabled={!supported || disabled || undefined}
                  disabled={disabled}
                  onClick={() => {
                    if (disabled) return
                    void toggleMic()
                  }}
                  className={cn(
                    'relative inline-flex size-11 shrink-0 items-center justify-center rounded-full border-2 outline-none transition-[background-color,border-color,color,box-shadow] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none',
                    ringPercent !== null
                      ? 'border-transparent bg-background text-foreground'
                      : 'border-border bg-background text-foreground hover:bg-accent hover:text-accent-foreground',
                    !supported && 'text-muted-foreground',
                  )}
                />
              }
            >
              {ringPercent !== null ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-1/2 size-11 -translate-x-1/2 -translate-y-1/2"
                >
                  <svg viewBox="0 0 44 44" className="size-11 -rotate-90">
                    <circle
                      cx="22"
                      cy="22"
                      r={RADIUS}
                      fill="none"
                      strokeWidth="3"
                      style={{ stroke: 'var(--border)' }}
                    />
                    <circle
                      cx="22"
                      cy="22"
                      r={RADIUS}
                      fill="none"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={CIRCUMFERENCE}
                      strokeDashoffset={CIRCUMFERENCE * (1 - ringPercent / 100)}
                      style={{ stroke: 'var(--primary)' }}
                      className="transition-[stroke-dashoffset] duration-150 ease-out motion-reduce:transition-none"
                    />
                  </svg>
                </span>
              ) : null}
              {icon}
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-72">
              <p className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">{tooltip}</p>
            </TooltipContent>
          </Tooltip>
        )}
      </span>
      <span role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </span>
    </>
  )
}
