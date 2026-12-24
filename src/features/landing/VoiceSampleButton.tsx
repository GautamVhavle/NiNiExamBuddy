// Compact audio preview used by the landing dashboard turns, teacher cards
// and voice section. Plays real bundled Hinglish samples through the app's
// shared `useVoicePlayer` store so only one clip ever plays at a time.
import { SquareIcon, Volume2Icon } from 'lucide-react'
import { cn } from 'cn'
import { Spinner } from '@/components/ui/spinner'
import { copy } from '@/copy'
import { useVoicePlayer } from '@/features/voice/player'

export type VoiceSampleButtonProps = {
  playKey: string
  src: string
  /** Character or voice name used in accessible labels. */
  name: string
  label?: string
  stopLabel?: string
  variant?: 'app' | 'landing' | 'landing-solid'
  showBars?: boolean
  disabled?: boolean
  className?: string
  title?: string
  onPlay?: () => void
}

export function AudioBars({
  className,
  active = false,
}: {
  className?: string
  active?: boolean
}) {
  return (
    <span
      aria-hidden="true"
      data-slot="voice-bars"
      data-active={active ? 'true' : undefined}
      className={cn(
        'inline-flex h-4 shrink-0 items-end justify-center gap-[2px]',
        active && 'ld-audio-bars-active',
        className,
      )}
    >
      <span className="ld-audio-bar h-2 w-[2.5px] rounded-full bg-current" />
      <span className="ld-audio-bar ld-audio-bar-2 h-4 w-[2.5px] rounded-full bg-current" />
      <span className="ld-audio-bar ld-audio-bar-3 h-3 w-[2.5px] rounded-full bg-current" />
    </span>
  )
}

export function VoiceSampleButton({
  playKey,
  src,
  name,
  label = copy.voice.preview,
  stopLabel = copy.voice.stop,
  variant = 'app',
  showBars = false,
  disabled = false,
  className,
  title,
  onPlay,
}: VoiceSampleButtonProps) {
  const activeStatus = useVoicePlayer((state) =>
    state.key === playKey ? state.status : 'idle',
  )
  const toggleSample = useVoicePlayer((state) => state.toggleSample)

  const loading = activeStatus === 'loading'
  const playing = activeStatus === 'playing'
  const active = loading || playing

  const aria = loading
    ? copy.voice.previewLoadingAria.replace('{name}', name)
    : playing
      ? copy.voice.previewStopAria.replace('{name}', name)
      : copy.voice.previewAria.replace('{name}', name)

  const visibleLabel = loading
    ? copy.voice.loadingShort
    : playing
      ? stopLabel
      : label

  const tone =
    variant === 'app'
      ? cn(
          'inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-transparent px-2.5 text-xs font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none',
          active
            ? 'bg-primary/10 text-primary'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
        )
      : variant === 'landing-solid'
        ? cn(
            'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border-2 border-ld-ink px-3.5 text-xs font-bold outline-none transition-[transform,background-color,box-shadow] duration-150 active:translate-y-0.5 active:shadow-none motion-reduce:transition-none',
            active
              ? 'bg-ld-ink text-white shadow-none'
              : 'bg-ld-lemon text-ld-ink shadow-[2px_2px_0_var(--ld-ink)] hover:-translate-y-0.5 hover:bg-white',
          )
        : cn(
            'inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-ld-line bg-white/85 px-3 text-[11px] font-bold text-ld-ink outline-none transition-[transform,background-color,border-color,box-shadow] duration-150 motion-reduce:transition-none',
            active
              ? 'border-ld-ink bg-ld-lemon/70 text-ld-ink'
              : 'hover:-translate-y-0.5 hover:border-ld-ink/35 hover:bg-ld-lemon/40',
          )

  return (
    <button
      type="button"
      data-slot="voice-sample-button"
      data-state={loading ? 'loading' : playing ? 'playing' : 'idle'}
      aria-label={aria}
      aria-pressed={active}
      title={title ?? visibleLabel}
      disabled={disabled}
      onClick={() => {
        onPlay?.()
        toggleSample({ key: playKey, src })
      }}
      className={cn(tone, className)}
    >
      {loading ? (
        <Spinner className="size-3.5 shrink-0" aria-hidden="true" />
      ) : playing ? (
        showBars ? (
          <AudioBars active />
        ) : (
          <SquareIcon aria-hidden="true" className="size-3.5 shrink-0 fill-current" />
        )
      ) : showBars ? (
        <AudioBars className="opacity-70" />
      ) : (
        <Volume2Icon aria-hidden="true" className="size-3.5 shrink-0" />
      )}
      <span className="min-w-0 whitespace-nowrap">{visibleLabel}</span>
    </button>
  )
}
