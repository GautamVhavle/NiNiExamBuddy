// src/features/memory/select.ts, selects the learner soul payload for a chat
// turn (docs/ai-engineering §6.4): profile always, pinned plus behaviour and
// topic-relevant memories ranked by 0.6 × keyword overlap + 0.4 × recency until
// the soul token budget, and up to 5 shaky concepts scoped to the current chat.
import { LIMITS } from '@shared/limits'
import { estimateTokens } from '@shared/tokens'
import type { MemoryItem, MemoryKind, Soul, SoulPayload } from '@shared/types'
import type { ThreadScope } from '@/lib/thread-context'
import { listConcepts } from '@/lib/repos/concepts'
import { listMemories, touchMemories } from '@/lib/repos/memories'
import { getSoul } from '@/lib/repos/soul'
import { useSettings } from '@/stores/settings'

export type SelectSoulPayloadInput = {
  query: string
  budget: number
  /**
   * Current thread scope (id, thread concepts and compact thread text). When
   * present, struggles only include shaky concepts from this thread and
   * topic-specific memories must match the query or this thread's concept
   * names. Omitting it filters struggles by query relevance (e.g. persona
   * preview).
   */
  scope?: ThreadScope
}

/** §6.4: `struggles` = up to 5 thread-scoped shaky concepts, most recent first. */
const MAX_STRUGGLES = 5
const KEYWORD_WEIGHT = 0.6
const RECENCY_WEIGHT = 0.4
/** Recency decays linearly to 0 over 30 days since `lastUsedAt ?? updatedAt`. */
const RECENCY_WINDOW_MS = 30 * 24 * 60 * 60 * 1000
const WORD_RE = /[\p{L}\p{N}]+/gu
/** Learner-level learning preferences apply in every chat; topic kinds need relevance. */
const GLOBAL_MEMORY_KINDS: ReadonlySet<MemoryKind> = new Set(['preference', 'interest', 'goal'])

// Common English + Hinglish function words that carry no topical signal.
const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'but', 'by', 'can', 'do', 'does', 'for',
  'from', 'have', 'how', 'i', 'in', 'is', 'it', 'me', 'my', 'of', 'on', 'or',
  'please', 'pls', 'so', 'that', 'the', 'this', 'to', 'was', 'what', 'when', 'where',
  'which', 'who', 'why', 'will', 'with', 'you', 'your', 'yaar', 'bhai', 'behen',
  'dost', 'ka', 'ki', 'ke', 'ko', 'se', 'mein', 'me', 'hai', 'hain', 'ho', 'hu',
  'hoon', 'aur', 'ya', 'ye', 'yeh', 'wo', 'woh', 'toh', 'to', 'bhi', 'na', 'nahi',
  'kya', 'kuch', 'bas', 'kar', 'karo', 'karna', 'mujhe', 'mera', 'meri', 'mere',
  'tujhe', 'tera', 'teri', 'tere', 'ek', 'ab', 'abhi', 'raha', 'rahi', 'rahe',
  'ta', 'tha', 'thi', 'jo', 'par', 'pe', 'zara', 'thoda', 'bahut', 'sirf',
])

function stem(token: string): string {
  if (token.length > 4 && token.endsWith('s') && !token.endsWith('ss')) {
    return token.slice(0, -1)
  }
  return token
}

/** Lower-cased, stop-word-free topical keywords (light plural stem). */
export function memoryKeywords(text: string): string[] {
  const tokens: string[] = []
  for (const match of text.toLowerCase().matchAll(WORD_RE)) {
    const word = match[0]
    if (word.length < 2 || STOP_WORDS.has(word)) continue
    const stemmed = stem(word)
    if (STOP_WORDS.has(stemmed)) continue
    tokens.push(stemmed)
  }
  return tokens
}

/** Share of distinct query keywords present in the memory text (0..1). */
export function keywordOverlap(queryKeywords: readonly string[], text: string): number {
  const distinct = new Set(queryKeywords)
  if (distinct.size === 0) return 0
  const textKeywords = new Set(memoryKeywords(text))
  let hits = 0
  for (const keyword of distinct) {
    if (textKeywords.has(keyword)) hits += 1
  }
  return hits / distinct.size
}

type KeywordMatch = { count: number; strong: boolean; overlap: number }

/**
 * Keyword hits of one keyword pool in a memory text. A `strong` hit is a
 * distinctive term (≥ 5 chars or containing a digit), so one short generic
 * concept word like "cell" or "ohm" cannot pull in another chapter's memory.
 */
function keywordMatch(keywords: readonly string[], text: string): KeywordMatch {
  const distinct = new Set(keywords)
  if (distinct.size === 0) return { count: 0, strong: false, overlap: 0 }
  const textKeywords = new Set(memoryKeywords(text))
  let count = 0
  let strong = false
  for (const keyword of distinct) {
    if (!textKeywords.has(keyword)) continue
    count += 1
    if (keyword.length >= 5 || /\d/.test(keyword)) strong = true
  }
  return { count, strong, overlap: count / distinct.size }
}

function memoryRecency(item: MemoryItem, now: number): number {
  const stamp = item.lastUsedAt ?? item.updatedAt
  const age = Math.max(0, now - stamp)
  return Math.max(0, 1 - age / RECENCY_WINDOW_MS)
}

/** Rendered soul-block cost of one memory line: `- (kind) text`. */
function memoryTokenCost(item: MemoryItem): number {
  return estimateTokens(`- (${item.kind}) ${item.text}`)
}

/**
 * Rendered cost of the always-included part of the soul block (profile +
 * struggles, docs/ai-engineering §6.5) so the memory loop stays inside `budget`.
 */
function soulBaseTokenCost(profile: Soul | null, struggles: readonly string[]): number {
  if (!profile) {
    return estimateTokens(
      '<learner_soul>New learner, no profile yet. Use gender-neutral Hinglish.</learner_soul>',
    )
  }
  const profileText = [
    profile.name,
    profile.addressAs,
    profile.stage,
    profile.examGoal ?? '',
    profile.examDate ?? '',
    profile.learnStyle,
    profile.hinglish,
    String(profile.roastLevel),
    ...profile.strongSubjects,
    ...profile.scarySubjects,
    ...profile.interests,
  ]
    .filter((part) => part.length > 0)
    .join(' ')
  const strugglesLine =
    struggles.length > 0 ? `Currently shaky on: ${struggles.join(', ')}` : ''
  return estimateTokens(
    [
      '<learner_soul>',
      profileText,
      strugglesLine,
      'Things you remember about them:',
      '</learner_soul>',
    ]
      .filter((line) => line.length > 0)
      .join('\n'),
  )
}

function recencyOf(item: MemoryItem): number {
  return item.lastUsedAt ?? item.updatedAt
}

function normalizeConceptKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase()
}

/**
 * Up to 5 shaky concepts that belong to the current thread: either tagged as
 * last touched by this thread (`lastThreadId`) or listed in the thread's own
 * concepts (rolling memory / tagged reply concepts). Without a thread scope
 * (persona preview) only concepts matching the query keywords apply.
 */
async function selectStruggles(
  scope: ThreadScope | undefined,
  queryKeywords: readonly string[],
): Promise<string[]> {
  const concepts = await listConcepts()
  const scopeConcepts = new Set((scope?.concepts ?? []).map(normalizeConceptKey))
  const scopeThreadId = scope?.threadId
  const struggles: string[] = []
  for (const concept of concepts) {
    if (concept.status !== 'shaky') continue
    if (scope) {
      const inThread =
        (scopeThreadId !== undefined && concept.lastThreadId === scopeThreadId) ||
        scopeConcepts.has(normalizeConceptKey(concept.name))
      if (!inThread) continue
    } else if (
      queryKeywords.length === 0 ||
      keywordOverlap(queryKeywords, concept.name) === 0
    ) {
      continue
    }
    const name = concept.name.trim().slice(0, LIMITS.soul.examGoal)
    if (name.length === 0) continue
    struggles.push(name)
    if (struggles.length >= MAX_STRUGGLES) break
  }
  return struggles
}

/**
 * Selects the learner soul payload for a chat turn (docs/ai-engineering §6.4).
 *
 * - Profile is always included (even when memory is paused).
 * - `memories` is empty when `settings.memoryEnabled === false`; otherwise all
 *   pinned items, learner-level preferences/interests/goals, and topic-specific
 *   items (`struggle`, `strength`, `fact`) that match the query or this thread's
 *   concept names, ranked by `0.6 × keyword overlap + 0.4 × recency` (30-day
 *   decay) until the soul budget.
 * - `struggles` = up to 5 most recent `shaky` concepts from this thread only.
 * - Selected memories get `lastUsedAt` touched for future recency ranking.
 */
export async function selectSoulPayload({
  query,
  budget,
  scope,
}: SelectSoulPayloadInput): Promise<SoulPayload> {
  const queryKeywords = memoryKeywords(query)
  const [profile, struggles] = await Promise.all([
    getSoul(),
    selectStruggles(scope, queryKeywords),
  ])
  const memoryEnabled = useSettings.getState().memoryEnabled !== false
  if (!memoryEnabled) return { profile, memories: [], struggles }

  const all = await listMemories()
  const now = Date.now()
  // Thread relevance comes from this thread's own concept names only. Matching
  // against the whole rolling summary or recent messages would pull another
  // chapter's memory in through one shared word (e.g. "momentum").
  const conceptKeywords = memoryKeywords((scope?.concepts ?? []).join(' '))
  const safeBudget = Number.isFinite(budget) ? Math.max(0, budget) : 0

  const ranked = all
    .map((item) => {
      const queryMatch = keywordMatch(queryKeywords, item.text)
      const conceptMatch = keywordMatch(conceptKeywords, item.text)
      const overlap = Math.max(queryMatch.overlap, conceptMatch.overlap)
      const relevant =
        queryMatch.count > 0 || conceptMatch.strong || conceptMatch.count >= 2
      return {
        item,
        relevant,
        score: KEYWORD_WEIGHT * overlap + RECENCY_WEIGHT * memoryRecency(item, now),
      }
    })
    .filter(
      ({ item, relevant }) =>
        item.pinned || GLOBAL_MEMORY_KINDS.has(item.kind) || relevant,
    )
    .sort(
      (a, b) =>
        b.score - a.score ||
        recencyOf(b.item) - recencyOf(a.item) ||
        a.item.id.localeCompare(b.item.id),
    )

  const pinned = ranked.filter((entry) => entry.item.pinned)
  const rest = ranked.filter((entry) => !entry.item.pinned)

  // Profile + struggles are always part of the payload; memories fill the rest.
  let usedTokens = soulBaseTokenCost(profile, struggles)
  const selected: MemoryItem[] = []

  // All pinned first (never trimmed by selection; server fitToBudget trims unpinned first).
  for (const { item } of pinned) {
    if (selected.length >= LIMITS.memory.maxItems) break
    selected.push(item)
    usedTokens += memoryTokenCost(item)
  }

  for (const { item } of rest) {
    if (selected.length >= LIMITS.memory.maxItems) break
    const cost = memoryTokenCost(item)
    if (usedTokens + cost > safeBudget) continue
    selected.push(item)
    usedTokens += cost
  }

  if (selected.length > 0) {
    await touchMemories(selected.map((item) => item.id))
  }

  return {
    profile,
    memories: selected.map(({ id, text, kind }) => ({ id, text, kind })),
    struggles,
  }
}
