// src/lib/thread-context.ts, pure helpers that keep chat context thread-scoped:
// concept names seen in one thread and the compact text used to match
// topic-specific long-term memories against that thread.
import type { NiniUIMessage, ThreadMemory } from '@shared/types'

const RECENT_USER_TEXTS = 6
const MESSAGE_TEXT_CHARS = 400
const SCOPE_CONTEXT_MAX_CHARS = 4_000

export type ThreadScope = {
  threadId?: string
  concepts: string[]
  contextText: string
}

function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase()
}

function userText(message: NiniUIMessage): string {
  const texts: string[] = []
  for (const part of message.parts) {
    if (part.type !== 'text') continue
    const text = (part as { text?: unknown }).text
    if (typeof text === 'string' && text.trim().length > 0) texts.push(text.trim())
  }
  return texts.join(' ')
}

/** Unique concept names seen in this thread: thread memory first, then newest digests. */
export function collectThreadConceptNames(
  messages: readonly NiniUIMessage[],
  memory?: ThreadMemory,
): string[] {
  const names: string[] = []
  const seen = new Set<string>()
  const push = (raw: unknown): void => {
    if (typeof raw !== 'string') return
    const value = raw.trim().replace(/\s+/g, ' ')
    const key = normalizeName(value)
    if (key.length === 0 || seen.has(key)) return
    seen.add(key)
    names.push(value)
  }

  for (const name of memory?.concepts ?? []) push(name)
  for (const name of memory?.struggles ?? []) push(name)
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (!message || message.role !== 'assistant') continue
    for (const part of message.parts) {
      if (part.type !== 'data-concept') continue
      const name = (part as { data?: { name?: unknown } }).data?.name
      push(name)
    }
  }
  return names
}

/** Compact text describing this thread: rolling memory + latest user asks. */
export function buildThreadContextText(
  messages: readonly NiniUIMessage[],
  memory?: ThreadMemory,
  extraText?: string,
): string {
  const chunks: string[] = []
  if (memory) {
    if (memory.summary.trim().length > 0) chunks.push(memory.summary.trim())
    if (memory.concepts.length > 0) chunks.push(memory.concepts.join(' '))
    if (memory.struggles.length > 0) chunks.push(memory.struggles.join(' '))
    if (memory.openLoops.length > 0) chunks.push(memory.openLoops.join(' '))
  }
  if (extraText && extraText.trim().length > 0) chunks.push(extraText.trim())

  const userTexts: string[] = []
  for (
    let index = messages.length - 1;
    index >= 0 && userTexts.length < RECENT_USER_TEXTS;
    index -= 1
  ) {
    const message = messages[index]
    if (!message || message.role !== 'user') continue
    const text = userText(message).slice(0, MESSAGE_TEXT_CHARS)
    if (text.length > 0) userTexts.push(text)
  }
  if (userTexts.length > 0) chunks.push(userTexts.join('\n'))
  return chunks.join('\n').slice(0, SCOPE_CONTEXT_MAX_CHARS)
}

/**
 * Thread scope for `selectSoulPayload` and quiz focus: thread id plus the
 * concepts and text that belong to this chat (never other chats).
 */
export function buildThreadScope(input: {
  threadId?: string | null
  messages: readonly NiniUIMessage[]
  memory?: ThreadMemory
  /** Extra local concepts (e.g. explicit quiz focus) to allow alongside the thread's own. */
  concepts?: readonly string[]
  /** Extra local text (e.g. quiz topic/prompt) for memory relevance. */
  extraText?: string
}): ThreadScope {
  const concepts: string[] = []
  const seen = new Set<string>()
  const push = (raw: unknown): void => {
    if (typeof raw !== 'string') return
    const value = raw.trim().replace(/\s+/g, ' ')
    const key = normalizeName(value)
    if (key.length === 0 || seen.has(key)) return
    seen.add(key)
    concepts.push(value)
  }

  for (const name of collectThreadConceptNames(input.messages, input.memory)) push(name)
  for (const name of input.concepts ?? []) push(name)

  const scope: ThreadScope = {
    concepts,
    contextText: buildThreadContextText(input.messages, input.memory, input.extraText),
  }
  if (input.threadId) scope.threadId = input.threadId
  return scope
}
