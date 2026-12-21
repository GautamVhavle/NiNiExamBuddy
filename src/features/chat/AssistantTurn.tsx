// src/features/chat/AssistantTurn.tsx, one assistant reply (docs/ai-elements.md §4.3):
// ruled sheet with the character avatar in the margin, WorkTrace, Markdown,
// notices, interrupted badge and Message pattern footer actions.
import { Suspense, lazy, memo, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CheckIcon, CopyIcon, RefreshCcwIcon } from 'lucide-react'
import { cn } from 'cn'
import { stripEmDashes } from '@shared/text'
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '@shared/personas'
import type { Feedback, NiniUIMessage, PersonaConfig } from '@shared/types'
import { RuledSheet } from '@/components/brand/RuledSheet'
import { Button } from '@/components/ui/button'
import {
  Message,
  MessageAvatar,
  MessageFooter,
  MessageHeader,
} from '@/components/ui/message'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { copy } from '@/copy'
import { hasMemoryChanges } from '@/features/memory/apply-ops'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { presets, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'
import { ErrorTurn } from './ErrorTurn'
import { FeedbackStamps } from './FeedbackStamps'
import { MemoryChip } from './MemoryChip'
import { NoticeBadge } from './NoticeBadge'
import { collectSources } from './SourcesLine'
import type { SourceDocumentPart } from './SourcesLine'
import { AssistantTurnMenu } from './ThreadMarker'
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

const TIME_FORMAT = new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric',
  minute: '2-digit',
})

function formatTime(value: number): string {
  return TIME_FORMAT.format(new Date(value))
}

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

function ActionButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick?: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            className="relative size-11 sm:size-8 sm:after:absolute sm:after:-inset-1.5 sm:after:content-['']"
            disabled={disabled}
            onClick={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>
        <p>{label}</p>
      </TooltipContent>
    </Tooltip>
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
  onRewind,
  onOpenSource,
  onOpenMemory,
  onMemoryForgotten,
  className,
}: AssistantTurnProps) {
  const showReasoning = useSettings((state) => state.showReasoning)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timeout = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timeout)
  }, [copied])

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
    (showReasoning && hasReasoning) ||
    hasSources ||
    hasMemory ||
    (streaming && showReasoning)

  if (!hasVisibleContent) return null

  const createdAt = message.metadata?.createdAt

  const handleCopy = () => {
    if (!replyText) return
    if (typeof navigator === 'undefined' || !navigator.clipboard) return
    void navigator.clipboard
      .writeText(replyText)
      .then(() => setCopied(true))
      .catch(() => {})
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
        <MessageHeader className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-display text-sm leading-none text-foreground">
            {activePersona.name}
          </span>
          {typeof createdAt === 'number' ? (
            <time
              className="font-hand text-xs text-muted-foreground"
              dateTime={new Date(createdAt).toISOString()}
            >
              {formatTime(createdAt)}
            </time>
          ) : null}
        </MessageHeader>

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
            onForgotten={
              onMemoryForgotten
                ? (memoryId) => onMemoryForgotten(message.id, memoryId)
                : undefined
            }
          />
        ) : null}

        {replyText || interrupted ? (
          <MessageFooter className="flex flex-wrap items-center gap-2">
            {completedReply && onFeedback ? (
              <FeedbackStamps
                messageId={message.id}
                value={message.metadata?.feedback}
                onChange={(feedback) => onFeedback(message.id, feedback)}
                disabled={feedbackDisabled || streaming}
                className="mr-auto"
              />
            ) : null}
            <div className="flex shrink-0 items-center gap-1">
              <ActionButton
                label={copied ? copy.chat.copied : copy.chat.copyReply}
                onClick={handleCopy}
                disabled={!replyText}
              >
                {copied ? <CheckIcon /> : <CopyIcon />}
              </ActionButton>
              {onRegenerate ? (
                <ActionButton
                  label={copy.chat.retry}
                  onClick={() => onRegenerate(message.id)}
                  disabled={streaming}
                >
                  <RefreshCcwIcon />
                </ActionButton>
              ) : null}
              {onRewind ? (
                <AssistantTurnMenu
                  onRewind={() => onRewind(message.id)}
                  disabled={streaming}
                />
              ) : null}
            </div>
          </MessageFooter>
        ) : null}
      </RuledSheet>
    </Message>
  )
}

/** Completed turns are memoised; only the streaming message re-renders. */
export const AssistantTurn = memo(AssistantTurnImpl)
AssistantTurn.displayName = 'AssistantTurn'
