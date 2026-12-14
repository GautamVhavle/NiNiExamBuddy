// src/lib/repos/messages.ts — per-thread message persistence with stable seq order.
import type { Feedback, NiniMetadata, NiniUIMessage } from '@shared/types'
import { db, persist, withStorage } from '@/lib/db'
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
