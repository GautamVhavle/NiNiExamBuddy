// src/features/mic/MicButton.tsx, composer mic with in-button download progress:
// the ring and percentage live inside the 44 px mic control; hover/focus
// tooltip explains every background stage without exposing model internals.
import { useEffect } from 'react'
import { MicIcon, SquareIcon } from 'lucide-react'
import { cn } from 'cn'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Spinner } from '@/components/ui/spinner'
import { copy } from '@/copy'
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

const RADIUS = 19
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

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
  const supported = isMicHardwareSupported()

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

  const icon = showSpinner ? (
    <Spinner className="relative size-4" aria-hidden="true" />
  ) : ringPercent !== null ? (
    <span className="relative text-[10px] leading-none font-bold tabular-nums">
      {ringPercent}%
    </span>
  ) : listening ? (
    <SquareIcon aria-hidden="true" className="size-3.5 fill-current" />
  ) : (
    <MicIcon aria-hidden="true" className="size-4" />
  )

  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              data-slot="mic-button"
              data-mic-state={visualState}
              data-engine-status={engineStatus}
              data-mic-status={micStatus}
              aria-label={tooltip}
              aria-pressed={listening}
              aria-busy={busy || undefined}
              aria-disabled={!supported || disabled || undefined}
              disabled={disabled}
              onClick={() => {
                if (disabled) return
                void toggleMic()
              }}
              className={cn(
                'relative inline-flex size-11 shrink-0 items-center justify-center rounded-full border-2 outline-none transition-[background-color,border-color,color,box-shadow] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none',
                listening
                  ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground'
                  : 'border-border bg-background text-foreground hover:bg-accent hover:text-accent-foreground',
                !supported && 'text-muted-foreground',
                className,
              )}
            />
          }
        >
          {ringPercent !== null ? (
            <svg
              aria-hidden="true"
              viewBox="0 0 44 44"
              className="absolute inset-0 size-11 -rotate-90"
            >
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
          ) : null}
          {icon}
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-72">
          <p className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">{tooltip}</p>
        </TooltipContent>
      </Tooltip>
      <span role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </span>
    </>
  )
}
