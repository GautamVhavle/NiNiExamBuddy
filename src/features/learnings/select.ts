// src/features/learnings/select.ts, picks the scoped self-learning notes sent
// with one chat request (docs/ai-engineering §4, §6.6): global + current folder
// + current chat notes, deduped (most specific wins), ranked by pin, query
// overlap, recency and specificity, then capped per scope and fitted to the
// tier's `selfLearnTokens` budget.
import { LIMITS } from '@shared/limits'
import { estimateTokens } from '@shared/tokens'
import type { LearnNote, LearnScope, SelfLearnNote, SelfLearnPayload } from '@shared/types'
import { keywordOverlap, memoryKeywords } from '@/features/memory/select'
import { listLearnNotes, touchLearnNotes } from '@/lib/repos/learnings'
import { useSettings } from '@/stores/settings'

export type SelectSelfLearnInput = {
  query: string
  threadId: string
  notebookId: string | null
  budget: number
}

const RECENCY_DAYS_MS = 30 * 24 * 60 * 60 * 1000
const KEYWORD_WEIGHT = 0.55
const RECENCY_WEIGHT = 0.25
const PIN_WEIGHT = 10
const SCOPE_SPECIFICITY: Record<LearnScope, number> = {
  thread: 0.12,
  folder: 0.07,
  global: 0.02,
}
const SCOPE_PRIORITY: Record<LearnScope, number> = {
  thread: 0,
  folder: 1,
  global: 2,
}
const SCOPE_CAP: Record<LearnScope, number> = {
  thread: LIMITS.learn.maxThreadNotes,
  folder: LIMITS.learn.maxFolderNotes,
  global: LIMITS.learn.maxGlobalNotes,
}
const SCOPE_LABEL: Record<LearnScope, string> = {
  thread: 'this chat',
  folder: 'this folder',
  global: 'everywhere',
}
const BLOCK_BASE_TOKENS = estimateTokens(
  [
    '<self_learning>',
    'The learner told NiNi directly how they like to learn. Follow these when they fit; the latest message, safety rules and tone rules always win.',
    '</self_learning>',
  ].join('\n'),
)

function recencyOf(item: LearnNote): number {
  return item.lastUsedAt ?? item.updatedAt
}

function recencyScore(item: LearnNote, now: number): number {
  const age = Math.max(0, now - recencyOf(item))
  return Math.max(0, 1 - age / RECENCY_DAYS_MS)
}

function scopeMatches(note: LearnNote, threadId: string, notebookId: string | null): boolean {
  if (note.scope === 'global') return true
  if (note.scope === 'folder') return notebookId !== null && note.scopeId === notebookId
  if (note.scope === 'thread') return note.scopeId === threadId
  return false
}

function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase()
}

/** Rendered line in the prompt block, kept in sync with `buildSelfLearnBlock`. */
export function selfLearnLine(note: Pick<LearnNote, 'scope' | 'kind' | 'text'>): string {
  return `- (${SCOPE_LABEL[note.scope]} · ${note.kind}) ${note.text}`
}

export function selfLearnNoteTokens(note: Pick<LearnNote, 'scope' | 'kind' | 'text'>): number {
  return estimateTokens(selfLearnLine(note))
}

/**
 * Returns the selected self-learning payload for this request, or undefined
 * when disabled or empty. Never throws: storage failures mean an empty payload.
 */
export async function selectSelfLearnPayload({
  query,
  threadId,
  notebookId,
  budget,
}: SelectSelfLearnInput): Promise<SelfLearnPayload | undefined> {
  if (useSettings.getState().selfLearnEnabled === false) return undefined
  const safeBudget = Number.isFinite(budget) ? Math.max(0, budget) : 0
  if (safeBudget <= BLOCK_BASE_TOKENS) return undefined

  let all: LearnNote[]
  try {
    all = await listLearnNotes()
  } catch {
    return undefined
  }

  const candidates = all.filter((note) => scopeMatches(note, threadId, notebookId))
  if (candidates.length === 0) return undefined

  // Dedupe by normalised text, keeping the most specific scope (thread > folder > global).
  const byText = new Map<string, LearnNote>()
  for (const note of candidates) {
    const key = normalizeText(note.text)
    if (key.length === 0) continue
    const existing = byText.get(key)
    if (!existing || SCOPE_PRIORITY[note.scope] < SCOPE_PRIORITY[existing.scope]) {
      byText.set(key, note)
    }
  }

  const now = Date.now()
  const queryKeywords = memoryKeywords(query)
  const ranked = Array.from(byText.values())
    .map((note) => ({
      note,
      score:
        (note.pinned ? PIN_WEIGHT : 0) +
        KEYWORD_WEIGHT * keywordOverlap(queryKeywords, note.text) +
        RECENCY_WEIGHT * recencyScore(note, now) +
        SCOPE_SPECIFICITY[note.scope],
    }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        recencyOf(b.note) - recencyOf(a.note) ||
        a.note.id.localeCompare(b.note.id),
    )

  let usedTokens = BLOCK_BASE_TOKENS
  const counts: Record<LearnScope, number> = { thread: 0, folder: 0, global: 0 }
  const selected: LearnNote[] = []

  for (const { note } of ranked) {
    if (selected.length >= LIMITS.learn.maxPayload) break
    if (counts[note.scope] >= SCOPE_CAP[note.scope]) continue
    const cost = selfLearnNoteTokens(note)
    if (usedTokens + cost > safeBudget) continue
    selected.push(note)
    counts[note.scope] += 1
    usedTokens += cost
  }

  if (selected.length === 0) return undefined

  // Most specific first in the prompt, then pinned.
  selected.sort(
    (a, b) =>
      SCOPE_PRIORITY[a.scope] - SCOPE_PRIORITY[b.scope] ||
      Number(b.pinned) - Number(a.pinned),
  )

  void touchLearnNotes(selected.map((note) => note.id)).catch(() => undefined)

  const notes: SelfLearnNote[] = selected.map((note) => ({
    text: note.text,
    kind: note.kind,
    scope: note.scope,
  }))
  return { notes }
}
