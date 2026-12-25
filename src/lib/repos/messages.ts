// src/lib/repos/messages.ts, per-thread message persistence with stable seq order.
import type { ContextSnapshot, Feedback, NiniMetadata, NiniUIMessage } from '@shared/types'
import { db, persist, useLive, withStorage } from '@/lib/db'
import type { StoredMessage } from '@/lib/db'

export type { StoredMessage }

/** Messages in seq order (1-based). Returns [] while storage is unavailable. */
export async function loadMessages(threadId: string): Promise<StoredMessage[]> {
  return withStorage(
    async () => db.messages.where('threadId').equals(threadId).sortBy('seq'),
    [],
  )
}

/**
 * Replaces the stored messages for a thread, assigning seq 1..n in array order.
 * Keeps a previously saved feedback stamp when the incoming copy doesn't carry one.
 */
export async function saveMessages(
  threadId: string,
  messages: NiniUIMessage[],
): Promise<boolean> {
  return persist(async () => {
    await db.transaction('rw', db.messages, async () => {
      const existing = await db.messages.where('threadId').equals(threadId).toArray()
      const savedFeedback = new Map<string, Feedback>()
      for (const row of existing) {
        if (row.metadata?.feedback) savedFeedback.set(row.id, row.metadata.feedback)
      }
      await db.messages.where('threadId').equals(threadId).delete()
      if (messages.length === 0) return
      const stored = messages.map((message, index): StoredMessage => {
        const feedback = message.metadata?.feedback ?? savedFeedback.get(message.id)
        const seq = index + 1
        if (!feedback) return { ...message, threadId, seq }
        const metadata: NiniMetadata = {
          ...message.metadata,
          createdAt: message.metadata?.createdAt ?? Date.now(),
          feedback,
        }
        return { ...message, metadata, threadId, seq }
      })
      await db.messages.bulkPut(stored)
    })
  })
}

/**
 * Inserts or updates one message without rewriting the rest of the thread.
 * Keeps the row's existing seq, or appends it after the current last message.
 */
export async function upsertMessage(
  threadId: string,
  message: NiniUIMessage,
): Promise<boolean> {
  return persist(async () => {
    await db.transaction('rw', db.messages, async () => {
      const existing = await db.messages.get(message.id)
      let seq: number
      if (existing !== undefined && existing.threadId === threadId) {
        seq = existing.seq
      } else {
        const rows = await db.messages.where('threadId').equals(threadId).toArray()
        let maxSeq = 0
        for (const row of rows) {
          if (row.seq > maxSeq) maxSeq = row.seq
        }
        seq = maxSeq + 1
      }
      const savedFeedback = existing?.metadata?.feedback
      const metadata: NiniMetadata | undefined = message.metadata
        ? { ...message.metadata }
        : undefined
      if (metadata !== undefined) {
        if (metadata.createdAt === undefined) metadata.createdAt = Date.now()
        if (savedFeedback && metadata.feedback === undefined) metadata.feedback = savedFeedback
      }
      const row: StoredMessage = metadata
        ? { ...message, metadata, threadId, seq }
        : { ...message, threadId, seq }
      await db.messages.put(row)
    })
  })
}

/**
 * Best-effort synchronous IndexedDB write for `pagehide` / `visibilitychange`
 * flushes. Uses the already-open Dexie connection so the transaction starts
 * before the page unloads (async Dexie scheduling is too late on unload).
 */
export function putMessageSync(
  threadId: string,
  message: NiniUIMessage,
  seq: number,
): boolean {
  try {
    const backend = db.backendDB()
    const transaction = backend.transaction('messages', 'readwrite')
    transaction.objectStore('messages').put({ ...message, threadId, seq })
    transaction.commit()
    return true
  } catch {
    return false
  }
}

export type LastAssistantContext = {
  /** Provider-reported input tokens of the newest reply that reported usage. */
  inputTokens: number
  cacheReadTokens?: number
  cacheWriteTokens?: number
  /** Server-built Dimaag snapshot for the same reply, when present. */
  contextSnapshot?: ContextSnapshot
}

const EMPTY_LAST_CONTEXT: LastAssistantContext = { inputTokens: 0 }

function readLastAssistantContext(rows: readonly StoredMessage[]): LastAssistantContext {
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const row = rows[index]
    if (!row || row.role !== 'assistant') continue
    const usage = row.metadata?.usage
    const input = usage?.inputTokens
    const hasUsage = typeof input === 'number' && Number.isFinite(input) && input > 0
    const snapshot = row.metadata?.contextSnapshot
    if (!hasUsage && !snapshot) continue
    const cacheRead =
      typeof usage?.cacheReadTokens === 'number' && Number.isFinite(usage.cacheReadTokens)
        ? Math.max(0, usage.cacheReadTokens)
        : undefined
    const cacheWrite =
      typeof usage?.cacheWriteTokens === 'number' && Number.isFinite(usage.cacheWriteTokens)
        ? Math.max(0, usage.cacheWriteTokens)
        : undefined
    return {
      inputTokens: hasUsage ? input : 0,
      ...(cacheRead !== undefined ? { cacheReadTokens: cacheRead } : {}),
      ...(cacheWrite !== undefined ? { cacheWriteTokens: cacheWrite } : {}),
      ...(snapshot ? { contextSnapshot: snapshot } : {}),
    }
  }
  return EMPTY_LAST_CONTEXT
}

/**
 * Live Dimaag data from the most recent assistant reply: provider input/cache
 * usage plus the persisted context snapshot (docs/ai-elements.md §4.8).
 */
export function useLastAssistantContext(
  threadId: string | null | undefined,
): LastAssistantContext {
  return useLive(
    async () => {
      if (!threadId) return EMPTY_LAST_CONTEXT
      const rows = await db.messages.where('threadId').equals(threadId).sortBy('seq')
      return readLastAssistantContext(rows)
    },
    [threadId],
    EMPTY_LAST_CONTEXT,
  )
}

/** Updates metadata.feedback on one stored message; pass undefined to clear it. */
export async function setFeedback(
  messageId: string,
  feedback: Feedback | undefined,
): Promise<boolean> {
  return withStorage(async () => {
    return db.transaction('rw', db.messages, async (): Promise<boolean> => {
      const existing = await db.messages.get(messageId)
      if (!existing) return false
      const metadata: NiniMetadata = {
        ...existing.metadata,
        createdAt: existing.metadata?.createdAt ?? Date.now(),
      }
      if (feedback) metadata.feedback = feedback
      else delete metadata.feedback
      await db.messages.put({ ...existing, metadata })
      return true
    })
  }, false)
}
