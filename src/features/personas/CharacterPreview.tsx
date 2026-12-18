// src/features/personas/CharacterPreview.tsx, "Test kar" preview panel
// (docs/design-system.md §7 Characters studio).
//
// Sends one editable question (default "Gravity kya hai?") to POST /api/chat
// with a manually built ChatRequestBody that carries the *draft* persona and the
// learner's current soul. Nothing is persisted: no thread, no message, no title
// and no memory ops are written client-side (`wantTitle` / `wantMemoryOps` are
// false, data parts are ignored). The AI SDK UI message stream is parsed with
// `parseJsonEventStream` + `readUIMessageStream` and rendered with the same
// AI Elements (WorkTrace, Markdown, RuledSheet, StickyNote) as a real turn.
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { parseJsonEventStream, readUIMessageStream, uiMessageChunkSchema } from 'ai'
import type { UIMessageChunk } from 'ai'
import { nanoid } from 'nanoid'
import { SparklesIcon, SquareIcon } from 'lucide-react'
import { cn } from 'cn'
import { authFetch } from '@/features/auth/token'
import { apiUrl } from '@/lib/api-base'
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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Field,
  FieldError,
  FieldLabel,
} from '@/components/ui/field'
import { Message, MessageAvatar, MessageHeader } from '@/components/ui/message'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { copy } from '@/copy'
import { ErrorTurn } from '@/features/chat/ErrorTurn'
import { Markdown } from '@/features/chat/Markdown'
import { WorkTrace } from '@/features/chat/WorkTrace'
import { selectSoulPayload } from '@/features/memory/select'
import { previewPersonaFromDraft, validatePersonaDraft } from './character-card'
import type { PersonaDraft } from './character-card'
import { PersonaAvatar } from './PersonaAvatar'

export type CharacterPreviewProps = {
  draft: PersonaDraft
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

export function CharacterPreview({ draft, className }: CharacterPreviewProps) {
  const questionId = useId()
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

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const stop = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  const runTest = useCallback(async () => {
    const trimmed = question.trim()
    if (trimmed.length === 0) {
      setQuestionError(copy.characters.preview.questionRequired)
      return
    }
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
        const raw = await response.text().catch(() => '')
        throw new PreviewHttpError(response.status, raw)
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
  }, [previewId, previewPersona, question])

  const showResult =
    reply !== null || status === 'streaming' || status === 'stopped' || status === 'error'

  const accentBand =
    previewPersona.accent === 1
      ? 'bg-hl-2'
      : previewPersona.accent === 2
        ? 'bg-hl-3'
        : 'bg-hl-1'

  return (
    <section
      data-slot="character-preview"
      aria-label={copy.characters.preview.title}
      className={cn('flex min-w-0 flex-col gap-3', className)}
    >
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 items-baseline justify-between gap-2">
          <h3 className="font-hand text-xs font-bold text-muted-foreground">
            {copy.characters.preview.liveTitle}
          </h3>
          <span className="hidden min-w-0 truncate text-[0.68rem] text-muted-foreground sm:inline">
            {copy.characters.preview.liveHelper}
          </span>
        </div>
        <div
          data-slot="character-live-preview"
          className="min-w-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper shadow-ink"
        >
          <div aria-hidden="true" className={cn('h-1.5 w-full', accentBand)} />
          <div className="flex min-w-0 items-start gap-3 p-3">
            <PersonaAvatar
              persona={previewPersona}
              size="lg"
              interactive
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
              <p
                className={cn(
                  'min-h-5 min-w-0 text-sm leading-snug wrap-break-word',
                  previewPersona.tagline.length > 0
                    ? 'text-muted-foreground'
                    : 'font-hand text-muted-foreground/80',
                )}
              >
                {previewPersona.tagline || copy.characters.editor.taglinePlaceholder}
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
        </div>
      </div>

      <Card className="min-w-0">
        <CardHeader className="min-w-0">
          <CardTitle className="font-display text-lg leading-tight">
            {copy.characters.preview.title}
          </CardTitle>
          <CardDescription className="min-w-0 wrap-break-word">
            {copy.characters.preview.description}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex min-w-0 flex-col gap-3">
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
                <Spinner className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="shimmer min-w-0 truncate">
                  {copy.characters.preview.sending}
                </span>
              </span>
            ) : null}
          </div>
          <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
            {copy.characters.preview.notSaved} {copy.characters.preview.guardrail}
          </p>
        </CardContent>
      </Card>

      <span role="status" aria-live="polite" className="sr-only">
        {status === 'done' ? copy.characters.preview.doneAria : ''}
      </span>

      {showResult ? (
        <div className="flex min-w-0 flex-col gap-4">
          {lastQuestion ? (
            <StickyNote key={runKey} tilt="right" animate className="min-w-0">
              <span className="sr-only">{copy.characters.preview.userLabel}: </span>
              <span className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">
                {lastQuestion}
              </span>
            </StickyNote>
          ) : null}

          {reply !== null || streaming ? (
            <Message className="min-w-0 max-sm:flex-col" data-role="assistant">
              <MessageAvatar className="mt-4 self-start translate-y-0!">
                <PersonaAvatar persona={activePersona} interactive />
              </MessageAvatar>
              <RuledSheet className="min-w-0 gap-2">
                <MessageHeader className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-display text-sm leading-none text-foreground">
                    {activePersona.name}
                  </span>
                  {status === 'stopped' ? (
                    <Badge variant="secondary">{copy.characters.preview.stopped}</Badge>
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
                {streaming && !replyText && !hasReasoning ? (
                  <p className="shimmer min-w-0 text-sm text-muted-foreground">
                    {copy.chat.thinking}
                  </p>
                ) : null}
              </RuledSheet>
            </Message>
          ) : null}

          {status === 'stopped' && replyText.length === 0 && !hasReasoning ? (
            <p
              role="status"
              className="min-w-0 rounded-lg border border-dashed border-border bg-card/40 px-3 py-3 text-sm text-muted-foreground wrap-break-word"
            >
              {copy.characters.preview.stopped}
            </p>
          ) : null}

          {status === 'error' ? (
            <ErrorTurn
              error={error}
              onRetry={() => void runTest()}
              persona={activePersona}
            />
          ) : null}
        </div>
      ) : (
        <p className="min-w-0 rounded-lg border border-dashed border-border bg-card/40 px-3 py-4 text-sm text-muted-foreground wrap-break-word">
          {copy.characters.preview.empty}
        </p>
      )}
    </section>
  )
}
