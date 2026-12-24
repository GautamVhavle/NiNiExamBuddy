// src/features/voice/ReplyVoiceButton.tsx, "Jawab suno" action for an assistant
// reply: fetches/caches character-voice audio and toggles the shared player.
// Auto-play is triggered from ChatView's finish handler (new replies only).
import { useMemo } from 'react'
import { SquareIcon, Volume2Icon } from 'lucide-react'
import { voiceIdForPersona } from '@shared/voices'
import type { PersonaConfig } from '@shared/types'
import { copy } from '@/copy'
import { Spinner } from '@/components/ui/spinner'
import { TurnActionButton } from '@/features/chat/TurnChrome'
import { useVoicePlayer } from './player'
import { replyToSpeech } from './speech-text'

export type ReplyVoiceButtonProps = {
  messageId: string
  text: string
  persona: PersonaConfig
  disabled?: boolean
  className?: string
}

export function ReplyVoiceButton({
  messageId,
  text,
  persona,
  disabled = false,
  className,
}: ReplyVoiceButtonProps) {
  const playKey = `reply:${messageId}`
  const voiceId = voiceIdForPersona(persona)
  const spoken = useMemo(() => replyToSpeech(text), [text])
  const activeStatus = useVoicePlayer((state) =>
    state.key === playKey ? state.status : 'idle',
  )
  const toggleReply = useVoicePlayer((state) => state.toggleReply)

  const empty = spoken.text.length === 0
  const loading = activeStatus === 'loading'
  const playing = activeStatus === 'playing'
  const ready = activeStatus === 'ready'
  const name = persona.name

  const label = loading
    ? copy.voice.loading
    : playing
      ? copy.voice.stop
      : ready
        ? copy.voice.resume
        : copy.voice.listen

  const aria = loading
    ? copy.voice.loadingAria.replace('{name}', name)
    : playing
      ? copy.voice.stopAria.replace('{name}', name)
      : ready
        ? copy.voice.resumeAria.replace('{name}', name)
        : copy.voice.listenAria.replace('{name}', name)

  return (
    <TurnActionButton
      label={aria}
      title={label}
      onClick={() => toggleReply({ key: playKey, text, voiceId })}
      disabled={disabled || empty}
      className={
        loading || playing ? `text-primary ${className ?? ''}`.trim() : className
      }
    >
      {loading ? (
        <Spinner className="size-4" aria-hidden="true" />
      ) : playing ? (
        <SquareIcon aria-hidden="true" />
      ) : (
        <Volume2Icon aria-hidden="true" />
      )}
    </TurnActionButton>
  )
}
