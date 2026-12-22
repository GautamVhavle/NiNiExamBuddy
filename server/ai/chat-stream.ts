// server/ai/chat-stream.ts, LangChain chat stream → AI SDK UI message stream + side-call data parts.
import { createUIMessageStream, createUIMessageStreamResponse } from 'ai'
import { streamStripEmDashes } from '../../shared/text.ts'
import type { UIMessageStreamWriter } from 'ai'
import type { AIMessageChunk } from '@langchain/core/messages'
import type {
  ApiErrorCode,
  ChatRequestBody,
  Feedback,
  NiniDataParts,
  NiniMetadata,
  NiniUIMessage,
} from '../../shared/types.ts'
import { messageForCode } from '../http/errors.ts'
import {
  assembleMessages,
  fitToBudget,
  hasImageInLastTwoUserMessages,
  lastUserText,
} from './context.ts'
import { createChatModel, sessionCallOptions } from './model.ts'
import { PROMPT_VERSION } from './prompts/version.ts'
import { runSideCalls } from './side-calls.ts'
import type { SideCallResults } from './side-calls.ts'
import type { DigestHistoryTurn } from './prompts/side-calls.ts'
import type { AuthUser } from '../auth.ts'

const TIER_FALLBACK_NOTICE =
  'Ye level text-only hai, isliye photo wala sawaal Chhota/Medium level pe solve kiya.'
const CONTEXT_TRIMMED_NOTICE =
  'Chat lamba tha, isliye purana context thoda trim kiya, jawab phir bhi aayega.'
// Snippet stored on each source-document part's providerMetadata for the Inline Citation
// hover card (docs/ai-elements.md §4.6: first 160 chars of the chunk) and Sources preview.
const SOURCE_SNIPPET_CHARS = 160

function sourceSnippet(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, SOURCE_SNIPPET_CHARS)
}

/** Earlier text turns before the latest user message, for grounded follow-up suggestions. */
function recentHistory(messages: ChatRequestBody['messages']): DigestHistoryTurn[] {
  const turns: DigestHistoryTurn[] = []
  for (const message of messages) {
    if (message.role !== 'user' && message.role !== 'assistant') continue
    const text = message.parts
      .filter(
        (part): part is Extract<NiniUIMessage['parts'][number], { type: 'text' }> =>
          part.type === 'text' && part.text.trim().length > 0,
      )
      .map((part) => part.text)
      .join('\n')
      .trim()
    if (text.length === 0) continue
    turns.push({ role: message.role, text })
  }
  if (turns.at(-1)?.role === 'user') turns.pop()
  return turns.slice(-6)
}

/** Recent feedback stamps from assistant replies, oldest to newest (last 3). */
function recentFeedback(messages: ChatRequestBody['messages']): Feedback[] {
  const feedback: Feedback[] = []
  for (let index = messages.length - 1; index >= 0 && feedback.length < 3; index -= 1) {
    const message = messages[index]
    if (!message || message.role !== 'assistant') continue
    if (
      message.parts.length > 0 &&
      message.parts.every((part) => part.type === 'data-marker')
    ) {
      continue
    }
    const value = message.metadata?.feedback
    if (value === 'got-it' || value === 'simpler' || value === 'lost') feedback.push(value)
  }
  return feedback.reverse()
}

type CaptureState = {
  usage?: NiniMetadata['usage']
}

function readUsage(chunk: AIMessageChunk): NiniMetadata['usage'] | undefined {
  const usageMetadata = chunk.usage_metadata
  if (
    usageMetadata &&
    typeof usageMetadata.input_tokens === 'number' &&
    typeof usageMetadata.output_tokens === 'number' &&
    (usageMetadata.input_tokens > 0 || usageMetadata.output_tokens > 0)
  ) {
    return {
      inputTokens: usageMetadata.input_tokens,
      outputTokens: usageMetadata.output_tokens,
    }
  }

  const responseUsage = (
    chunk.response_metadata as
      | { usage?: { prompt_tokens?: unknown; completion_tokens?: unknown } }
      | undefined
  )?.usage
  if (
    responseUsage &&
    typeof responseUsage.prompt_tokens === 'number' &&
    typeof responseUsage.completion_tokens === 'number'
  ) {
    return {
      inputTokens: responseUsage.prompt_tokens,
      outputTokens: responseUsage.completion_tokens,
    }
  }

  return undefined
}

/**
 * Maps LangChain `AIMessageChunk`s to AI SDK UI message chunks (reasoning + text).
 *
 * We intentionally do the mapping here instead of importing `toUIMessageStream` from
 * `@ai-sdk/langchain`: that package statically imports the optional peer
 * `@langchain/langgraph/remote`, which is not a dependency of this project, so importing
 * the package crashes the Vercel function at runtime. This mapper also guarantees
 * DeepSeek's `additional_kwargs.reasoning_content` deltas become
 * `reasoning-start/delta/end` chunks (the adapter only reads contentBlocks / OpenAI
 * Responses summaries).
 */
function extractReasoningText(chunk: AIMessageChunk): string {
  const direct = (chunk.additional_kwargs as Record<string, unknown> | undefined)
    ?.reasoning_content
  if (typeof direct === 'string' && direct.length > 0) return direct

  const blocks: unknown = (chunk as { contentBlocks?: unknown }).contentBlocks
  if (!Array.isArray(blocks)) return ''

  const parts: string[] = []
  for (const block of blocks) {
    if (typeof block !== 'object' || block === null) continue
    const record = block as Record<string, unknown>
    if (record.type === 'reasoning' && typeof record.reasoning === 'string') {
      parts.push(record.reasoning)
    } else if (record.type === 'thinking' && typeof record.thinking === 'string') {
      parts.push(record.thinking)
    }
  }
  return parts.join('')
}

function extractTextContent(chunk: AIMessageChunk): string {
  const content = chunk.content
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''

  const parts: string[] = []
  for (const block of content) {
    if (typeof block !== 'object' || block === null) continue
    const record = block as unknown as { type?: unknown; text?: unknown }
    if (record.type === 'text' && typeof record.text === 'string') parts.push(record.text)
  }
  return parts.join('')
}

/**
 * Maps side-call results to AI SDK data parts (PLAN §4.2): `data-suggestions` and
 * `data-concept` are persisted; `data-title`, `data-threadMemory` and `data-memoryOps`
 * are transient. Only parts that have data are written, in this fixed order, before `finish`.
 */
function writeSideCallResults(
  writer: UIMessageStreamWriter<NiniUIMessage>,
  results: SideCallResults,
): void {
  if (results.suggestions && results.suggestions.length > 0) {
    const data: NiniDataParts['suggestions'] = { items: results.suggestions }
    writer.write({ type: 'data-suggestions', data })
  }
  if (results.concept && results.concept.name.length > 0) {
    const data: NiniDataParts['concept'] = results.concept.subject
      ? { name: results.concept.name, subject: results.concept.subject }
      : { name: results.concept.name }
    writer.write({ type: 'data-concept', data })
  }
  if (results.title) {
    const data: NiniDataParts['title'] = { title: results.title }
    writer.write({ type: 'data-title', data, transient: true })
  }
  if (results.threadMemory) {
    writer.write({
      type: 'data-threadMemory',
      data: results.threadMemory,
      transient: true,
    })
  }
  if (results.memoryOps) {
    writer.write({ type: 'data-memoryOps', data: results.memoryOps, transient: true })
  }
  if (results.meme) {
    const data: NiniDataParts['meme'] = results.meme
    writer.write({ type: 'data-meme', data })
  }
  if (results.learnProbe) {
    writer.write({ type: 'data-learnProbe', data: results.learnProbe, transient: true })
  }
}

// ---------------------------------------------------------------------------------------------
// Stream error mapping (Hinglish, never leaks provider text, stacks or secrets)
// ---------------------------------------------------------------------------------------------

type ErrorRecord = Record<string, unknown>

function readStatus(error: unknown, depth = 0): number | undefined {
  if (depth > 4 || typeof error !== 'object' || error === null) return undefined
  const record = error as ErrorRecord
  for (const key of ['status', 'statusCode', 'code']) {
    const value = record[key]
    if (typeof value === 'number' && Number.isFinite(value)) return value
  }
  for (const key of ['response', 'error', 'cause']) {
    const nested = record[key]
    if (typeof nested === 'object' && nested !== null) {
      const status = readStatus(nested, depth + 1)
      if (status !== undefined) return status
    }
  }
  return undefined
}

function errorText(error: unknown): string {
  const parts: string[] = []
  let current: unknown = error
  for (let depth = 0; current != null && depth < 5; depth += 1) {
    if (typeof current === 'string') {
      parts.push(current)
      break
    }
    if (typeof current !== 'object') break
    const record = current as ErrorRecord
    for (const key of ['name', 'code', 'type', 'message', 'error']) {
      const value = record[key]
      if (typeof value === 'string') parts.push(value)
    }
    current = record.cause
  }
  return parts.join(' ').toLowerCase()
}

function classifyError(error: unknown): ApiErrorCode {
  const text = errorText(error)
  const status = readStatus(error)

  const rateLimited =
    status === 429 ||
    /\b429\b/.test(text) ||
    text.includes('rate limit') ||
    text.includes('rate_limit') ||
    text.includes('too many requests')
  if (rateLimited) return 'RATE_LIMITED'

  const timedOut =
    text.includes('timeout') ||
    text.includes('timed out') ||
    text.includes('etimedout') ||
    // The client-abort signal is checked before classification, so a bare AbortError here
    // comes from the provider request timeout configured in server/ai/models.ts.
    text.includes('aborterror') ||
    text.includes('operation was aborted')
  if (timedOut) return 'UPSTREAM_TIMEOUT'

  return 'UPSTREAM_ERROR'
}

function streamErrorText(error: unknown, signal: AbortSignal): string {
  if (signal.aborted) return ''
  const code = classifyError(error)
  console.error(`[chat] ${code}`)
  return messageForCode(code)
}

/**
 * Streams one chat turn as an AI SDK UI message stream (SSE). Logs only error codes 
 * never prompts, messages, attachments, soul, memory or provider secrets.
 */
const CHAT_IDLE_TIMEOUT_MS = 60_000

export function streamChat(input: ChatRequestBody, signal: AbortSignal, user: AuthUser): Response {
  const hasImages = hasImageInLastTwoUserMessages(input.messages)
  const { model, fellBack, teachMode } = createChatModel({
    tier: input.tier,
    purpose: 'chat',
    hasImages,
  })
  const createdAt = Date.now()

  const stream = createUIMessageStream<NiniUIMessage>({
    execute: async ({ writer }) => {
      const assembled = await assembleMessages(input, teachMode)
      const fitted = fitToBudget(assembled, input.tier)

      writer.write({
        type: 'start',
        messageMetadata: {
          createdAt,
          tier: input.tier,
          personaId: input.persona.id,
        },
      })

      if (fellBack) {
        writer.write({
          type: 'data-notice',
          data: { kind: 'tier-fallback', text: TIER_FALLBACK_NOTICE },
        })
      }
      if (fitted.trimmed) {
        writer.write({
          type: 'data-notice',
          data: { kind: 'context-trimmed', text: CONTEXT_TRIMMED_NOTICE },
        })
      }

      // docs/ai-engineering §2: source-document parts for study chunks render Sources immediately.
      const includedRefs = new Set(fitted.includedContextRefs)
      const writtenRefs = new Set<string>()
      for (const chunk of input.context) {
        if (!includedRefs.has(chunk.ref) || writtenRefs.has(chunk.ref)) continue
        writtenRefs.add(chunk.ref)
        writer.write({
          type: 'source-document',
          sourceId: chunk.ref,
          mediaType: 'text/plain',
          title: chunk.locator ? `${chunk.docName} · ${chunk.locator}` : chunk.docName,
          filename: chunk.docName,
          providerMetadata: {
            nini: {
              snippet: sourceSnippet(chunk.text),
              ...(chunk.locator ? { locator: chunk.locator } : {}),
            },
          },
        })
      }

      const capture: CaptureState = {}
      let replyText = ''
      let reasoningStartAt: number | null = null
      let reasoningEndAt: number | null = null
      let sawText = false
      let reasoningOpen = false
      let textOpen = false
      let reasoningId = ''
      let textId = ''
      let reasoningCount = 0
      let textCount = 0

      const closeReasoning = (now: number) => {
        if (!reasoningOpen) return
        writer.write({ type: 'reasoning-end', id: reasoningId })
        reasoningOpen = false
        if (!sawText && reasoningEndAt === null) reasoningEndAt = now
      }

      const closeText = () => {
        if (!textOpen) return
        writer.write({ type: 'text-end', id: textId })
        textOpen = false
      }

      // Idle watchdog: a provider stream that stops sending chunks (reasoning or text) is
      // aborted after CHAT_IDLE_TIMEOUT_MS so the client gets a retryable UPSTREAM_TIMEOUT
      // instead of waiting for the 300 s function limit.
      const idle = new AbortController()
      const onRequestAbort = () => idle.abort()
      if (signal.aborted) idle.abort()
      else signal.addEventListener('abort', onRequestAbort, { once: true })
      let idleTimer: ReturnType<typeof setTimeout> | undefined
      const touchIdle = () => {
        if (idleTimer !== undefined) clearTimeout(idleTimer)
        idleTimer = setTimeout(() => idle.abort(), CHAT_IDLE_TIMEOUT_MS)
      }
      touchIdle()

      try {
        const rawStream = await model.stream(
          fitted.messages,
          sessionCallOptions(input.id, idle.signal, {
            purpose: 'chat',
            tier: input.tier,
            personaId: input.persona.id,
            user,
          }),
        )

        for await (const chunk of rawStream) {
          if (signal.aborted) return
          touchIdle()

          const usage = readUsage(chunk)
          if (usage) capture.usage = usage

          const reasoning = extractReasoningText(chunk)
          if (reasoning.length > 0) {
            const now = Date.now()
            closeText()
            if (!reasoningOpen) {
              reasoningCount += 1
              reasoningId = `reasoning-${reasoningCount}`
              writer.write({ type: 'reasoning-start', id: reasoningId })
              reasoningOpen = true
              if (reasoningStartAt === null) reasoningStartAt = now
            }
            writer.write({
              type: 'reasoning-delta',
              id: reasoningId,
              delta: streamStripEmDashes(reasoning),
            })
          }

          const text = extractTextContent(chunk)
          if (text.length > 0) {
            const now = Date.now()
            closeReasoning(now)
            if (!textOpen) {
              textCount += 1
              textId = `text-${textCount}`
              writer.write({ type: 'text-start', id: textId })
              textOpen = true
            }
            if (!sawText) {
              sawText = true
              if (reasoningStartAt !== null && reasoningEndAt === null) reasoningEndAt = now
            }
            const cleanText = streamStripEmDashes(text)
            replyText += cleanText
            writer.write({ type: 'text-delta', id: textId, delta: cleanText })
          }
        }

        closeReasoning(Date.now())
        closeText()
      } catch (error) {
        if (signal.aborted) return
        throw error
      } finally {
        if (idleTimer !== undefined) clearTimeout(idleTimer)
        signal.removeEventListener('abort', onRequestAbort)
      }

      if (signal.aborted) return

      const reasoningMs =
        reasoningStartAt === null
          ? 0
          : Math.max(0, Math.round((reasoningEndAt ?? Date.now()) - reasoningStartAt))

      let sideResults: SideCallResults = {}
      try {
        sideResults = await runSideCalls({
          threadId: input.id,
          learnerText: lastUserText(input.messages),
          replyText,
          persona: input.persona,
          wantTitle: input.wantTitle,
          wantMemoryOps: input.wantMemoryOps,
          wantMeme: input.wantMeme === true,
          soulProfile: input.soul.profile,
          learnNotes: input.selfLearn?.notes,
          learnFolderName: input.learnFolderName,
          wantLearnProbe: input.wantLearnProbe === true,
          recentFeedback: recentFeedback(input.messages),
          compact: input.compact,
          threadMemory: input.threadMemory,
          history: recentHistory(input.messages),
          memories: input.memoryIndex ?? input.soul.memories,
          signal,
          user,
        })
      } catch {
        // Side-calls are best-effort and must never fail the main reply (docs/ai-engineering §1).
        sideResults = {}
      }

      if (signal.aborted) return
      writeSideCallResults(writer, sideResults)

      const finishMetadata: NiniMetadata = {
        createdAt,
        tier: input.tier,
        personaId: input.persona.id,
        reasoningMs,
        promptVersion: PROMPT_VERSION,
        ...(capture.usage ? { usage: capture.usage } : {}),
      }
      writer.write({ type: 'finish', finishReason: 'stop', messageMetadata: finishMetadata })
    },
    onError: (error) => streamErrorText(error, signal),
  })

  return createUIMessageStreamResponse({ stream })
}
