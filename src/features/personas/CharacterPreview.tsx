// src/features/personas/CharacterPreview.tsx, "Test kar" preview chat panel
// (docs/design-system.md §7 Characters studio).
//
// Sends one editable question (default "Gravity kya hai?") to POST /api/chat
// with a manually built ChatRequestBody that carries the *draft* persona and the
// learner's current soul. Nothing is persisted: no thread, no message, no title
// and no memory ops are written client-side (`wantTitle` / `wantMemoryOps` are
// false, data parts are ignored). The soul selection still reuses the existing
// `selectSoulPayload`, which can touch `lastUsedAt` on selected memories just
// like a real turn. The AI SDK UI message stream is parsed with
// `parseJsonEventStream` + `readUIMessageStream` and rendered with the same
// AI Elements (MessageScroller, WorkTrace, Markdown, RuledSheet, StickyNote) as
// a real turn inside a bounded paper chat frame.
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { parseJsonEventStream, readUIMessageStream, uiMessageChunkSchema } from 'ai'
import type { UIMessageChunk } from 'ai'
import { nanoid } from 'nanoid'
import { motion } from 'motion/react'
import {
  ArrowLeftIcon,
  EraserIcon,
  MessageSquareIcon,
  PencilLineIcon,
  SparklesIcon,
  SquareIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { authFetch } from '@/features/auth/token'
import { apiUrl } from '@/lib/api-base'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import { DEFAULT_TIER, TIERS } from '@shared/tiers'
import type {
  ChatRequestBody,
  NiniUIMessage,
  PersonaConfig,
  SoulPayload,
} from '@shared/types'
import { RuledSheet } from '@/components/brand/RuledSheet'
import { StickyNote } from '@/components/brand/StickyNote'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Message, MessageAvatar, MessageHeader } from '@/components/ui/message'
import {
  MessageScroller,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '@/components/ui/message-scroller'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { copy, pickLine } from '@/copy'
import { ErrorTurn } from '@/features/chat/ErrorTurn'
import { Markdown } from '@/features/chat/Markdown'
import { WorkTrace } from '@/features/chat/WorkTrace'
import { selectSoulPayload } from '@/features/memory/select'
import { presets, useMotionPrefs } from '@/lib/motion'
import {
  personaAccentBand,
  personaCastRole,
  previewPersonaFromDraft,
  validatePersonaDraft,
} from './character-card'
import type { PersonaDraft } from './character-card'
import { PersonaAvatar } from './PersonaAvatar'

export type CharacterPreviewProps = {
  draft: PersonaDraft
  /** Phone editor: return to the Banao tab; omitted on desktop and kitchen sink. */
  onBackToBuild?: () => void
  className?: string
}

type TextPart = Extract<NiniUIMessage['parts'][number], { type: 'text' }>
type PreviewStatus = 'idle' | 'streaming' | 'done' | 'stopped' | 'error'
type ParsedChunk =
  | { success: true; value: UIMessageChunk }
  | { success: false; error: unknown }

class PreviewHttpError extends Error {
  statusCode: number
  responseBody: string
  constructor(statusCode: number, responseBody: string) {
    super(responseBody || `Preview request failed (${statusCode})`)
    this.name = 'PreviewHttpError'
    this.statusCode = statusCode
    this.responseBody = responseBody
  }
}

const EMPTY_SOUL: SoulPayload = { profile: null, memories: [], struggles: [] }
const THINKING_LABELS: Record<string, readonly string[]> = copy.thinking.labels
const TRANSCRIPT_HEIGHT = 'h-[min(15rem,38dvh)] lg:h-[min(17rem,42dvh)]'

function thinkingLabelsFor(personaId: string): readonly string[] {
  return (
    THINKING_LABELS[personaId] ??
    THINKING_LABELS[DEFAULT_PERSONA_ID] ??
    [copy.chat.thinking]
  )
}

export function CharacterPreview({
  draft,
  onBackToBuild,
  className,
}: CharacterPreviewProps) {
  const questionId = useId()
  const { reduced } = useMotionPrefs()
  const [previewId] = useState(() => `preview-${nanoid(10)}`)
  const [question, setQuestion] = useState<string>(copy.characters.preview.defaultQuestion)
  const [questionError, setQuestionError] = useState<string | null>(null)
  const [status, setStatus] = useState<PreviewStatus>('idle')
  const [reply, setReply] = useState<NiniUIMessage | null>(null)
  const [usedPersona, setUsedPersona] = useState<PersonaConfig | null>(null)
  const [lastQuestion, setLastQuestion] = useState('')
  const [runKey, setRunKey] = useState(0)
  const [error, setError] = useState<unknown>(null)
  const abortRef = useRef<AbortController | null>(null)
  const runRef = useRef(0)

  const previewPersona = useMemo(
    () => previewPersonaFromDraft(draft, previewId),
    [draft, previewId],
  )
  const draftErrors = useMemo(() => validatePersonaDraft(draft), [draft])
  const hasDraftIssues = Object.keys(draftErrors).length > 0

  const activePersona = usedPersona ?? previewPersona
  const streaming = status === 'streaming'
  const role = personaCastRole(previewPersona)
  const activeRole = personaCastRole(activePersona)
  const tagline = previewPersona.tagline.trim()
  const accentBand = personaAccentBand(previewPersona.accent)

  const replyText = useMemo(() => {
    if (!reply) return ''
    const parts: TextPart[] = reply.parts.filter(
      (part): part is TextPart => part.type === 'text' && part.text.trim().length > 0,
    )
    return parts.map((part) => part.text).join('\n\n')
  }, [reply])

  const hasReasoning = useMemo(
    () =>
      reply?.parts.some(
        (part) => part.type === 'reasoning' && part.text.trim().length > 0,
      ) ?? false,
    [reply],
  )

  const thinkingLabel = useMemo(
    () =>
      pickLine(
        thinkingLabelsFor(activePersona.id),
        `${previewId}:${runKey}:thinking`,
      ),
    [activePersona.id, previewId, runKey],
  )

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const stop = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  const clear = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    runRef.current += 1
    setStatus('idle')
    setReply(null)
    setUsedPersona(null)
    setError(null)
    setLastQuestion('')
    setQuestionError(null)
    setQuestion(copy.characters.preview.defaultQuestion)
  }, [])

  const runTest = useCallback(
    async (questionOverride?: string) => {
      const raw = questionOverride ?? question
      const trimmed = raw.trim()
      if (trimmed.length === 0) {
        setQuestionError(copy.characters.preview.questionRequired)
        return
      }
      if (questionOverride !== undefined) setQuestion(questionOverride)
      setQuestionError(null)
      abortRef.current?.abort()
      runRef.current += 1
      const run = runRef.current
      const controller = new AbortController()
      abortRef.current = controller
      setStatus('streaming')
      setError(null)
      setReply(null)
      setLastQuestion(trimmed)
      setUsedPersona(previewPersona)
      setRunKey((key) => key + 1)
      let streamError: unknown

      try {
        let soul = EMPTY_SOUL
        try {
          soul = await selectSoulPayload({
            query: trimmed,
            budget: TIERS[DEFAULT_TIER].budgets.soulTokens,
          })
        } catch {
          // Storage blocked: preview still works with an empty soul.
        }
        if (runRef.current !== run) return

        const userMessage: NiniUIMessage = {
          id: `preview-u-${nanoid(8)}`,
          role: 'user',
          parts: [{ type: 'text', text: trimmed }],
          metadata: { createdAt: Date.now() },
        }
        const body: ChatRequestBody = {
          id: previewId,
          messages: [userMessage],
          tier: DEFAULT_TIER,
          persona: previewPersona,
          soul,
          intent: 'chat',
          context: [],
          wantTitle: false,
          wantMemoryOps: false,
        }

        const response = await authFetch(apiUrl('/api/chat'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        })
        if (!response.ok) {
          const rawError = await response.text().catch(() => '')
          throw new PreviewHttpError(response.status, rawError)
        }
        if (!response.body) throw new Error(copy.errors.upstream)

        const parsed = parseJsonEventStream({
          stream: response.body,
          schema: uiMessageChunkSchema,
        })
        const chunkStream = parsed.pipeThrough(
          new TransformStream<ParsedChunk, UIMessageChunk>({
            transform(chunk, controllerOut) {
              if (chunk.success) controllerOut.enqueue(chunk.value)
              else controllerOut.error(chunk.error)
            },
          }),
        )
        const messageStream = readUIMessageStream<NiniUIMessage>({
          stream: chunkStream,
          terminateOnError: false,
          onError: (streamErrorValue) => {
            streamError = streamErrorValue
          },
        })

        for await (const snapshot of messageStream) {
          if (runRef.current !== run) break
          setReply(snapshot)
        }
        if (runRef.current !== run) return
        // Stop aborts the fetch; the SSE parser can surface that as a stream
        // error, so check the abort signal before treating it as a failure.
        if (controller.signal.aborted) {
          setStatus('stopped')
          return
        }
        if (streamError !== undefined) {
          setError(streamError)
          setStatus('error')
          return
        }
        setStatus('done')
      } catch (caught) {
        if (runRef.current !== run) return
        if (
          controller.signal.aborted ||
          (caught instanceof DOMException && caught.name === 'AbortError')
        ) {
          setStatus('stopped')
          return
        }
        setError(caught)
        setStatus('error')
      } finally {
        if (abortRef.current === controller) abortRef.current = null
      }
    },
    [previewId, previewPersona, question],
  )

  const showResult =
    reply !== null ||
    status === 'streaming' ||
    status === 'stopped' ||
    status === 'error'
  const waitingForFirstContent = streaming && !replyText && !hasReasoning
  const stoppedEmpty =
    status === 'stopped' && replyText.length === 0 && !hasReasoning
  const samplePrompts = copy.characters.preview.samplePrompts

  return (
    <section
      data-slot="character-preview"
      aria-label={copy.characters.preview.title}
      className={cn('flex min-w-0 flex-col gap-3', className)}
    >
      <div className="flex min-w-0 flex-wrap items-end justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="font-hand text-xs font-bold text-muted-foreground">
            {copy.characters.preview.liveTitle}
          </h3>
          <p className="hidden min-w-0 text-[0.68rem] leading-snug text-muted-foreground wrap-break-word sm:block">
            {copy.characters.preview.liveHelper}
          </p>
        </div>
        {onBackToBuild ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 shrink-0 border-2 border-foreground/70 bg-paper px-3"
            onClick={onBackToBuild}
          >
            <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
            {copy.characters.preview.backToBuild}
          </Button>
        ) : null}
      </div>

      <div
        data-slot="character-live-preview"
        className="min-w-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper shadow-ink"
      >
        <div aria-hidden="true" className={cn('h-1.5 w-full', accentBand)} />
        <div
          data-slot="character-preview-chat"
          className="flex min-w-0 flex-col"
        >
          <div className="flex min-w-0 items-start gap-3 p-3">
            <PersonaAvatar
              persona={previewPersona}
              size="lg"
              interactive
              thinking={streaming && !replyText}
              className="size-12 shrink-0"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="min-w-0 font-display text-lg leading-tight text-foreground wrap-break-word">
                  {previewPersona.name}
                </span>
                <Badge variant="hand" className="shrink-0">
                  {copy.characters.customTag}
                </Badge>
              </div>
              {role ? (
                <p
                  data-slot="character-preview-role"
                  className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word"
                >
                  {role}
                </p>
              ) : null}
              <p
                className={cn(
                  'min-w-0 text-sm leading-snug wrap-break-word',
                  tagline
                    ? 'text-muted-foreground'
                    : 'font-hand text-muted-foreground/80',
                )}
              >
                {tagline || copy.characters.noTagline}
              </p>
              <span
                role="img"
                aria-label={copy.composer.persona.roastAria.replace(
                  '{level}',
                  String(previewPersona.sarcasm),
                )}
                className="inline-flex w-fit shrink-0 items-center gap-1"
              >
                {[1, 2, 3, 4, 5].map((step) => (
                  <span
                    key={step}
                    aria-hidden="true"
                    className={cn(
                      'size-1.5 rounded-full',
                      step <= previewPersona.sarcasm ? 'bg-margin' : 'bg-border',
                    )}
                  />
                ))}
              </span>
            </div>
          </div>

          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t-2 border-foreground/80 bg-card/60 px-3 py-2">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="inline-flex min-w-0 items-center gap-1.5 font-hand text-xs font-bold text-muted-foreground">
                <MessageSquareIcon
                  className="size-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span className="min-w-0 wrap-break-word">
                  {copy.characters.preview.chatTitle}
                </span>
              </span>
              <p className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
                {copy.characters.preview.description}
              </p>
            </div>
            {showResult ? (
              <Button
                type="button"
                variant="outline"
                className="min-h-11 shrink-0 border-2 border-foreground/70 bg-paper px-3 text-xs"
                onClick={clear}
              >
                <EraserIcon data-icon="inline-start" aria-hidden="true" />
                {copy.characters.preview.clear}
              </Button>
            ) : null}
          </div>

          <div
            data-slot="character-preview-transcript"
            aria-busy={streaming || undefined}
            className={cn(
              'min-w-0 border-b-2 border-foreground/80 bg-card/20',
              TRANSCRIPT_HEIGHT,
            )}
          >
            {showResult ? (
              <MessageScrollerProvider
                key={runKey}
                autoScroll
                defaultScrollPosition="end"
              >
                <MessageScroller className="size-full">
                  <MessageScrollerViewport
                    aria-label={copy.characters.preview.transcriptAria}
                  >
                    <MessageScrollerContent className="gap-3 px-3 py-3">
                      {lastQuestion ? (
                        <MessageScrollerItem
                          key={`user-${runKey}`}
                          messageId={`${previewId}-user-${runKey}`}
                          className="min-w-0"
                        >
                          <div className="flex min-w-0 flex-col items-end gap-1">
                            <span className="font-hand text-xs leading-none text-muted-foreground">
                              {copy.characters.preview.userLabel}
                            </span>
                            <StickyNote
                              key={runKey}
                              tilt="right"
                              animate
                              accent="tape"
                              className="min-w-0 w-full"
                              contentClassName="min-w-0"
                            >
                              <span className="min-w-0 whitespace-pre-wrap wrap-break-word [overflow-wrap:anywhere]">
                                {lastQuestion}
                              </span>
                            </StickyNote>
                          </div>
                        </MessageScrollerItem>
                      ) : null}

                      {reply !== null || streaming ? (
                        <MessageScrollerItem
                          key={`assistant-${runKey}`}
                          messageId={`${previewId}-assistant-${runKey}`}
                          className="min-w-0"
                        >
                          <motion.div
                            variants={presets.listItem}
                            initial={reduced ? false : 'hidden'}
                            animate="visible"
                            className="min-w-0"
                          >
                            <Message
                              className="min-w-0 max-sm:flex-col"
                              data-role="assistant"
                              role="group"
                              aria-label={copy.characters.preview.replyAria.replace(
                                '{name}',
                                activePersona.name,
                              )}
                            >
                              <MessageAvatar className="mt-4 self-start translate-y-0!">
                                <PersonaAvatar
                                  persona={activePersona}
                                  interactive
                                />
                              </MessageAvatar>
                              <RuledSheet
                                className={cn(
                                  'min-w-0 gap-2',
                                  streaming && 'min-h-20',
                                )}
                              >
                                <MessageHeader className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <span className="min-w-0 font-display text-sm leading-none text-foreground wrap-break-word">
                                    {activePersona.name}
                                  </span>
                                  {activeRole ? (
                                    <span className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                                      {activeRole}
                                    </span>
                                  ) : null}
                                  {status === 'stopped' ? (
                                    <Badge variant="secondary">
                                      {copy.characters.preview.stopped}
                                    </Badge>
                                  ) : null}
                                </MessageHeader>
                                {reply !== null ? (
                                  <WorkTrace
                                    message={reply}
                                    streaming={streaming}
                                    personaId={activePersona.id}
                                  />
                                ) : null}
                                {replyText ? (
                                  <Markdown
                                    text={replyText}
                                    streaming={streaming}
                                    accent={activePersona.accent}
                                  />
                                ) : null}
                                {waitingForFirstContent ? (
                                  <div
                                    data-slot="character-preview-thinking"
                                    className="flex min-w-0 items-center gap-2 font-hand text-base text-muted-foreground"
                                  >
                                    <span
                                      aria-hidden="true"
                                      className={cn(
                                        'inline-flex shrink-0 items-center',
                                        !reduced && 'thinking-scribble',
                                      )}
                                    >
                                      <PencilLineIcon className="size-4" />
                                    </span>
                                    <span
                                      className="min-w-0 flex-1 truncate"
                                      title={thinkingLabel}
                                    >
                                      {thinkingLabel}
                                    </span>
                                  </div>
                                ) : null}
                              </RuledSheet>
                            </Message>
                          </motion.div>
                        </MessageScrollerItem>
                      ) : null}

                      {stoppedEmpty ? (
                        <MessageScrollerItem
                          key={`stopped-${runKey}`}
                          messageId={`${previewId}-stopped-${runKey}`}
                          className="min-w-0"
                        >
                          <p
                            role="status"
                            className="min-w-0 rounded-lg border border-dashed border-border bg-card/40 px-3 py-3 text-sm text-muted-foreground wrap-break-word"
                          >
                            {copy.characters.preview.stopped}
                          </p>
                        </MessageScrollerItem>
                      ) : null}

                      {status === 'error' ? (
                        <MessageScrollerItem
                          key={`error-${runKey}`}
                          messageId={`${previewId}-error-${runKey}`}
                          className="min-w-0"
                        >
                          <ErrorTurn
                            error={error}
                            onRetry={() => void runTest()}
                            persona={activePersona}
                          />
                        </MessageScrollerItem>
                      ) : null}
                    </MessageScrollerContent>
                  </MessageScrollerViewport>
                </MessageScroller>
              </MessageScrollerProvider>
            ) : (
              <div className="flex size-full min-w-0 flex-col items-center justify-center gap-2 px-4 py-4 text-center">
                <span
                  aria-hidden="true"
                  className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-dashed border-foreground/30 bg-card/60 text-muted-foreground"
                >
                  <MessageSquareIcon className="size-5" />
                </span>
                <p className="min-w-0 max-w-xs text-sm leading-relaxed text-muted-foreground wrap-break-word">
                  {copy.characters.preview.empty}
                </p>
              </div>
            )}
          </div>

          <div
            data-slot="character-preview-composer"
            className="flex min-w-0 flex-col gap-3 p-3"
          >
            {hasDraftIssues ? (
              <p
                role="status"
                className="min-w-0 rounded-md border border-border bg-muted/50 px-3 py-2 text-xs leading-snug text-muted-foreground wrap-break-word"
              >
                {copy.characters.preview.draftIssues}
              </p>
            ) : null}
            <Field data-invalid={questionError ? true : undefined}>
              <FieldLabel htmlFor={questionId}>
                {copy.characters.preview.questionLabel}
              </FieldLabel>
              <Textarea
                id={questionId}
                value={question}
                onChange={(event) => {
                  setQuestion(event.target.value)
                  if (questionError) setQuestionError(null)
                }}
                placeholder={copy.characters.preview.questionPlaceholder}
                className="min-h-11 text-base"
                aria-invalid={questionError ? true : undefined}
              />
              {questionError ? <FieldError>{questionError}</FieldError> : null}
            </Field>

            <div
              data-slot="character-preview-samples"
              className="flex min-w-0 flex-col gap-1.5"
            >
              <span className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                {copy.characters.preview.samplesLabel}
              </span>
              <div
                role="group"
                aria-label={copy.characters.preview.samplesLabel}
                className="scroll-fade-x scrollbar-none flex min-w-0 items-center gap-2 overflow-x-auto overscroll-x-contain px-0.5 pt-0.5 pb-2"
              >
                {samplePrompts.map((prompt) => (
                  <Button
                    key={prompt}
                    type="button"
                    variant="tab"
                    size="sm"
                    disabled={streaming}
                    title={prompt}
                    className="h-auto min-h-11 max-w-64 min-w-0 shrink-0 px-3 pt-1.5 pb-2.5 text-left font-hand text-sm leading-snug whitespace-normal"
                    onClick={() => void runTest(prompt)}
                  >
                    <span className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">
                      {prompt}
                    </span>
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {streaming ? (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 px-4"
                  onClick={stop}
                >
                  <SquareIcon data-icon="inline-start" aria-hidden="true" />
                  {copy.characters.preview.stop}
                </Button>
              ) : (
                <Button
                  type="button"
                  className="min-h-11 px-4"
                  onClick={() => void runTest()}
                >
                  <SparklesIcon data-icon="inline-start" aria-hidden="true" />
                  {copy.characters.preview.send}
                </Button>
              )}
              {streaming ? (
                <span
                  role="status"
                  className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"
                >
                  <Spinner
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="shimmer min-w-0 truncate">
                    {copy.characters.preview.sending}
                  </span>
                </span>
              ) : null}
            </div>

            <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
              {copy.characters.preview.notSaved}{' '}
              {copy.characters.preview.guardrail}
            </p>
          </div>
        </div>
      </div>

      <span role="status" aria-live="polite" className="sr-only">
        {status === 'done' ? copy.characters.preview.doneAria : ''}
      </span>
    </section>
  )
}
