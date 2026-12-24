// src/features/chat/AssistantTurn.tsx, one assistant reply (docs/ai-elements.md §4.3):
// ruled sheet with the character avatar in the margin, WorkTrace, Markdown,
// notices, interrupted badge and Message pattern footer actions.
import { Suspense, lazy, memo, useMemo } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CheckIcon, CopyIcon, RefreshCcwIcon } from 'lucide-react'
import { cn } from 'cn'
import { stripEmDashes } from '@shared/text'
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '@shared/personas'
import type { Feedback, NiniUIMessage, PersonaConfig } from '@shared/types'
import { RuledSheet } from '@/components/brand/RuledSheet'
import { Message, MessageAvatar, MessageFooter } from '@/components/ui/message'
import { copy } from '@/copy'
import { hasMemoryChanges } from '@/features/memory/apply-ops'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { ReplyVoiceButton } from '@/features/voice/ReplyVoiceButton'
import { presets, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'
import { ErrorTurn } from './ErrorTurn'
import { FeedbackStamps } from './FeedbackStamps'
import { MemeCard } from './MemeCard'
import { MemoryChip } from './MemoryChip'
import { NoticeBadge } from './NoticeBadge'
import { collectSources } from './SourcesLine'
import type { SourceDocumentPart } from './SourcesLine'
import { AssistantTurnMenu } from './ThreadMarker'
import { TurnActionButton, TurnActions } from './TurnChrome'
import { TurnHeader } from './TurnHeader'
import { useCopyFeedback } from './use-copy-feedback'
import { WorkTrace } from './WorkTrace'

// Streamdown, math and mermaid are heavy and irrelevant until a reply exists:
// the Markdown chunk loads on first assistant turn, with plain text as fallback.
const Markdown = lazy(() =>
  import('./Markdown').then((module) => ({ default: module.Markdown })),
)

function MarkdownFallback({ text }: { text: string }) {
  return (
    <div
      data-slot="markdown-loading"
      className="typeset typeset-nini min-w-0 max-w-full whitespace-pre-wrap wrap-break-word [overflow-wrap:anywhere]"
    >
      {text}
    </div>
  )
}

export type AssistantTurnProps = {
  message: NiniUIMessage
  streaming?: boolean
  persona?: PersonaConfig
  /** False for earlier turns in a consecutive same-character MessageGroup. */
  showAvatar?: boolean
  /** Live stream error for an interrupted last turn; maps to user-safe copy. */
  error?: unknown
  onRegenerate?: (messageId: string) => void
  /** Teacher-stamp feedback on a completed reply (got-it / simpler / lost). */
  onFeedback?: (messageId: string, feedback: Feedback) => void
  /** True while another turn is streaming, stamps are disabled, not pressable. */
  feedbackDisabled?: boolean
  /** Pop-stagger the stamps only when this is the newest reply that just landed. */
  feedbackAnimateIn?: boolean
  /** Slide/fade the memory notes only when this reply just landed in session. */
  memoryAnimateIn?: boolean
  /** Pop the side-call meme in only when this reply just landed in session. */
  memeAnimateIn?: boolean
  /** Live mastery cue slot, only passed for the latest completed reply. */
  masteryCue?: ReactNode
  /** Rewind to this assistant turn (offered only when later messages exist). */
  onRewind?: (messageId: string) => void
  onOpenSource?: (part: SourceDocumentPart) => void
  onOpenMemory?: (memoryId: string) => void
  /** A saved memory chip was forgotten (*Bhool ja*), persist the updated chip state. */
  onMemoryForgotten?: (messageId: string, memoryId: string) => void
  className?: string
}

type NoticePart = Extract<NiniUIMessage['parts'][number], { type: 'data-notice' }>
type MemoryChipPart = Extract<
  NiniUIMessage['parts'][number],
  { type: 'data-memoryChip' }
>
type MemePart = Extract<NiniUIMessage['parts'][number], { type: 'data-meme' }>

function resolvePersona(message: NiniUIMessage, fallback?: PersonaConfig): PersonaConfig {
  const fallbackPersona =
    fallback ?? BUILT_IN_PERSONAS.find((item) => item.id === DEFAULT_PERSONA_ID)
  const id = message.metadata?.personaId ?? fallbackPersona?.id ?? DEFAULT_PERSONA_ID
  if (fallback && fallback.id === id) return fallback
  const builtIn = BUILT_IN_PERSONAS.find((item) => item.id === id)
  if (builtIn) return builtIn
  return fallbackPersona ?? BUILT_IN_PERSONAS[0]
}

function CharacterAvatar({ persona }: { persona: PersonaConfig }) {
  const { reduced } = useMotionPrefs()

  // Switching character swaps the margin avatar with `fadeSwap`
  // (docs/design-system.md §3); reduced motion skips the mount fade. Keep the
  // avatar idle while streaming: the circular MessageAvatar clips the thinking
  // mood's thought-bubble props, so thinking is shown by the trace line instead.
  return (
    <AnimatePresence mode="wait">
      <motion.span
        key={persona.id}
        data-slot="character-avatar"
        data-persona-id={persona.id}
        data-motion="fadeSwap"
        variants={presets.fadeSwap}
        initial={reduced ? false : 'initial'}
        animate="animate"
        exit="exit"
        className="inline-flex shrink-0"
      >
        <PersonaAvatar persona={persona} interactive />
      </motion.span>
    </AnimatePresence>
  )
}

function AssistantTurnImpl({
  message,
  streaming = false,
  persona,
  showAvatar = true,
  error,
  onRegenerate,
  onFeedback,
  feedbackDisabled = false,
  feedbackAnimateIn = false,
  memoryAnimateIn = false,
  memeAnimateIn = false,
  masteryCue,
  onRewind,
  onOpenSource,
  onOpenMemory,
  onMemoryForgotten,
  className,
}: AssistantTurnProps) {
  const showReasoning = useSettings((state) => state.showReasoning)
  const { copied, copy: copyText } = useCopyFeedback()

  const activePersona = resolvePersona(message, persona)
  const textParts = message.parts.filter(
    (part): part is Extract<NiniUIMessage['parts'][number], { type: 'text' }> =>
      part.type === 'text' && part.text.trim().length > 0,
  )
  const replyText = stripEmDashes(textParts.map((part) => part.text).join('\n\n'))
  const notices = message.parts.filter(
    (part): part is NoticePart => part.type === 'data-notice',
  )
  const memoryChipPart = message.parts.find(
    (part): part is MemoryChipPart => part.type === 'data-memoryChip',
  )
  const hasMemoryChip =
    memoryChipPart !== undefined && hasMemoryChanges(memoryChipPart.data)
  const memes = message.parts.filter(
    (part): part is MemePart => part.type === 'data-meme' && part.data !== undefined,
  )
  const sources = useMemo(() => collectSources(message.parts), [message.parts])
  const hasReasoning = message.parts.some(
    (part) => part.type === 'reasoning' && part.text.trim().length > 0,
  )
  const hasSources = sources.length > 0
  const hasMemory = (message.metadata?.memoryIds?.length ?? 0) > 0
  const interrupted = message.metadata?.interrupted === true
  const completedReply = !streaming && !interrupted && replyText.length > 0

  const hasVisibleContent =
    replyText.length > 0 ||
    interrupted ||
    notices.length > 0 ||
    hasMemoryChip ||
    memes.length > 0 ||
    (showReasoning && hasReasoning) ||
    hasSources ||
    hasMemory ||
    (streaming && showReasoning)

  if (!hasVisibleContent) return null

  const createdAt = message.metadata?.createdAt

  const handleCopy = () => {
    if (!replyText) return
    copyText(replyText)
  }

  return (
    <Message
      className={cn('min-w-0 max-sm:flex-col', className)}
      data-role="assistant"
      data-message-id={message.id}
      data-streaming={streaming ? 'true' : undefined}
      data-interrupted={interrupted ? 'true' : undefined}
    >
      {showAvatar ? (
        <MessageAvatar className="mt-4 self-start translate-y-0!">
          <CharacterAvatar persona={activePersona} />
        </MessageAvatar>
      ) : (
        <MessageAvatar aria-hidden="true" className="mt-4 self-start translate-y-0!" />
      )}
      <RuledSheet className={cn('min-w-0 gap-2', streaming && 'min-h-20')}>
        <TurnHeader persona={activePersona} createdAt={createdAt} />

        <WorkTrace
          message={message}
          streaming={streaming}
          personaId={activePersona.id}
          onOpenSource={onOpenSource}
          onOpenMemory={onOpenMemory}
        />

        {replyText ? (
          <Suspense fallback={<MarkdownFallback text={replyText} />}>
            <Markdown
              text={replyText}
              streaming={streaming}
              accent={activePersona.accent}
              sources={sources}
            />
          </Suspense>
        ) : null}

        {notices.length > 0 ? (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {notices.map((part, index) => (
              <NoticeBadge
                key={part.id ?? `${message.id}:notice:${index}`}
                kind={part.data.kind}
                text={part.data.text}
              />
            ))}
          </div>
        ) : null}

        {interrupted ? (
          <ErrorTurn
            inline
            error={error}
            message={error === undefined ? copy.chat.interrupted : undefined}
            onRetry={
              onRegenerate && !streaming ? () => onRegenerate(message.id) : undefined
            }
          />
        ) : null}

        {memoryChipPart ? (
          <MemoryChip
            result={memoryChipPart.data}
            animateIn={memoryAnimateIn}
            onForgotten={
              onMemoryForgotten
                ? (memoryId) => onMemoryForgotten(message.id, memoryId)
                : undefined
            }
          />
        ) : null}

        {memes.length > 0 ? (
          <div className="flex min-w-0 flex-wrap items-start gap-3">
            {memes.map((part, index) => (
              <MemeCard
                key={`${message.id}:meme:${index}`}
                meme={part.data}
                animateIn={memeAnimateIn}
              />
            ))}
          </div>
        ) : null}

        {replyText || interrupted ? (
          <MessageFooter className="flex min-w-0 flex-wrap items-center gap-2">
            {completedReply && onFeedback ? (
              <FeedbackStamps
                messageId={message.id}
                value={message.metadata?.feedback}
                onChange={(feedback) => onFeedback(message.id, feedback)}
                disabled={feedbackDisabled || streaming}
                animateIn={feedbackAnimateIn}
                className="min-w-0"
              />
            ) : null}
            <div className="ms-auto flex min-w-0 items-center gap-1">
              {replyText ? (
                <ReplyVoiceButton
                  messageId={message.id}
                  text={replyText}
                  persona={activePersona}
                  disabled={streaming}
                />
              ) : null}
              <TurnActions copied={copied}>
                <TurnActionButton
                  label={copied ? copy.chat.actions.copied : copy.chat.actions.copyReply}
                  onClick={handleCopy}
                  disabled={!replyText}
                >
                  {copied ? (
                    <CheckIcon aria-hidden="true" />
                  ) : (
                    <CopyIcon aria-hidden="true" />
                  )}
                </TurnActionButton>
                {onRegenerate ? (
                  <TurnActionButton
                    label={copy.chat.actions.retry}
                    onClick={() => onRegenerate(message.id)}
                    disabled={streaming}
                  >
                    <RefreshCcwIcon aria-hidden="true" />
                  </TurnActionButton>
                ) : null}
                {onRewind ? (
                  <AssistantTurnMenu
                    onRewind={() => onRewind(message.id)}
                    disabled={streaming}
                  />
                ) : null}
              </TurnActions>
            </div>
          </MessageFooter>
        ) : null}

        {completedReply && masteryCue ? masteryCue : null}
      </RuledSheet>
    </Message>
  )
}

/** Completed turns are memoised; only the streaming message re-renders. */
export const AssistantTurn = memo(AssistantTurnImpl)
AssistantTurn.displayName = 'AssistantTurn'
