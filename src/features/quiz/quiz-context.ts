// src/features/quiz/quiz-context.ts, shared context builders for quiz drafts.
// Everything here runs in the browser: chat transcripts come from IndexedDB,
// uploaded files are extracted locally and only their capped context chunks are
// put in the local draft. No file or extracted text is ever uploaded to Vercel.
import { CONTEXT_MAX_CHUNKS, LIMITS } from '@shared/limits'
import type { ContextChunk, NiniUIMessage } from '@shared/types'
import { estimateTokens } from '@shared/tokens'
import { collectThreadConceptNames } from '@/lib/thread-context'
import { getDocChunks } from '@/lib/repos/docs'
import type { DocChunk, StudyDoc } from '@/lib/repos/docs'
import { listConcepts, normalizeConceptName } from '@/lib/repos/concepts'
import { loadMessages } from '@/lib/repos/messages'
import type { Thread } from '@/lib/repos/threads'

export const QUIZ_CONTEXT_TOKEN_CAP = 12_000

export function clampQuizCount(value: number): number {
  const rounded = Number.isFinite(value) ? Math.round(value) : LIMITS.quizCount.default
  return Math.min(LIMITS.quizCount.max, Math.max(LIMITS.quizCount.min, rounded))
}

export function lastUserText(messages: readonly NiniUIMessage[]): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (!message || message.role !== 'user') continue
    const texts: string[] = []
    for (const part of message.parts) {
      if (part.type === 'text' && part.text.trim().length > 0) texts.push(part.text.trim())
    }
    if (texts.length > 0) return texts.join(' ').trim()
  }
  return ''
}

export function buildTranscript(messages: readonly NiniUIMessage[]): string {
  const lines: string[] = []
  for (const message of messages) {
    if (message.role !== 'user' && message.role !== 'assistant') continue
    const texts: string[] = []
    for (const part of message.parts) {
      if (part.type === 'text' && part.text.trim().length > 0) texts.push(part.text.trim())
    }
    if (texts.length === 0) continue
    lines.push(`${message.role === 'user' ? 'User' : 'Assistant'}: ${texts.join(' ')}`)
  }
  const cleaned = lines.join('\n').replace(/[<>]/g, '').replace(/[ \t]+/g, ' ').trim()
  return cleaned.length > LIMITS.transcriptChars
    ? cleaned.slice(-LIMITS.transcriptChars)
    : cleaned
}

export async function loadThreadMessages(
  threadId: string,
  live?: readonly NiniUIMessage[],
): Promise<NiniUIMessage[]> {
  if (live !== undefined) return [...live]
  const stored = await loadMessages(threadId)
  return stored.map((row) => {
    const clean: NiniUIMessage = { id: row.id, role: row.role, parts: row.parts }
    if (row.metadata !== undefined) clean.metadata = row.metadata
    return clean
  })
}

/**
 * Focus concepts for a quiz scoped to ONE chat thread: this thread's shaky
 * concepts first, then its rolling-memory concepts and struggles, then the
 * concepts tagged on this thread's replies. Concepts from other chats never
 * enter this list.
 */
export async function collectFocusConcepts(
  threadId: string,
  thread: Thread | null,
  messages: readonly NiniUIMessage[],
): Promise<string[]> {
  const out: string[] = []
  const seen = new Set<string>()
  const push = (raw: unknown): void => {
    if (typeof raw !== 'string') return
    const value = raw.trim().replace(/\s+/g, ' ').slice(0, LIMITS.soul.examGoal)
    const key = value.toLowerCase()
    if (!value || seen.has(key) || out.length >= LIMITS.soul.listItems) return
    seen.add(key)
    out.push(value)
  }

  const concepts = await listConcepts()
  const localKeys = new Set(
    collectThreadConceptNames(messages, thread?.memory).map(normalizeConceptName),
  )
  for (const concept of concepts) {
    if (concept.status !== 'shaky') continue
    const key = normalizeConceptName(concept.name)
    if (concept.lastThreadId !== threadId && !localKeys.has(key)) continue
    push(concept.name)
  }
  for (const name of thread?.memory?.concepts ?? []) push(name)
  for (const name of thread?.memory?.struggles ?? []) push(name)
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (!message || message.role !== 'assistant') continue
    for (const part of message.parts) {
      if (part.type !== 'data-concept') continue
      push((part as { data?: { name?: unknown } }).data?.name)
    }
  }
  return out
}

export type ChunkLike = Pick<DocChunk, 'ref' | 'text' | 'locator'>
export type QuizContextSource = { name: string; chunks: readonly ChunkLike[] }

export function chunksToContextChunks(
  docName: string,
  chunks: readonly ChunkLike[],
  tokenBudget: number,
): ContextChunk[] {
  const safeName = docName.slice(0, 255)
  const out: ContextChunk[] = []
  let used = 0
  for (const chunk of chunks) {
    if (out.length >= CONTEXT_MAX_CHUNKS) break
    const text = chunk.text.trim().slice(0, LIMITS.chunkChars * 4)
    if (text.length === 0) continue
    const ref = `S${out.length + 1}`
    const header = chunk.locator ? `[${ref}] ${safeName} ${chunk.locator}` : `[${ref}] ${safeName}`
    const cost = estimateTokens(`${header}\n${text}`)
    if (out.length > 0 && used + cost > tokenBudget) break
    const contextChunk: ContextChunk = { ref, docName: safeName, text }
    if (chunk.locator) contextChunk.locator = chunk.locator
    out.push(contextChunk)
    used += cost
  }
  return out
}


/**
 * Merges context chunks from several files (uploads and/or Stash docs) with a
 * fair round-robin so one huge file cannot starve the rest. Refs are assigned
 * sequentially `S1…S<n>` and the total stays inside `tokenBudget` and
 * `CONTEXT_MAX_CHUNKS`.
 */
export function mergeDocContexts(
  sources: readonly QuizContextSource[],
  tokenBudget: number,
): ContextChunk[] {
  const queues = sources
    .map((source) => ({
      name: source.name.slice(0, 255),
      chunks: [...source.chunks],
    }))
    .filter((source) => source.chunks.length > 0)
  if (queues.length === 0) return []

  const out: ContextChunk[] = []
  let used = 0
  let cursor = 0
  let guard = 0
  while (out.length < CONTEXT_MAX_CHUNKS && guard < 20_000) {
    guard += 1
    const source = queues[cursor % queues.length]
    cursor += 1
    if (!source || source.chunks.length === 0) {
      if (queues.every((queue) => queue.chunks.length === 0)) break
      continue
    }

    let chunk = source.chunks.shift()
    let text = ''
    while (chunk) {
      text = chunk.text.trim().slice(0, LIMITS.chunkChars * 4)
      if (text.length > 0) break
      chunk = source.chunks.shift()
    }
    if (!chunk || text.length === 0) continue

    const ref = `S${out.length + 1}`
    const header = chunk.locator ? `[${ref}] ${source.name} ${chunk.locator}` : `[${ref}] ${source.name}`
    const cost = estimateTokens(`${header}\n${text}`)
    if (out.length > 0 && used + cost > tokenBudget) continue
    const contextChunk: ContextChunk = { ref, docName: source.name, text }
    if (chunk.locator) contextChunk.locator = chunk.locator
    out.push(contextChunk)
    used += cost
  }
  return out
}

export async function loadDocContext(doc: StudyDoc, tokenBudget: number): Promise<ContextChunk[]> {
  const chunks = await getDocChunks(doc.id)
  return chunksToContextChunks(doc.name, chunks, tokenBudget)
}
