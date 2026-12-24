// src/features/voice/SampleVoiceButton.tsx, plays a bundled static Hinglish
// sample (character greeting or voice-preset preview) through the shared player.
import { SquareIcon, Volume2Icon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { copy } from '@/copy'
import { useVoicePlayer } from './player'

const PAPER_BUTTON =
  'min-h-11 border-2 border-foreground/80 bg-paper text-foreground whitespace-normal shadow-ink hover:bg-card hover:text-foreground dark:border-foreground/80 dark:bg-paper dark:text-foreground dark:hover:bg-card'

export type SampleVoiceButtonProps = {
  playKey: string
  src: string
  /** Character or preset name used in aria labels. */
  personaName: string
  iconOnly?: boolean
  className?: string
}

export function SampleVoiceButton({
  playKey,
  src,
  personaName,
  iconOnly = false,
  className,
}: SampleVoiceButtonProps) {
  const activeStatus = useVoicePlayer((state) =>
    state.key === playKey ? state.status : 'idle',
  )
  const toggleSample = useVoicePlayer((state) => state.toggleSample)

  const loading = activeStatus === 'loading'
  const playing = activeStatus === 'playing'
  const active = loading || playing

  const aria = loading
    ? copy.voice.previewLoadingAria.replace('{name}', personaName)
    : playing
      ? copy.voice.previewStopAria.replace('{name}', personaName)
      : copy.voice.previewAria.replace('{name}', personaName)

  const label = loading
    ? copy.voice.loadingShort
    : playing
      ? copy.voice.stop
      : copy.voice.preview

  const icon = loading ? (
    <Spinner className="size-4" aria-hidden="true" />
  ) : playing ? (
    <SquareIcon aria-hidden="true" />
  ) : (
    <Volume2Icon aria-hidden="true" />
  )

  if (iconOnly) {
    return (
      <Button
        type="button"
        variant="outline"
        size="icon-lg"
        className={cn(PAPER_BUTTON, 'size-11 shrink-0 rounded-lg p-0', className)}
        aria-label={aria}
        title={label}
        aria-pressed={active}
        onClick={() => toggleSample({ key: playKey, src })}
      >
        {icon}
      </Button>
    )
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn(PAPER_BUTTON, 'gap-1.5 px-3', className)}
      aria-label={aria}
      title={label}
      aria-pressed={active}
      onClick={() => toggleSample({ key: playKey, src })}
    >
      {icon}
      {label}
    </Button>
  )
}
