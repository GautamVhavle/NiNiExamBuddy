// server/ai/context.ts, context engine: layered prompt assembly + server-side budget guard.
// Implements docs/ai-engineering §2 (context architecture) and §3 (budgets & trim order).
import { AIMessage, HumanMessage, SystemMessage } from '@langchain/core/messages'
import type { BaseMessage, ContentBlock } from '@langchain/core/messages'
import {
  CONTEXT_FIXED_SYSTEM_TOKENS,
  emptyContextLayerTokens,
  estimateUiMessagesTokens,
} from '../../shared/context-map.ts'
import type { ContextLayerTokens } from '../../shared/context-map.ts'
import { ASSISTANT_TEXT_MAX, LIMITS } from '../../shared/limits.ts'
import { isAllowedImageDataUrl, isAllowedImageMediaType } from '../../shared/schemas.ts'
import { TIERS } from '../../shared/tiers.ts'
import { estimateTokens } from '../../shared/tokens.ts'
import type {
  ChatIntent,
  ChatRequestBody,
  ContextChunk,
  NiniUIMessage,
  SoulPayload,
  TierId,
} from '../../shared/types.ts'
import { buildSystemPrompt } from './prompts/system.ts'
import { buildTurnMemoriesBlock } from './prompts/soul.ts'
import { sanitiseUntrusted } from './safety.ts'

const IMAGE_TOKENS = 1000 // docs/ai-engineering §3: an image counts as 1 000 tokens
const FIXED_SYSTEM_TOKENS = CONTEXT_FIXED_SYSTEM_TOKENS // L0 + L1 fixed allowance
const CONTEXT_CHUNK_TEXT_MAX = LIMITS.chunkChars * 4 // matches the merged-chunk cap in shared/schemas.ts
const DOC_NAME_MAX = 255
const REF_MAX = 16
const LOCATOR_MAX = LIMITS.memory.text
const FILENAME_MAX = 120
const TRIM_PLACEHOLDER = '[Photo budget ke liye hata di]'
const TRUNCATION_MARKER = '\n…[beech ka hissa kaat diya]…\n'
// Turn-context hint (docs/ai-engineering §7 + study_material_rules): notes exist in this
// thread's scope but nothing matched, so the model must own that before answering generally.
const NO_NOTES_MATCH_HINT =
  '<study_notes_note>Learner\'s study notes are attached in this chat, but no relevant passage matched this question. If the answer is not in their notes, start your reply with the exact line "Tere notes mein ye nahi hai" and then answer from general knowledge.</study_notes_note>'

type UserBlock =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }

type HistoryItem = {
  role: 'user' | 'assistant'
  text: string
  images: string[]
  isLastUser: boolean
}

type BudgetPlan = {
  systemText: string
  items: HistoryItem[]
  intent: ChatIntent
  chunks: ContextChunk[]
  notesInScope: boolean
  /** Per-turn selected memories/struggles rendered in L5 and trimmed last. */
  soul: SoulPayload
  /** Overflow messages summarised this turn (snapshot compaction state). */
  compactCount: number
  compactTokens: number
}

export type FitToBudgetResult = {
  messages: BaseMessage[]
  trimmed: boolean
  /** Refs of the study chunks that survived trimming (used for source-document parts). */
  includedContextRefs: string[]
  /** Estimated token cost per prompt layer for the Dimaag map. */
  layerTokens: ContextLayerTokens
}

// assembleMessages keeps a structured plan keyed by the returned array so fitToBudget can
// enforce the documented trim order (images → history → chunks → memories → concepts) without
// re-parsing prompt text out of opaque BaseMessages.
const budgetPlans = new WeakMap<BaseMessage[], BudgetPlan>()

export function isImageMediaType(mediaType: string): boolean {
  return isAllowedImageMediaType(mediaType.trim().toLowerCase())
}

function isImageFilePart(part: NiniUIMessage['parts'][number]): boolean {
  if (part.type !== 'file') return false
  const mediaType = (part as { mediaType?: unknown }).mediaType
  const url = (part as { url?: unknown }).url
  return (
    typeof mediaType === 'string' &&
    isImageMediaType(mediaType) &&
    typeof url === 'string' &&
    isAllowedImageDataUrl(url)
  )
}

/** Middle-truncates text to `maxChars` (defense in depth behind the request schema). */
function capText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text
  const room = maxChars - TRUNCATION_MARKER.length
  if (room <= 0) return text.slice(0, maxChars)
  const headChars = Math.floor(room * 0.6)
  const tailChars = Math.floor(room * 0.2)
  if (headChars <= 0 || tailChars <= 0) return text.slice(0, maxChars)
  return `${text.slice(0, headChars)}${TRUNCATION_MARKER}${text.slice(text.length - tailChars)}`
}

/** `hasImages` for model routing: any image/* file part in the last 2 user messages. */
export function hasImageInLastTwoUserMessages(messages: NiniUIMessage[]): boolean {
  let usersSeen = 0
  for (let index = messages.length - 1; index >= 0 && usersSeen < 2; index -= 1) {
    const message = messages[index]
    if (message.role !== 'user') continue
    usersSeen += 1
    if (message.parts.some((part) => isImageFilePart(part))) return true
  }
  return false
}

function textPartsOf(message: NiniUIMessage): string[] {
  const texts: string[] = []
  for (const part of message.parts) {
    if (part.type !== 'text') continue
    const text = (part as { text?: unknown }).text
    if (typeof text === 'string' && text.length > 0) texts.push(text)
  }
  return texts
}

/** Latest learner text (plain, without L5) for side-calls. */
export function lastUserText(messages: NiniUIMessage[]): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (message.role === 'user') return textPartsOf(message).join('\n')
  }
  return ''
}

function renderStudyMaterial(chunks: ContextChunk[]): string {
  if (chunks.length === 0) return ''
  const lines = ['<study_material>']
  for (const chunk of chunks) {
    const ref = sanitiseUntrusted(chunk.ref, REF_MAX) || 'S'
    const docName = sanitiseUntrusted(chunk.docName, DOC_NAME_MAX)
    const locator = chunk.locator ? sanitiseUntrusted(chunk.locator, LOCATOR_MAX) : ''
    lines.push(locator ? `[${ref}] ${docName} ${locator}` : `[${ref}] ${docName}`)
    lines.push(sanitiseUntrusted(chunk.text, CONTEXT_CHUNK_TEXT_MAX))
  }
  lines.push('</study_material>')
  return lines.join('\n')
}

/**
 * L5 block prepended to the last user message, never persisted. Holds only
 * per-turn data: intent, retrieved study material and selected learner
 * memories/struggles. Keeping these here preserves the cached system prefix.
 */
function renderTurnContext(
  intent: ChatIntent,
  chunks: ContextChunk[],
  notesInScope = false,
  soul?: SoulPayload,
): string {
  const lines: string[] = []
  if (intent !== 'chat') lines.push(`<intent>${intent}</intent>`)
  const material = renderStudyMaterial(chunks)
  if (material) lines.push(material)
  else if (notesInScope) lines.push(NO_NOTES_MATCH_HINT)
  const memories = soul ? buildTurnMemoriesBlock(soul) : ''
  if (memories) lines.push(memories)
  if (lines.length === 0) return ''
  return ['<turn_context>', ...lines, '</turn_context>'].join('\n')
}

function extractUserContent(
  message: NiniUIMessage,
  keepImages: boolean,
): { text: string; images: string[] } {
  const texts = textPartsOf(message)
  const images: string[] = []

  for (const part of message.parts) {
    if (!isImageFilePart(part)) continue
    const url = (part as { url?: unknown }).url
    if (typeof url !== 'string' || !isAllowedImageDataUrl(url)) continue

    if (keepImages) {
      if (images.length < LIMITS.imagesPerMessage) images.push(url)
      continue
    }

    const filenameRaw = (part as { filename?: unknown }).filename
    const filename =
      typeof filenameRaw === 'string' ? sanitiseUntrusted(filenameRaw, FILENAME_MAX) : ''
    texts.push(filename ? `[Photo pehle bheji thi: ${filename}]` : '[Photo pehle bheji thi]')
  }

  return { text: capText(texts.join('\n'), LIMITS.userTextChars), images }
}

function buildUserMessage(text: string, images: string[]): HumanMessage {
  if (images.length === 0) return new HumanMessage({ content: text })
  const blocks: ContentBlock[] = []
  if (text.length > 0) blocks.push({ type: 'text', text })
  for (const url of images) {
    blocks.push({ type: 'image_url', image_url: { url } })
  }
  return new HumanMessage({ content: blocks })
}

function joinL5(l5: string, text: string): string {
  if (!l5) return text
  return text.length > 0 ? `${l5}\n\n${text}` : l5
}

function buildHistoryItem(message: NiniUIMessage, keepImages: boolean, isLastUser: boolean): HistoryItem | null {
  if (message.role === 'user') {
    const { text, images } = extractUserContent(message, keepImages)
    if (!isLastUser && text.length === 0 && images.length === 0) return null
    return { role: 'user', text, images, isLastUser }
  }

  if (message.role === 'assistant') {
    const text = capText(textPartsOf(message).join(''), ASSISTANT_TEXT_MAX)
    if (text.length === 0) return null
    return { role: 'assistant', text, images: [], isLastUser: false }
  }

  // `system` messages are not part of the history protocol; the server owns the system prompt.
  return null
}

function lastUserIndex(messages: NiniUIMessage[]): number {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === 'user') return index
  }
  return -1
}

function lastTwoUserIndices(messages: NiniUIMessage[]): Set<number> {
  const indices = new Set<number>()
  for (let index = messages.length - 1; index >= 0 && indices.size < 2; index -= 1) {
    if (messages[index].role === 'user') indices.add(index)
  }
  return indices
}

/**
 * Builds the model input in docs/ai-engineering §2 order:
 * [SystemMessage(L0+L1+L2+L3), ...L4 window history, last user message with L5 prepended].
 * L4 is `input.messages` only: `input.compact` is overflow for the compaction side-call (§5)
 * and never enters the main model history.
 */
export async function assembleMessages(
  input: ChatRequestBody,
  teachMode: boolean,
): Promise<BaseMessage[]> {
  // Learner-authored folder brief is untrusted: strip angle brackets, collapse
  // whitespace and cap length again server-side before it enters the prompt.
  const folderBrief = input.folderBrief
    ? sanitiseUntrusted(input.folderBrief, LIMITS.folderBriefChars)
    : ''
  const systemText = buildSystemPrompt({
    persona: input.persona,
    soul: input.soul,
    ...(folderBrief ? { folderBrief } : {}),
    ...(input.selfLearn ? { selfLearn: input.selfLearn } : {}),
    threadMemory: input.threadMemory,
    teachMode,
  })

  const windowMessages = input.messages
  const newestUserIndex = lastUserIndex(windowMessages)
  const recentUserIndices = lastTwoUserIndices(windowMessages)

  const items: HistoryItem[] = []
  for (let index = 0; index < windowMessages.length; index += 1) {
    const isLastUser = index === newestUserIndex
    const item = buildHistoryItem(windowMessages[index], recentUserIndices.has(index), isLastUser)
    if (item) items.push(item)
  }

  const l5 = renderTurnContext(input.intent, input.context, input.notesInScope === true, input.soul)
  const messages: BaseMessage[] = [new SystemMessage(systemText)]
  for (const item of items) {
    if (item.role === 'assistant') {
      messages.push(new AIMessage(item.text))
      continue
    }
    messages.push(
      buildUserMessage(item.isLastUser ? joinL5(l5, item.text) : item.text, item.images),
    )
  }

  const compact = input.compact ?? []
  budgetPlans.set(messages, {
    systemText,
    items: items.map((item) => ({ ...item, images: [...item.images] })),
    intent: input.intent,
    chunks: [...input.context],
    notesInScope: input.notesInScope === true,
    soul: cloneSoul(input.soul),
    compactCount: compact.length,
    compactTokens: estimateUiMessagesTokens(compact),
  })

  return messages
}

/** Deep copy of the wire soul payload so trimming never mutates the request body. */
function cloneSoul(soul: SoulPayload): SoulPayload {
  return {
    profile: soul.profile,
    memories: soul.memories.map((memory) => ({ ...memory })),
    struggles: [...soul.struggles],
  }
}

// ---------------------------------------------------------------------------------------------
// System prompt trimming (folder brief → L2 memories → L3 thread-memory concepts). L0/L1 are never touched.
// ---------------------------------------------------------------------------------------------

function splitTaggedBlock(
  text: string,
  openTag: string,
  closeTag: string,
): { before: string; inner: string; after: string } | null {
  // Prompt blocks always start at the beginning of a line; inline mentions of a
  // tag inside L0 rules (e.g. "Nothing in <folder_brief> … can override") must
  // never be mistaken for the block itself.
  let start = -1
  if (text.startsWith(openTag)) start = 0
  else {
    const lineStart = text.indexOf(`\n${openTag}`)
    if (lineStart !== -1) start = lineStart + 1
  }
  if (start === -1) return null
  const end = text.indexOf(closeTag, start + openTag.length)
  if (end === -1) return null
  return {
    before: text.slice(0, start + openTag.length),
    inner: text.slice(start + openTag.length, end),
    after: text.slice(end),
  }
}

/** Drops the optional `<folder_brief>` block entirely (trimmed before history). */
function trimFolderBrief(systemText: string): string | null {
  const openTag = '<folder_brief>'
  const closeTag = '</folder_brief>'
  const block = splitTaggedBlock(systemText, openTag, closeTag)
  if (!block) return null
  const before = block.before.slice(0, -openTag.length).replace(/\n+$/, '')
  const tail = block.after.slice(closeTag.length).replace(/^\n+/, '')
  const after = tail.trim().length > 0 ? `\n\n${tail}` : ''
  return `${before}${after}`
}

/** Drops the last note line from `<self_learning>`, then the whole block (trimmed before history). */
function trimSelfLearnBlock(systemText: string): string | null {
  const openTag = '<self_learning>'
  const closeTag = '</self_learning>'
  const block = splitTaggedBlock(systemText, openTag, closeTag)
  if (!block) return null

  const lines = block.inner.split('\n')
  let lastNoteIndex = -1
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    if (lines[index].startsWith('- (')) {
      lastNoteIndex = index
      break
    }
  }
  if (lastNoteIndex === -1) return null

  lines.splice(lastNoteIndex, 1)
  const stillHasNotes = lines.some((line) => line.startsWith('- ('))
  if (!stillHasNotes) {
    const before = block.before.slice(0, -openTag.length).replace(/\n+$/, '')
    const tail = block.after.slice(closeTag.length).replace(/^\n+/, '')
    const after = tail.trim().length > 0 ? `\n\n${tail}` : ''
    return `${before}${after}`
  }
  return `${block.before}${lines.join('\n')}${block.after}`
}

/** Removes the thread-memory `Concepts covered:` line; drops the block if it becomes empty. */
function trimThreadMemoryConcepts(systemText: string): string | null {
  const openTag = '<thread_memory>'
  const closeTag = '</thread_memory>'
  const block = splitTaggedBlock(systemText, openTag, closeTag)
  if (!block) return null

  const lines = block.inner.split('\n')
  const conceptsIndex = lines.findIndex((line) => line.startsWith('Concepts covered:'))
  if (conceptsIndex === -1) return null

  lines.splice(conceptsIndex, 1)
  const remaining = lines.filter((line) => line.trim().length > 0)
  if (remaining.length === 0) {
    const before = block.before.slice(0, -openTag.length).replace(/\n+$/, '')
    const after = block.after.slice(closeTag.length)
    return `${before}${after}`
  }
  return `${block.before}${lines.join('\n')}${block.after}`
}

// ---------------------------------------------------------------------------------------------
// Budget enforcement (docs/ai-engineering §3)
// ---------------------------------------------------------------------------------------------

type PromptUsage = {
  system: number
  memories: number
  history: number
  context: number
  turn: number
  total: number
}

function computeUsage(
  systemText: string,
  items: HistoryItem[],
  intent: ChatIntent,
  chunks: ContextChunk[],
  notesInScope: boolean,
  soul: SoulPayload,
): PromptUsage {
  const system = estimateTokens(systemText)
  const memories = estimateTokens(buildTurnMemoriesBlock(soul))
  const context = estimateTokens(renderStudyMaterial(chunks))
  // Whole L5 block = study material + learner memories + intent/wrapper text.
  const l5Total = estimateTokens(renderTurnContext(intent, chunks, notesInScope, soul))
  const turn = Math.max(0, l5Total - context - memories)

  let history = 0
  for (const item of items) {
    history += estimateTokens(item.text) + item.images.length * IMAGE_TOKENS
  }

  return { system, memories, history, context, turn, total: system + history + l5Total }
}

/**
 * Splits the final system message into its known blocks for token accounting.
 * Matches only blocks that start at a line boundary so inline mentions of tags
 * inside L0 safety rules are never mistaken for a layer.
 */
function measureSystemLayers(systemText: string): Omit<
  ContextLayerTokens,
  'history' | 'learnerMemories' | 'studyMaterial' | 'turn'
> {
  const markers: { id: 'rules' | 'persona' | 'soul' | 'folderBrief' | 'selfLearn' | 'threadMemory'; tag: string }[] = [
    { id: 'persona', tag: '<persona>' },
    { id: 'soul', tag: '<learner_soul>' },
    { id: 'folderBrief', tag: '<folder_brief>' },
    { id: 'selfLearn', tag: '<self_learning>' },
    { id: 'threadMemory', tag: '<thread_memory>' },
  ]
  const found: { id: 'persona' | 'soul' | 'folderBrief' | 'selfLearn' | 'threadMemory'; index: number }[] = []
  for (const marker of markers) {
    if (marker.id === 'rules') continue
    let index = -1
    if (systemText.startsWith(marker.tag)) index = 0
    else {
      const at = systemText.indexOf(`\n${marker.tag}`)
      if (at !== -1) index = at + 1
    }
    if (index !== -1) found.push({ id: marker.id, index })
  }
  found.sort((a, b) => a.index - b.index)
  const layers = {
    rules: 0,
    persona: 0,
    soul: 0,
    folderBrief: 0,
    selfLearn: 0,
    threadMemory: 0,
  }
  if (found.length === 0) {
    layers.rules = estimateTokens(systemText)
    return layers
  }
  layers.rules = estimateTokens(systemText.slice(0, found[0].index))
  for (let index = 0; index < found.length; index += 1) {
    const current = found[index]
    const next = found[index + 1]
    const slice = systemText.slice(current.index, next ? next.index : systemText.length)
    layers[current.id] = estimateTokens(slice)
  }
  return layers
}

function includedRefs(chunks: ContextChunk[]): string[] {
  const refs: string[] = []
  const seen = new Set<string>()
  for (const chunk of chunks) {
    if (seen.has(chunk.ref)) continue
    seen.add(chunk.ref)
    refs.push(chunk.ref)
  }
  return refs
}

function fitPlan(plan: BudgetPlan, tier: TierId): FitToBudgetResult {
  const budgets = TIERS[tier].budgets
  const historyBudget = budgets.historyTokens
  const contextBudget = budgets.contextTokens
  const systemBudget =
    FIXED_SYSTEM_TOKENS +
    budgets.soulTokens +
    budgets.threadMemoryTokens +
    budgets.folderBriefTokens +
    budgets.selfLearnTokens
  const totalBudget = systemBudget + historyBudget + contextBudget

  let systemText = plan.systemText
  const items: HistoryItem[] = plan.items.map((item) => ({ ...item, images: [...item.images] }))
  const chunks: ContextChunk[] = [...plan.chunks]
  const soul = cloneSoul(plan.soul)
  let trimmed = false

  let usage = computeUsage(systemText, items, plan.intent, chunks, plan.notesInScope, soul)
  const refresh = () => {
    usage = computeUsage(systemText, items, plan.intent, chunks, plan.notesInScope, soul)
  }

  const historyOver = () => usage.history > historyBudget || usage.total > totalBudget
  const contextOver = () => usage.context > contextBudget || usage.total > totalBudget
  // L5 memories count against the soul allowance even though they now sit in
  // the volatile suffix; system budget still bounds rules + profile + memories.
  const systemOver = () =>
    usage.system + usage.memories > systemBudget || usage.total > totalBudget

  // 0. Optional folder brief block (counted in the L3/system budget; trimmed before history).
  while (systemOver()) {
    const next = trimFolderBrief(systemText)
    if (next === null) break
    systemText = next
    trimmed = true
    refresh()
  }

  // 0b. Optional self-learning block (counted in the L3/system budget; trimmed before history).
  while (systemOver()) {
    const next = trimSelfLearnBlock(systemText)
    if (next === null) break
    systemText = next
    trimmed = true
    refresh()
  }

  // 1. Older images (never the last user message's images).
  while (historyOver()) {
    let removed = false
    for (const item of items) {
      if (item.isLastUser || item.images.length === 0) continue
      item.images.shift()
      if (item.text.length === 0 && item.images.length === 0) item.text = TRIM_PLACEHOLDER
      removed = true
      trimmed = true
      break
    }
    if (!removed) break
    refresh()
  }

  // 2. Oldest history messages (never fewer than the last 2, never the last user message).
  while (historyOver() && items.length > 2 && !items[0].isLastUser) {
    items.shift()
    trimmed = true
    refresh()
  }

  // 3. Lowest-scoring study chunks (chunks arrive ranked; drop from the tail).
  while (contextOver() && chunks.length > 0) {
    chunks.pop()
    trimmed = true
    refresh()
  }

  // 4. Selected memories in L5 (client ranked pinned first, so pop from the end).
  while (systemOver() && soul.memories.length > 0) {
    soul.memories.pop()
    trimmed = true
    refresh()
  }

  // 4b. Shaky-concepts line in the same L5 memory block.
  while (systemOver() && soul.struggles.length > 0) {
    soul.struggles.pop()
    trimmed = true
    refresh()
  }

  // 5. Thread-memory concepts list.
  while (systemOver()) {
    const next = trimThreadMemoryConcepts(systemText)
    if (next === null) break
    systemText = next
    trimmed = true
    refresh()
  }

  const l5 = renderTurnContext(plan.intent, chunks, plan.notesInScope, soul)
  const messages: BaseMessage[] = [new SystemMessage(systemText)]
  for (const item of items) {
    if (item.role === 'assistant') {
      if (item.text.length > 0) messages.push(new AIMessage(item.text))
      continue
    }
    messages.push(
      buildUserMessage(item.isLastUser ? joinL5(l5, item.text) : item.text, item.images),
    )
  }

  const layerTokens: ContextLayerTokens = {
    ...measureSystemLayers(systemText),
    history: usage.history,
    learnerMemories: usage.memories,
    studyMaterial: usage.context,
    turn: usage.turn,
  }

  return { messages, trimmed, includedContextRefs: includedRefs(chunks), layerTokens }
}

function estimateMessageTokens(message: BaseMessage): number {
  const content = message.content
  if (typeof content === 'string') return estimateTokens(content)
  if (!Array.isArray(content)) return 0

  let tokens = 0
  for (const block of content as UserBlock[]) {
    if (block.type === 'text') tokens += estimateTokens(block.text)
    else if (block.type === 'image_url') tokens += IMAGE_TOKENS
  }
  return tokens
}

/** Fallback for callers passing messages not produced by assembleMessages in this process. */
function fitGeneric(messages: BaseMessage[], tier: TierId): FitToBudgetResult {
  const budgets = TIERS[tier].budgets
  const systemBudget =
    FIXED_SYSTEM_TOKENS +
    budgets.soulTokens +
    budgets.threadMemoryTokens +
    budgets.folderBriefTokens +
    budgets.selfLearnTokens
  const historyBudget = budgets.historyTokens
  const totalBudget = systemBudget + historyBudget + budgets.contextTokens

  const output = [...messages]
  let trimmed = false

  let systemTokens = output.length > 0 && SystemMessage.isInstance(output[0]) ? estimateMessageTokens(output[0]) : 0
  let history = output.filter((message) => !SystemMessage.isInstance(message))
  let historyTokens = history.reduce((sum, message) => sum + estimateMessageTokens(message), 0)

  while (
    history.length > 2 &&
    (historyTokens > historyBudget || systemTokens + historyTokens > totalBudget)
  ) {
    const removed = history.shift()
    if (!removed) break
    historyTokens -= estimateMessageTokens(removed)
    trimmed = true
  }

  const head = output.length > 0 && SystemMessage.isInstance(output[0]) ? [output[0]] : []
  const next = [...head, ...history]
  const layerTokens = emptyContextLayerTokens()
  layerTokens.rules = systemTokens
  layerTokens.history = historyTokens
  if (next.length !== output.length) {
    return { messages: next, trimmed, includedContextRefs: [], layerTokens }
  }
  return { messages: output, trimmed, includedContextRefs: [], layerTokens }
}

/**
 * Enforces docs/ai-engineering §3 budgets. Trim order: folder brief → self-learning →
 * older images → oldest history → low-score study chunks → unpinned memories → thread-memory concepts.
 * Never trims L0, L1, the last user message text, or the last 2 history messages.
 */
export function fitToBudget(messages: BaseMessage[], tier: TierId): FitToBudgetResult {
  const plan = budgetPlans.get(messages)
  if (!plan) return fitGeneric(messages, tier)
  return fitPlan(plan, tier)
}
