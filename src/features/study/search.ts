// src/features/study/search.ts, study-material retrieval for chat turns
// (docs/ai-engineering.md §7):
//   • scope = chunks of docs linked to this thread, docs attached in any
//     message of this thread, and shared folder docs (`isFolderSharedDoc`);
//     a doc attached in another chat is never in scope, so one chapter never
//     leaks into another chat; pinned docs (last 3 turns) get a ×2 boost
//   • MiniSearch over `text` + `docName` (`fuzzy: 0.2`, `prefix: true`), built
//     lazily per thread + notebook and cached in memory (keyed by a docs
//     signature so saves/deletes/imports refresh the index); tokenless /
//     doc-only turns seed only from this thread's own docs instead
//   • ×2 boost for pinned docs, drop chunks scoring < 0.25 × top score, max 60%
//     of the budget from one doc unless only one doc is relevant, merge
//     adjacent chunks from the same doc, refs S1… in rank order
//   • always returns ContextChunk[] whose rendered token estimate fits
//     `tokenBudget` and at most CONTEXT_MAX_CHUNKS items; no docs in scope /
//     no match → []
import MiniSearch from 'minisearch'
import { CONTEXT_MAX_CHUNKS, LIMITS } from '@shared/limits'
import { estimateTokens } from '@shared/tokens'
import type { ContextChunk } from '@shared/types'
import { db } from '@/lib/db'
import type { DocChunk, StudyDoc } from '@/lib/db'
import { isFolderSharedDoc } from '@/lib/doc-scope'

export type SearchStudyMaterialInput = {
  threadId: string
  notebookId: string | null
  /** Newest user text + previous user text + last assistant concept name. */
  query: string
  /** Docs attached in the last 3 turns (boosted ×2, also pulled into scope). */
  pinnedDocIds: string[]
  /**
   * Docs referenced by any message attachment in this thread. Keeps every
   * attached doc in scope for the whole thread (even if linked to another
   * thread or notebook), while `pinnedDocIds` stays the ×2 boost window.
   */
  scopeDocIds?: string[]
  /**
   * Docs attached on the latest user turn. When the query has no content tokens
   * (doc-only send, all-stopword question), retrieval seeds from these docs
   * instead of keyword search.
   */
  seedDocIds?: string[]
  tokenBudget: number
}

type IndexedChunk = {
  id: string
  docId: string
  ref: number
  locator?: string
  text: string
  docName: string
}

type ScopeIndex = {
  signature: string
  index: MiniSearch<IndexedChunk>
  chunkById: Map<string, IndexedChunk>
}

type Picked = { chunk: IndexedChunk; text: string; rank: number }

type MergedChunk = {
  docId: string
  docName: string
  locator?: string
  text: string
  rank: number
  lastRef: number
}

const PINNED_BOOST = 2
const RELATIVE_SCORE_CUTOFF = 0.25
const SINGLE_DOC_BUDGET_SHARE = 0.6
const MIN_PARTIAL_CHUNK_TOKENS = 40
const MERGED_CHUNK_TEXT_MAX = LIMITS.chunkChars * 4 // shared/schemas CONTEXT_CHUNK_TEXT_MAX
const CACHE_LIMIT = 4
const REF_PLACEHOLDER = 'S0'

// Query filler (English + Roman-script Hinglish) that must never decide relevance.
// File-format words are excluded so a query like "PDF mein kya likha hai" doesn't
// match every chunk through its docName.
const STOPWORDS = new Set([
  'a',
  'an',
  'the',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'am',
  'do',
  'does',
  'did',
  'of',
  'to',
  'in',
  'on',
  'at',
  'for',
  'and',
  'or',
  'but',
  'if',
  'then',
  'than',
  'so',
  'as',
  'by',
  'with',
  'from',
  'about',
  'into',
  'over',
  'after',
  'before',
  'up',
  'down',
  'out',
  'off',
  'this',
  'that',
  'these',
  'those',
  'it',
  'its',
  'i',
  'you',
  'he',
  'she',
  'we',
  'they',
  'me',
  'my',
  'your',
  'our',
  'their',
  'what',
  'why',
  'how',
  'who',
  'when',
  'where',
  'which',
  'can',
  'could',
  'should',
  'would',
  'will',
  'shall',
  'may',
  'might',
  'must',
  'have',
  'has',
  'had',
  'not',
  'no',
  'yes',
  'please',
  'explain',
  'tell',
  'give',
  'kya',
  'kyu',
  'kyun',
  'kaise',
  'kaun',
  'kahan',
  'kab',
  'ki',
  'ka',
  'ke',
  'ko',
  'se',
  'mein',
  'me',
  'hai',
  'hain',
  'ho',
  'hoon',
  'toh',
  'to',
  'bhi',
  'aur',
  'ek',
  'ye',
  'yeh',
  'wo',
  'woh',
  'kuch',
  'koi',
  'bata',
  'batao',
  'bataiye',
  'samjha',
  'samjhao',
  'samjhaao',
  'de',
  'do',
  'na',
  'nahi',
  'mat',
  'liye',
  'wala',
  'wali',
  'wale',
  'baare',
  'bare',
  'likha',
  'padha',
  'padh',
  'padhke',
  'padhna',
  'padho',
  'isme',
  'ismein',
  'usme',
  'usmein',
  'inme',
  'inmein',
  'unme',
  'unmein',
  'tha',
  'thi',
  'ya',
  'agar',
  'par',
  'per',
  'bhai',
  'yaar',
  'note',
  'notes',
  'pdf',
  'docx',
  'txt',
  'md',
  'file',
  'document',
  'doc',
])

const indexCache = new Map<string, ScopeIndex>()

function cacheKeyFor(threadId: string, notebookId: string | null): string {
  return `${threadId}|${notebookId ?? ''}`
}

async function loadScopeDocs(
  threadId: string,
  notebookId: string | null,
  pinnedDocIds: readonly string[],
  scopeDocIds: readonly string[] = [],
): Promise<StudyDoc[]> {
  const docs = new Map<string, StudyDoc>()
  const byThread = await db.docs.where('threadId').equals(threadId).toArray()
  for (const doc of byThread) docs.set(doc.id, doc)
  if (notebookId) {
    const byNotebook = await db.docs.where('notebookId').equals(notebookId).toArray()
    // Only folder-shared docs join the folder's chats (uploads filed in the
    // folder). A doc attached in another chat stays in that chat even though
    // it is listed in the same folder.
    for (const doc of byNotebook) {
      if (isFolderSharedDoc(doc)) docs.set(doc.id, doc)
    }
  }
  const extraIds = new Set<string>([...scopeDocIds, ...pinnedDocIds])
  if (extraIds.size > 0) {
    const extra = await db.docs.bulkGet([...extraIds])
    for (const doc of extra) {
      if (doc) docs.set(doc.id, doc)
    }
  }
  return [...docs.values()]
}

function scopeSignature(docs: readonly StudyDoc[]): string {
  return docs
    .map((doc) => `${doc.id}:${doc.name}:${doc.createdAt}:${doc.text.length}`)
    .sort()
    .join('|')
}

async function buildScopeIndex(
  docs: readonly StudyDoc[],
  signature: string,
): Promise<ScopeIndex | null> {
  const chunks: DocChunk[] = await db.chunks
    .where('docId')
    .anyOf(docs.map((doc) => doc.id))
    .toArray()
  if (chunks.length === 0) return null

  const docById = new Map(docs.map((doc) => [doc.id, doc]))
  const chunkById = new Map<string, IndexedChunk>()
  const items: IndexedChunk[] = []
  for (const chunk of chunks) {
    const doc = docById.get(chunk.docId)
    if (!doc) continue
    const item: IndexedChunk = {
      id: chunk.id,
      docId: chunk.docId,
      ref: chunk.ref,
      text: chunk.text.slice(0, MERGED_CHUNK_TEXT_MAX),
      docName: doc.name,
    }
    if (chunk.locator !== undefined) item.locator = chunk.locator
    items.push(item)
    chunkById.set(item.id, item)
  }
  if (items.length === 0) return null

  const index = new MiniSearch<IndexedChunk>({ idField: 'id', fields: ['text', 'docName'] })
  index.addAll(items)
  return { signature, index, chunkById }
}

/** Lazily builds (or reuses) the MiniSearch index for this thread + notebook scope. */
async function loadScopeIndex(
  threadId: string,
  notebookId: string | null,
  pinnedDocIds: readonly string[],
  scopeDocIds: readonly string[],
): Promise<ScopeIndex | null> {
  const docs = await loadScopeDocs(threadId, notebookId, pinnedDocIds, scopeDocIds)
  if (docs.length === 0) return null

  const key = cacheKeyFor(threadId, notebookId)
  const signature = scopeSignature(docs)
  const cached = indexCache.get(key)
  if (cached && cached.signature === signature) {
    indexCache.delete(key)
    indexCache.set(key, cached)
    return cached
  }

  const built = await buildScopeIndex(docs, signature)
  indexCache.delete(key)
  if (!built) return null
  indexCache.set(key, built)
  while (indexCache.size > CACHE_LIMIT) {
    const oldest = indexCache.keys().next().value
    if (oldest === undefined) break
    indexCache.delete(oldest)
  }
  return built
}

function tokenizeQuery(query: string): string[] {
  const raw = query
    .toLowerCase()
    .replace(/\[s\d+\]/g, ' ')
    .split(/[^\p{L}\p{N}]+/u)
  const tokens: string[] = []
  const seen = new Set<string>()
  for (const token of raw) {
    if (token.length === 0) continue
    if (token.length < 2 && !/^\d$/.test(token)) continue
    if (STOPWORDS.has(token)) continue
    if (seen.has(token)) continue
    seen.add(token)
    tokens.push(token)
  }
  return tokens
}

function headerText(ref: string, docName: string, locator?: string): string {
  return locator ? `[${ref}] ${docName} ${locator}\n` : `[${ref}] ${docName}\n`
}

/** Matches the server's rendered study_material token estimate (ref + docName + text). */
function chunkCost(
  ref: string,
  docName: string,
  locator: string | undefined,
  text: string,
): number {
  return estimateTokens(`${headerText(ref, docName, locator)}${text}`)
}

function truncateTextForBudget(
  ref: string,
  docName: string,
  locator: string | undefined,
  text: string,
  maxTokens: number,
): string | null {
  const baseTokens = estimateTokens(headerText(ref, docName, locator))
  const textTokens = maxTokens - baseTokens
  if (textTokens < MIN_PARTIAL_CHUNK_TOKENS) return null
  const maxChars = Math.floor((textTokens - 1) * 3.5) - 1
  if (maxChars < 24) return null

  const sliced = text.slice(0, maxChars)
  const boundary = Math.max(
    sliced.lastIndexOf('\n\n'),
    sliced.lastIndexOf('\n'),
    sliced.lastIndexOf('. '),
    sliced.lastIndexOf(' '),
  )
  const body = boundary >= Math.floor(maxChars * 0.6) ? sliced.slice(0, boundary + 1) : sliced
  const candidate = `${body.trimEnd()}…`
  if (candidate.length <= 1) return null
  return chunkCost(ref, docName, locator, candidate) <= maxTokens ? candidate : null
}

function mergeLocator(first: string | undefined, last: string | undefined): string | undefined {
  if (!first) return last
  if (!last || first === last) return first
  const a = /^p\.(\d+)$/.exec(first)
  const b = /^p\.(\d+)$/.exec(last)
  if (a && b) return `p.${a[1]}–${b[1]}`
  return `${first}–${last}`
}

/** Merges adjacent selected chunks (same doc, consecutive refs) into one source. */
function mergeAdjacent(picked: readonly Picked[]): MergedChunk[] {
  const byDoc = new Map<string, Picked[]>()
  for (const item of picked) {
    const list = byDoc.get(item.chunk.docId)
    if (list) list.push(item)
    else byDoc.set(item.chunk.docId, [item])
  }

  const merged: MergedChunk[] = []
  for (const list of byDoc.values()) {
    const sorted = [...list].sort((a, b) => a.chunk.ref - b.chunk.ref)
    let current: MergedChunk | null = null
    for (const item of sorted) {
      const { chunk, text } = item
      if (
        current &&
        current.lastRef + 1 === chunk.ref &&
        current.text.length + 1 + text.length <= MERGED_CHUNK_TEXT_MAX
      ) {
        current.text = `${current.text}\n${text}`
        current.lastRef = chunk.ref
        current.locator = mergeLocator(current.locator, chunk.locator)
        current.rank = Math.min(current.rank, item.rank)
        continue
      }
      current = {
        docId: chunk.docId,
        docName: chunk.docName,
        text,
        rank: item.rank,
        lastRef: chunk.ref,
      }
      if (chunk.locator !== undefined) current.locator = chunk.locator
      merged.push(current)
    }
  }
  return merged.sort((a, b) => a.rank - b.rank)
}

/**
 * Deterministic seed docs for tokenless / doc-only turns: latest attachments,
 * then this thread's pinned and attached docs, then docs linked to this
 * thread. Shared folder docs and other chats' docs are never seeded: a
 * greeting or doc-only turn must not pull in an unrelated chapter's material.
 */
function resolveSeedDocs(
  docs: readonly StudyDoc[],
  seedDocIds: readonly string[],
  pinnedDocIds: readonly string[],
  scopeDocIds: readonly string[],
  threadId: string,
): StudyDoc[] {
  const byId = new Map(docs.map((doc) => [doc.id, doc]))
  const ordered: StudyDoc[] = []
  const seen = new Set<string>()
  const add = (id: string): void => {
    if (seen.has(id)) return
    const doc = byId.get(id)
    if (!doc) return
    seen.add(id)
    ordered.push(doc)
  }

  for (const id of seedDocIds) add(id)
  for (const id of pinnedDocIds) add(id)
  for (const id of scopeDocIds) add(id)
  for (const doc of docs) {
    if (doc.threadId === threadId) add(doc.id)
  }
  return ordered
}

/**
 * Tokenless / doc-only turns: return leading chunks of this thread's own docs
 * round-robin, bounded by the token budget, merged as usual.
 */
async function seedFromDocs(
  docs: readonly StudyDoc[],
  seedDocIds: readonly string[],
  pinnedDocIds: readonly string[],
  scopeDocIds: readonly string[],
  threadId: string,
  budget: number,
): Promise<ContextChunk[]> {
  const seedDocs = resolveSeedDocs(docs, seedDocIds, pinnedDocIds, scopeDocIds, threadId)
  if (seedDocs.length === 0) return []

  const chunks = await db.chunks
    .where('docId')
    .anyOf(seedDocs.map((doc) => doc.id))
    .toArray()
  const docById = new Map(seedDocs.map((doc) => [doc.id, doc]))
  const perDoc = new Map<string, IndexedChunk[]>()
  for (const doc of seedDocs) perDoc.set(doc.id, [])
  for (const chunk of chunks) {
    if (chunk.text.trim().length === 0) continue
    const doc = docById.get(chunk.docId)
    if (!doc) continue
    const item: IndexedChunk = {
      id: chunk.id,
      docId: chunk.docId,
      ref: chunk.ref,
      text: chunk.text.slice(0, MERGED_CHUNK_TEXT_MAX),
      docName: doc.name,
    }
    if (chunk.locator !== undefined) item.locator = chunk.locator
    perDoc.get(doc.id)?.push(item)
  }

  let maxChunks = 0
  for (const list of perDoc.values()) {
    list.sort((a, b) => a.ref - b.ref)
    if (list.length > maxChunks) maxChunks = list.length
  }

  const picked: Picked[] = []
  let used = 0
  let rank = 0
  outer: for (let index = 0; index < maxChunks; index += 1) {
    for (const doc of seedDocs) {
      if (picked.length >= CONTEXT_MAX_CHUNKS) break outer
      const chunk = perDoc.get(doc.id)?.[index]
      if (!chunk) continue
      const remaining = budget - used
      if (remaining < MIN_PARTIAL_CHUNK_TOKENS) break outer
      const fullCost = chunkCost(REF_PLACEHOLDER, chunk.docName, chunk.locator, chunk.text)
      if (fullCost <= remaining) {
        picked.push({ chunk, text: chunk.text, rank })
        used += fullCost
        rank += 1
        continue
      }
      const trimmed = truncateTextForBudget(
        REF_PLACEHOLDER,
        chunk.docName,
        chunk.locator,
        chunk.text,
        remaining,
      )
      if (!trimmed) break outer
      const cost = chunkCost(REF_PLACEHOLDER, chunk.docName, chunk.locator, trimmed)
      if (cost > remaining) break outer
      picked.push({ chunk, text: trimmed, rank })
      used += cost
      rank += 1
      break outer
    }
  }

  if (picked.length === 0) return []
  return toContextChunks(mergeAdjacent(picked), budget)
}

/** True when the query has at least one content token after stopword filtering. */
export function hasSearchTokens(query: string): boolean {
  return tokenizeQuery(query).length > 0
}

function toContextChunks(merged: readonly MergedChunk[], budget: number): ContextChunk[] {
  const chunks: ContextChunk[] = []
  let used = 0

  for (const item of merged) {
    if (chunks.length >= CONTEXT_MAX_CHUNKS) break
    const ref = `S${chunks.length + 1}`
    let text = item.text
    let cost = chunkCost(ref, item.docName, item.locator, text)
    if (cost > budget - used) {
      const trimmed = truncateTextForBudget(
        ref,
        item.docName,
        item.locator,
        item.text,
        budget - used,
      )
      if (!trimmed) break
      text = trimmed
      cost = chunkCost(ref, item.docName, item.locator, text)
      if (cost > budget - used) break
    }
    const chunk: ContextChunk = { ref, docName: item.docName, text }
    if (item.locator) chunk.locator = item.locator
    chunks.push(chunk)
    used += cost
  }
  return chunks
}

export async function searchStudyMaterial(
  input: SearchStudyMaterialInput,
): Promise<ContextChunk[]> {
  const budget = Math.floor(input.tokenBudget)
  if (budget <= 0) return []
  const tokens = tokenizeQuery(input.query)

  try {
    const scopeDocIds = input.scopeDocIds ?? []
    if (tokens.length === 0) {
      const docs = await loadScopeDocs(
        input.threadId,
        input.notebookId,
        input.pinnedDocIds,
        scopeDocIds,
      )
      if (docs.length === 0) return []
      return await seedFromDocs(
        docs,
        input.seedDocIds ?? [],
        input.pinnedDocIds,
        scopeDocIds,
        input.threadId,
        budget,
      )
    }

    const scope = await loadScopeIndex(
      input.threadId,
      input.notebookId,
      input.pinnedDocIds,
      scopeDocIds,
    )
    if (!scope) return []

    const rawResults = scope.index.search(tokens.join(' '), { fuzzy: 0.2, prefix: true })
    if (rawResults.length === 0) return []

    const pinned = new Set(input.pinnedDocIds)
    const ranked: { chunk: IndexedChunk; score: number }[] = []
    for (const result of rawResults) {
      const chunk = scope.chunkById.get(String(result.id))
      if (!chunk) continue
      const score = pinned.has(chunk.docId) ? result.score * PINNED_BOOST : result.score
      ranked.push({ chunk, score })
    }
    ranked.sort((a, b) => b.score - a.score)
    if (ranked.length === 0) return []

    const topScore = ranked[0]?.score ?? 0
    if (!(topScore > 0)) return []
    const relevant = ranked.filter((item) => item.score >= topScore * RELATIVE_SCORE_CUTOFF)

    // Max 60% of the budget from one doc unless only one doc is relevant (§7).
    const relevantDocs = new Set(relevant.map((item) => item.chunk.docId))
    const docCap =
      relevantDocs.size > 1 ? Math.floor(budget * SINGLE_DOC_BUDGET_SHARE) : budget

    const picked: Picked[] = []
    const docTokens = new Map<string, number>()
    let used = 0

    for (let rank = 0; rank < relevant.length; rank += 1) {
      if (picked.length >= CONTEXT_MAX_CHUNKS) break
      const entry = relevant[rank]
      if (!entry) continue
      const { chunk } = entry
      if (chunk.text.trim().length === 0) continue
      const remainingBudget = budget - used
      if (remainingBudget < MIN_PARTIAL_CHUNK_TOKENS) break
      const docUsed = docTokens.get(chunk.docId) ?? 0
      const remainingDoc = docCap - docUsed
      if (remainingDoc < MIN_PARTIAL_CHUNK_TOKENS) continue

      const fullCost = chunkCost(REF_PLACEHOLDER, chunk.docName, chunk.locator, chunk.text)
      if (fullCost <= remainingBudget && fullCost <= remainingDoc) {
        picked.push({ chunk, text: chunk.text, rank })
        used += fullCost
        docTokens.set(chunk.docId, docUsed + fullCost)
        continue
      }

      // Keep a truncated chunk that fits the tighter of (overall budget, doc cap).
      const allowed = Math.min(remainingBudget, remainingDoc)
      if (allowed < MIN_PARTIAL_CHUNK_TOKENS) continue
      const text = truncateTextForBudget(
        REF_PLACEHOLDER,
        chunk.docName,
        chunk.locator,
        chunk.text,
        allowed,
      )
      if (!text) continue
      const cost = chunkCost(REF_PLACEHOLDER, chunk.docName, chunk.locator, text)
      if (cost > remainingBudget || cost > remainingDoc) continue
      picked.push({ chunk, text, rank })
      used += cost
      docTokens.set(chunk.docId, docUsed + cost)
    }

    if (picked.length === 0) return []
    return toContextChunks(mergeAdjacent(picked), budget)
  } catch {
    return []
  }
}

/** True when any study doc is in scope for this thread (even if nothing matched). */
export async function hasStudyDocsInScope(
  input: Pick<
    SearchStudyMaterialInput,
    'threadId' | 'notebookId' | 'pinnedDocIds' | 'scopeDocIds'
  >,
): Promise<boolean> {
  try {
    const docs = await loadScopeDocs(
      input.threadId,
      input.notebookId,
      input.pinnedDocIds,
      input.scopeDocIds ?? [],
    )
    return docs.length > 0
  } catch {
    return false
  }
}
