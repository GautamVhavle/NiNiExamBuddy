// src/features/chat/build-request.ts, client-side request assembly for POST /api/chat.
// Implements docs/ai-engineering §4 steps 1–9: window + compaction, soul
// selection (features/memory/select.ts, §6.4) and the §6.3 memory-ops cadence.
import { ASSISTANT_TEXT_MAX, LIMITS } from '@shared/limits'
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '@shared/personas'
import { TIERS } from '@shared/tiers'
import { estimateTokens } from '@shared/tokens'
import type {
  ChatIntent,
  ChatRequestBody,
  NiniUIMessage,
  PersonaConfig,
  TierId,
} from '@shared/types'
import { copy } from '@/copy'
import { selectSoulPayload } from '@/features/memory/select'
import { selectSelfLearnPayload } from '@/features/learnings/select'
import { shouldWantLearnProbe } from '@/features/learnings/trigger'
import { getPersona } from '@/lib/repos/personas'
import { getThread } from '@/lib/repos/threads'
import { getNotebook } from '@/lib/repos/notebooks'
import type { Thread } from '@/lib/repos/threads'
import { useSettings } from '@/stores/settings'

const TRUNCATION_MARKER = '\n…[beech ka hissa kaat diya]…\n'
const IMAGE_TOKENS = 1_000
const CHARS_PER_TOKEN = 3.5
const LONG_MESSAGE_SHARE = 0.25
const HEAD_SHARE = 0.6
const TAIL_SHARE = 0.2
const DROPPED_IMAGE_TEXT = '[Photo budget ke liye hata di]'
// docs/ai-engineering §4 step 5: compaction thresholds and caps.
const COMPACT_MIN_TOKENS = 1_500
const COMPACT_OVERFLOW_SHARE = 0.15
const COMPACT_OVERFLOW_COUNT = 12
const COMPACT_TOKEN_SHARE = 0.5

type MessagePart = NiniUIMessage['parts'][number]

export type BuildChatRequestInput = {
  threadId: string
  messages: NiniUIMessage[]
  thread?: Thread
  intent: ChatIntent
}

/** Thrown when even after dropping images the JSON body exceeds `LIMITS.requestMaxBytes`. */
export class ChatPayloadTooLargeError extends Error {
  readonly code = 'PAYLOAD_TOO_LARGE' as const

  constructor() {
    super(copy.errors.requestTooLarge)
    this.name = 'ChatPayloadTooLargeError'
  }
}

function isImageMediaType(mediaType: string): boolean {
  const normalized = mediaType.trim().toLowerCase()
  return normalized.startsWith('image/') || normalized === 'image'
}

/** First 60% + marker + last 20% (docs/ai-engineering §4.3), capped at `maxChars`. */
export function middleTruncate(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text
  const room = maxChars - TRUNCATION_MARKER.length
  if (room <= 0) return text.slice(0, maxChars)
  const headChars = Math.floor(room * HEAD_SHARE)
  const tailChars = Math.floor(room * TAIL_SHARE)
  if (headChars <= 0 || tailChars <= 0) return text.slice(0, maxChars)
  return `${text.slice(0, headChars)}${TRUNCATION_MARKER}${text.slice(text.length - tailChars)}`
}

/** Step 1: keep text + file parts only, drop empty parts and messages left with no parts. */
function cleanMessages(messages: NiniUIMessage[]): NiniUIMessage[] {
  const cleaned: NiniUIMessage[] = []
  for (const message of messages) {
    const parts: MessagePart[] = []
    for (const part of message.parts) {
      if (part.type === 'text') {
        if (part.text.trim().length === 0) continue
        parts.push({ type: 'text', text: part.text })
      } else if (part.type === 'file') {
        if (part.url.length === 0) continue
        parts.push(part)
      }
    }
    if (parts.length === 0) continue
    const next: NiniUIMessage = { id: message.id, role: message.role, parts }
    if (message.metadata !== undefined) next.metadata = message.metadata
    cleaned.push(next)
  }
  return cleaned
}

function lastUserIndices(messages: NiniUIMessage[], count: number): Set<number> {
  const indices = new Set<number>()
  for (let index = messages.length - 1; index >= 0 && indices.size < count; index -= 1) {
    if (messages[index].role === 'user') indices.add(index)
  }
  return indices
}

/** Step 2: image file parts survive only in the last 2 user messages. */
function stripOlderImages(messages: NiniUIMessage[]): NiniUIMessage[] {
  const keepImages = lastUserIndices(messages, 2)
  return messages.map((message, index) => {
    if (message.role !== 'user' || keepImages.has(index)) return message
    let changed = false
    const parts: MessagePart[] = []
    for (const part of message.parts) {
      if (part.type === 'file' && isImageMediaType(part.mediaType)) {
        changed = true
        const filename = part.filename?.trim()
        parts.push({
          type: 'text',
          text: filename ? `[Photo pehle bheji thi: ${filename}]` : '[Photo pehle bheji thi]',
        })
        continue
      }
      parts.push(part)
    }
    return changed ? { ...message, parts } : message
  })
}

function textLength(message: NiniUIMessage): number {
  let total = 0
  for (const part of message.parts) {
    if (part.type === 'text') total += part.text.length
  }
  return total
}

function truncateMessage(message: NiniUIMessage, maxChars: number): NiniUIMessage {
  if (textLength(message) <= maxChars) return message
  const texts: string[] = []
  const files: MessagePart[] = []
  for (const part of message.parts) {
    if (part.type === 'text') texts.push(part.text)
    else if (part.type === 'file') files.push(part)
  }
  if (texts.length === 0) return message
  const truncated: MessagePart = {
    type: 'text',
    text: middleTruncate(texts.join('\n'), maxChars),
  }
  return { ...message, parts: [truncated, ...files] }
}

/**
 * Step 3: non-latest messages over 25% of the history budget are middle-truncated.
 * User messages are additionally capped at `LIMITS.userTextChars`; assistant
 * messages are always clamped to `ASSISTANT_TEXT_MAX` (even the latest) so the
 * client can never send a message the server schema rejects.
 */
function capLongMessages(messages: NiniUIMessage[], tier: TierId): NiniUIMessage[] {
  const historyBudget = TIERS[tier].budgets.historyTokens
  const thresholdChars = Math.floor(historyBudget * LONG_MESSAGE_SHARE * CHARS_PER_TOKEN)
  const assistantMax = Math.max(
    TRUNCATION_MARKER.length + 2,
    Math.min(ASSISTANT_TEXT_MAX, thresholdChars),
  )
  const userMax = Math.max(TRUNCATION_MARKER.length + 2, Math.min(LIMITS.userTextChars, thresholdChars))
  return messages.map((message, index) => {
    const isAssistant = message.role === 'assistant'
    const max = isAssistant ? assistantMax : userMax
    if (index === messages.length - 1 && !isAssistant) return message
    return truncateMessage(message, max)
  })
}

function messageTokens(message: NiniUIMessage): number {
  let tokens = 0
  for (const part of message.parts) {
    if (part.type === 'text') tokens += estimateTokens(part.text)
    else if (part.type === 'file' && isImageMediaType(part.mediaType)) tokens += IMAGE_TOKENS
  }
  return tokens
}

/**
 * Step 4: walk backwards until the history budget or `windowMaxMessages`;
 * the newest message, the newest user message and the assistant turn right
 * before it always make the cut.
 */
function selectWindow(messages: NiniUIMessage[], tier: TierId): NiniUIMessage[] {
  if (messages.length === 0) return []
  const historyBudget = TIERS[tier].budgets.historyTokens
  const lastIndex = messages.length - 1
  let newestUserIndex = -1
  for (let index = lastIndex; index >= 0; index -= 1) {
    if (messages[index].role === 'user') {
      newestUserIndex = index
      break
    }
  }

  const forced = new Set<number>([lastIndex])
  if (newestUserIndex >= 0) {
    forced.add(newestUserIndex)
    const before = newestUserIndex - 1
    if (before >= 0 && messages[before].role === 'assistant') forced.add(before)
  }

  const picked: NiniUIMessage[] = []
  let usedTokens = 0
  for (let index = lastIndex; index >= 0; index -= 1) {
    const message = messages[index]
    const tokens = messageTokens(message)
    if (!forced.has(index)) {
      if (picked.length >= LIMITS.windowMaxMessages) break
      if (usedTokens + tokens > historyBudget) break
    }
    picked.push(message)
    usedTokens += tokens
  }
  return picked.reverse()
}

/**
 * Step 5: incremental, anchored compaction set. `overflow` is every cleaned
 * message after `threadMemory.upToMessageId` (or from the start when there is
 * no memory yet) that fell outside the history window. Once the overflow is
 * big enough, send its oldest-first prefix capped at `compactMaxMessages` and
 * half the history budget; the server anchors the merged memory to the last
 * compacted message so the next turn only offers what is still uncovered.
 */
function selectCompactionMessages(
  all: NiniUIMessage[],
  windowMessages: NiniUIMessage[],
  threadMemory: Thread['memory'],
  tier: TierId,
): NiniUIMessage[] {
  if (all.length === 0 || windowMessages.length === 0) return []
  const windowFirst = windowMessages[0]
  if (!windowFirst) return []
  const windowStart = all.findIndex((message) => message.id === windowFirst.id)
  if (windowStart <= 0) return []

  let firstUncovered = 0
  if (threadMemory !== undefined) {
    const anchor = all.findIndex((message) => message.id === threadMemory.upToMessageId)
    firstUncovered = anchor >= 0 ? anchor + 1 : 0
  }
  if (firstUncovered >= windowStart) return []
  const overflow = all.slice(firstUncovered, windowStart)

  const historyBudget = TIERS[tier].budgets.historyTokens
  const overflowTokens = overflow.reduce((sum, message) => sum + messageTokens(message), 0)
  const threshold = Math.max(COMPACT_MIN_TOKENS, COMPACT_OVERFLOW_SHARE * historyBudget)
  if (overflowTokens <= threshold && overflow.length < COMPACT_OVERFLOW_COUNT) return []

  const tokenCap = COMPACT_TOKEN_SHARE * historyBudget
  const compact: NiniUIMessage[] = []
  let usedTokens = 0
  for (const message of overflow) {
    if (compact.length >= LIMITS.compactMaxMessages) break
    const tokens = messageTokens(message)
    if (compact.length > 0 && usedTokens + tokens > tokenCap) break
    compact.push(message)
    usedTokens += tokens
  }
  return compact
}

function isMarkerOnlyMessage(message: NiniUIMessage): boolean {
  return (
    message.parts.length > 0 &&
    message.parts.every((part) => part.type === 'data-marker')
  )
}

function countUserMessages(messages: readonly NiniUIMessage[]): number {
  let count = 0
  for (const message of messages) {
    if (message.role === 'user') count += 1
  }
  return count
}

/** True when the assistant reply just before the newest user message has a feedback stamp. */
function previousReplyHasFeedback(messages: readonly NiniUIMessage[]): boolean {
  let lastUserIndex = -1
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index]?.role === 'user') {
      lastUserIndex = index
      break
    }
  }
  for (let index = lastUserIndex - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (!message || message.role !== 'assistant' || isMarkerOnlyMessage(message)) continue
    return message.metadata?.feedback !== undefined
  }
  return false
}

/**
 * docs/ai-engineering §6.3 cadence: the first turn of a new thread, every 4th
 * user turn, and the turn right after any feedback stamp. Never when memory is
 * disabled. `thread.userTurns` may or may not already include the turn being
 * built (`persistTurnStart` races the request), so the turn number is
 * `max(thread.userTurns, user messages in this request)`.
 */
export function shouldWantMemoryOps(input: {
  memoryEnabled: boolean
  userTurns: number
  messages: readonly NiniUIMessage[]
}): boolean {
  if (!input.memoryEnabled) return false
  const upcomingTurn = Math.max(input.userTurns, countUserMessages(input.messages))
  if (upcomingTurn <= 0) return false
  if (upcomingTurn === 1) return true
  if (upcomingTurn % 4 === 0) return true
  return previousReplyHasFeedback(input.messages)
}

const MEME_LOOKBACK_TURNS = 2

/** True when one of the last `lookback` assistant replies already carries a meme. */
function recentReplyHasMeme(messages: readonly NiniUIMessage[], lookback: number): boolean {
  let seen = 0
  for (let index = messages.length - 1; index >= 0 && seen < lookback; index -= 1) {
    const message = messages[index]
    if (!message || message.role !== 'assistant' || isMarkerOnlyMessage(message)) continue
    seen += 1
    if (message.parts.some((part) => part.type === 'data-meme')) return true
  }
  return false
}

/**
 * Memes are occasional: only in Masti tone, with the setting on, never on the
 * automatic welcome turn, and only after two meme-free assistant replies.
 */
export function shouldWantMeme(input: {
  memes: boolean
  copyTone: string
  intent: ChatIntent
  messages: readonly NiniUIMessage[]
}): boolean {
  return (
    input.memes &&
    input.copyTone !== 'seedha' &&
    input.intent !== 'welcome' &&
    !recentReplyHasMeme(input.messages, MEME_LOOKBACK_TURNS)
  )
}

function latestUserText(messages: NiniUIMessage[]): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (message.role !== 'user') continue
    const texts: string[] = []
    for (const part of message.parts) {
      if (part.type === 'text') texts.push(part.text)
    }
    return texts.join('\n')
  }
  return ''
}

function latestUserMessage(messages: NiniUIMessage[]): NiniUIMessage | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === 'user') return messages[index]
  }
  return null
}

function userMessageText(message: NiniUIMessage): string {
  const texts: string[] = []
  for (const part of message.parts) {
    if (part.type === 'text') texts.push(part.text)
  }
  return texts.join('\n').trim()
}

function attachmentDocIds(message: NiniUIMessage): string[] {
  const ids: string[] = []
  const seen = new Set<string>()
  for (const attachment of message.metadata?.attachments ?? []) {
    if (seen.has(attachment.docId)) continue
    seen.add(attachment.docId)
    ids.push(attachment.docId)
  }
  return ids
}

/** Last `concept` name emitted by the digest side-call (`data-concept` part), if any. */
function lastAssistantConcept(messages: NiniUIMessage[]): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (message.role !== 'assistant') continue
    for (const part of message.parts) {
      if (part.type !== 'data-concept') continue
      const name = part.data?.name
      if (typeof name === 'string' && name.trim().length > 0) return name.trim()
    }
  }
  return ''
}

/** docs/ai-engineering §7 query: newest user text + previous user text + last concept. */
function buildStudyQuery(messages: NiniUIMessage[]): string {
  const parts: string[] = []
  let usersSeen = 0
  for (let index = messages.length - 1; index >= 0 && usersSeen < 2; index -= 1) {
    const message = messages[index]
    if (message.role !== 'user') continue
    const text = userMessageText(message)
    if (text.length > 0) parts.push(text)
    usersSeen += 1
  }
  const concept = lastAssistantConcept(messages)
  if (concept) parts.push(concept)
  return parts.join(' ').trim()
}

/** Docs attached in the last 3 user turns → ×2 boost (docs/ai-engineering §7). */
function collectPinnedDocIds(messages: NiniUIMessage[]): string[] {
  const ids: string[] = []
  const seen = new Set<string>()
  let usersSeen = 0
  for (let index = messages.length - 1; index >= 0 && usersSeen < 3; index -= 1) {
    const message = messages[index]
    if (message.role !== 'user') continue
    usersSeen += 1
    for (const attachment of message.metadata?.attachments ?? []) {
      if (seen.has(attachment.docId)) continue
      seen.add(attachment.docId)
      ids.push(attachment.docId)
    }
  }
  return ids
}

/**
 * Every doc referenced by an attachment on any message of this thread. Attached
 * docs stay in retrieval scope for the whole thread, even after the ×2 boost
 * window and even when the doc is linked to another thread/notebook.
 */
function collectAttachedDocIds(messages: NiniUIMessage[]): string[] {
  const ids: string[] = []
  const seen = new Set<string>()
  for (const message of messages) {
    if (message.role !== 'user') continue
    for (const docId of attachmentDocIds(message)) {
      if (seen.has(docId)) continue
      seen.add(docId)
      ids.push(docId)
    }
  }
  return ids
}

async function resolvePersona(id: string): Promise<PersonaConfig> {
  const builtIn = BUILT_IN_PERSONAS.find((persona) => persona.id === id)
  if (builtIn) return builtIn
  const custom = await getPersona(id)
  if (custom) return custom
  return (
    BUILT_IN_PERSONAS.find((persona) => persona.id === DEFAULT_PERSONA_ID) ??
    BUILT_IN_PERSONAS[0]
  )
}

function bodyBytes(body: ChatRequestBody): number {
  return new TextEncoder().encode(JSON.stringify(body)).byteLength
}

/** Drops the oldest remaining image file part; returns false when none are left. */
function dropOldestImage(messages: NiniUIMessage[]): boolean {
  for (let index = 0; index < messages.length; index += 1) {
    const message = messages[index]
    const imageIndex = message.parts.findIndex(
      (part) => part.type === 'file' && isImageMediaType(part.mediaType),
    )
    if (imageIndex === -1) continue
    const remaining = message.parts.filter((_, partIndex) => partIndex !== imageIndex)
    const parts: MessagePart[] =
      remaining.length > 0 ? remaining : [{ type: 'text', text: DROPPED_IMAGE_TEXT }]
    messages[index] = { ...message, parts }
    return true
  }
  return false
}

/**
 * Step 9: keep the serialised request under `LIMITS.requestMaxBytes`. Images go
 * first; then compact messages are dropped from the newest end (so the anchor
 * never skips older uncovered messages), then study chunks from the tail
 * (lowest-ranked last) so the request stays bounded even with huge pastes.
 */
function fitByteCap(body: ChatRequestBody): ChatRequestBody {
  const messages = [...body.messages]
  const compact = body.compact ? [...body.compact] : undefined
  const context = [...body.context]
  const build = (): ChatRequestBody => {
    const next: ChatRequestBody = {
      ...body,
      messages: [...messages],
      context: [...context],
    }
    if (compact && compact.length > 0) next.compact = [...compact]
    else delete next.compact
    return next
  }
  let next = build()
  while (bodyBytes(next) > LIMITS.requestMaxBytes) {
    if (dropOldestImage(messages)) {
      next = build()
      continue
    }
    if (compact && compact.length > 0) {
      compact.pop()
      next = build()
      continue
    }
    if (context.length > 0) {
      context.pop()
      next = build()
      continue
    }
    throw new ChatPayloadTooLargeError()
  }
  return next
}

export async function buildChatRequest(input: BuildChatRequestInput): Promise<ChatRequestBody> {
  const settings = useSettings.getState()
  const thread = input.thread ?? (await getThread(input.threadId))
  const tier = thread?.tier ?? settings.defaultTier
  const personaId = thread?.personaId ?? settings.defaultPersonaId
  const persona = await resolvePersona(personaId)

  // Steps 1–4: clean → image rules → long-message truncation → window.
  const cleaned = cleanMessages(input.messages)
  const withoutOldImages = stripOlderImages(cleaned)
  const capped = capLongMessages(withoutOldImages, tier)
  const windowMessages = selectWindow(capped, tier)

  // Step 5: compaction set from overflow outside the window (anchored to thread.memory).
  const compact = selectCompactionMessages(capped, windowMessages, thread?.memory, tier)

  // Step 6: soul profile + memories within the soul budget (docs/ai-engineering §6.4).
  const soulQuery = latestUserText(windowMessages)
  const soul = await selectSoulPayload({
    query: soulQuery,
    budget: TIERS[tier].budgets.soulTokens,
  })

  // Step 7: study-material retrieval within the tier's study budget (docs/ai-engineering §7).
  const notebookId = thread?.notebookId ?? null
  const pinnedDocIds = collectPinnedDocIds(input.messages)
  const scopeDocIds = collectAttachedDocIds(input.messages)
  const latestUser = latestUserMessage(input.messages)
  const latestText = latestUser ? userMessageText(latestUser) : ''
  const latestDocIds = latestUser ? attachmentDocIds(latestUser) : []
  // Doc-only sends inject `docOnlyPrompt`; image-only turns carry no question at all.
  const docOnlyTurn = latestText.length > 0 && latestText === copy.attachments.docOnlyPrompt
  const noQuestionTurn = latestUser !== null && latestText.length === 0 && latestDocIds.length === 0

  let context: ChatRequestBody['context'] = []
  let notesInScope = false
  if (!noQuestionTurn) {
    const query = docOnlyTurn ? '' : buildStudyQuery(input.messages)
    // MiniSearch + retrieval only load when a turn actually goes out, not on
    // the first chat paint.
    const { hasSearchTokens, hasStudyDocsInScope, searchStudyMaterial } =
      await import('@/features/study/search')
    context = await searchStudyMaterial({
      threadId: input.threadId,
      notebookId,
      query,
      pinnedDocIds,
      scopeDocIds,
      seedDocIds: latestDocIds,
      tokenBudget: TIERS[tier].budgets.contextTokens,
    })
    // Only a real keyword search (≥1 content token) may trigger the L5
    // "Tere notes mein ye nahi hai" hint; tokenless/doc-only/image-only turns
    // either seed from the docs or carry no question to answer from notes.
    if (context.length === 0 && !docOnlyTurn && hasSearchTokens(query)) {
      notesInScope = await hasStudyDocsInScope({
        threadId: input.threadId,
        notebookId,
        pinnedDocIds,
        scopeDocIds,
      })
    }
  }

  let folderBrief: string | undefined
  let folderName: string | undefined
  if (notebookId) {
    const folder = await getNotebook(notebookId)
    const brief = folder?.brief?.trim()
    if (brief) folderBrief = brief.slice(0, LIMITS.folderBriefChars)
    const name = folder?.name?.trim()
    if (name) folderName = name.slice(0, LIMITS.soul.name)
  }

  // Step 7b: scoped self-learning notes within the tier's small budget (§6.6).
  const selfLearn = await selectSelfLearnPayload({
    query: soulQuery,
    threadId: input.threadId,
    notebookId,
    budget: TIERS[tier].budgets.selfLearnTokens,
  })
  const wantLearnProbe = shouldWantLearnProbe({
    enabled: settings.selfLearnEnabled !== false,
    userTurns: thread?.userTurns ?? 0,
    messages: input.messages,
    thread: thread ?? null,
    threadId: input.threadId,
  })

  const body: ChatRequestBody = {
    id: input.threadId,
    messages: windowMessages,
    tier,
    persona,
    soul,
    intent: input.intent,
    ...(folderBrief ? { folderBrief } : {}),
    ...(selfLearn ? { selfLearn } : {}),
    ...(folderName ? { learnFolderName: folderName } : {}),
    context,
    // Step 8: a pending-titled thread asks for a title (first exchange);
    // memory-ops cadence from docs/ai-engineering §6.3 + settings.memoryEnabled.
    wantTitle: thread?.titleStatus === 'pending',
    wantMemoryOps: shouldWantMemoryOps({
      memoryEnabled: settings.memoryEnabled !== false,
      userTurns: thread?.userTurns ?? 0,
      messages: input.messages,
    }),
    wantLearnProbe,
    wantMeme: shouldWantMeme({
      memes: settings.memes !== false,
      copyTone: settings.copyTone,
      intent: input.intent,
      messages: input.messages,
    }),
  }
  if (notesInScope) body.notesInScope = true
  if (thread?.memory !== undefined) body.threadMemory = thread.memory
  if (compact.length > 0) body.compact = compact

  // Step 9: byte cap.
  return fitByteCap(body)
}
