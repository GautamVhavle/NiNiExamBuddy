// src/lib/repos/learnings.ts, scoped self-learning notes (docs/ai-engineering §6.6):
// chat, folder or everywhere teaching preferences answered through an occasional
// probe or added in Settings › Self-learning.
import { LIMITS } from '@shared/limits'
import { isDeniedMemoryText } from '@shared/memory-safety'
import type { LearnNote, LearnScope, LearnSource, MemoryKind } from '@shared/types'
import { nanoid } from 'nanoid'
import { db, persist, useLive, withStorage } from '@/lib/db'

export type { LearnNote, LearnScope, LearnSource, MemoryKind }

export type LearnNoteInput = {
  id?: string
  text: string
  kind?: MemoryKind
  scope: LearnScope
  scopeId?: string
  source?: LearnSource
  pinned?: boolean
}

const LEARN_KINDS: readonly MemoryKind[] = [
  'preference',
  'struggle',
  'strength',
  'goal',
  'interest',
  'fact',
]

const LEARN_SCOPES: readonly LearnScope[] = ['global', 'folder', 'thread']
const LEARN_SOURCES: readonly LearnSource[] = ['probe', 'user']

const sortLearnNotes = (a: LearnNote, b: LearnNote): number =>
  Number(b.pinned) - Number(a.pinned) ||
  b.updatedAt - a.updatedAt ||
  a.id.localeCompare(b.id)

/** Trim, collapse whitespace and cap at `LIMITS.learn.text` (140 chars). */
export function normalizeLearnText(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, LIMITS.learn.text)
}

function textKey(text: string): string {
  return normalizeLearnText(text).toLowerCase()
}

function sameScope(
  a: Pick<LearnNote, 'scope' | 'scopeId'>,
  b: Pick<LearnNote, 'scope' | 'scopeId'>,
): boolean {
  return a.scope === b.scope && (a.scopeId ?? '') === (b.scopeId ?? '')
}

function normalizeScope(
  scope: LearnScope,
  scopeId: string | undefined,
): { scope: LearnScope; scopeId?: string } | null {
  const cleanId = scopeId?.trim().slice(0, 128)
  if (!LEARN_SCOPES.includes(scope)) return null
  if (scope === 'global') return { scope }
  if (!cleanId) return null
  return { scope, scopeId: cleanId }
}

function recencyOf(item: LearnNote): number {
  return item.lastUsedAt ?? item.updatedAt
}

/** Oldest unpinned note by `lastUsedAt ?? updatedAt`. */
function evictionCandidate(items: Map<string, LearnNote>): LearnNote | null {
  let candidate: LearnNote | null = null
  for (const item of items.values()) {
    if (item.pinned) continue
    if (candidate === null || recencyOf(item) < recencyOf(candidate)) candidate = item
  }
  return candidate
}

export async function listLearnNotes(): Promise<LearnNote[]> {
  return withStorage(async () => (await db.learnNotes.toArray()).sort(sortLearnNotes), [])
}

/** Live notes: pinned first, then newest. */
export function useLearnNotes(): LearnNote[] {
  return useLive(async () => (await db.learnNotes.toArray()).sort(sortLearnNotes), [], [])
}

/**
 * Adds one self-learning note. Returns null for empty, denied or all-pinned-full
 * notes. An existing note with the same normalized text in the same scope is
 * returned unchanged so repeated probes never duplicate a note.
 */
export async function addLearnNote(input: LearnNoteInput): Promise<LearnNote | null> {
  const text = normalizeLearnText(input.text)
  if (text.length === 0 || isDeniedMemoryText(text)) return null
  const scope = normalizeScope(input.scope, input.scopeId)
  if (!scope) return null

  const kind: MemoryKind =
    input.kind && LEARN_KINDS.includes(input.kind) ? input.kind : 'preference'
  const source: LearnSource =
    input.source && LEARN_SOURCES.includes(input.source) ? input.source : 'user'

  return withStorage<LearnNote | null>(async () => {
    return db.transaction('rw', db.learnNotes, async (): Promise<LearnNote | null> => {
      const all = await db.learnNotes.toArray()
      const items = new Map(all.map((item) => [item.id, item]))
      const key = textKey(text)
      for (const item of items.values()) {
        if (sameScope(item, scope) && textKey(item.text) === key) return item
      }

      while (items.size >= LIMITS.learn.maxItems) {
        const victim = evictionCandidate(items)
        if (!victim) return null
        await db.learnNotes.delete(victim.id)
        items.delete(victim.id)
      }

      const now = Date.now()
      const note: LearnNote = {
        id: input.id ?? nanoid(),
        text,
        kind,
        scope: scope.scope,
        ...(scope.scopeId ? { scopeId: scope.scopeId } : {}),
        source,
        pinned: input.pinned ?? false,
        createdAt: now,
        updatedAt: now,
      }
      await db.learnNotes.put(note)
      return note
    })
  }, null)
}

export async function updateLearnNote(
  id: string,
  patch: Partial<Pick<LearnNote, 'text' | 'kind' | 'pinned'>>,
): Promise<LearnNote | null> {
  return withStorage<LearnNote | null>(async () => {
    return db.transaction('rw', db.learnNotes, async (): Promise<LearnNote | null> => {
      const existing = await db.learnNotes.get(id)
      if (!existing) return null
      let text = existing.text
      if (patch.text !== undefined) {
        const nextText = normalizeLearnText(patch.text)
        if (nextText.length === 0 || isDeniedMemoryText(nextText)) return null
        text = nextText
      }
      const kind =
        patch.kind && LEARN_KINDS.includes(patch.kind) ? patch.kind : existing.kind
      const next: LearnNote = {
        ...existing,
        text,
        kind,
        pinned: patch.pinned ?? existing.pinned,
        updatedAt: Date.now(),
      }
      await db.learnNotes.put(next)
      return next
    })
  }, null)
}

export async function removeLearnNote(id: string): Promise<boolean> {
  return withStorage(async () => {
    return db.transaction('rw', db.learnNotes, async (): Promise<boolean> => {
      const existing = await db.learnNotes.get(id)
      if (!existing) return false
      await db.learnNotes.delete(id)
      return true
    })
  }, false)
}

/** Clears every self-learning note (Settings › Self-learning › wipe all). */
export async function deleteAllLearnNotes(): Promise<number | null> {
  return withStorage<number | null>(async () => {
    return db.transaction('rw', db.learnNotes, async (): Promise<number> => {
      const count = await db.learnNotes.count()
      await db.learnNotes.clear()
      return count
    })
  }, null)
}

/** Touch `lastUsedAt` for notes sent in a chat request (ranking signal). Never throws. */
export async function touchLearnNotes(ids: string[]): Promise<void> {
  if (ids.length === 0) return
  const now = Date.now()
  await persist(() =>
    db.transaction('rw', db.learnNotes, async () => {
      await db.learnNotes.where('id').anyOf(ids).modify({ lastUsedAt: now })
    }),
  )
}
