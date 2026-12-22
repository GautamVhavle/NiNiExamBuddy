// src/features/study/attachment-scope.ts, attachment scope helpers shared by
// chat turns, chat quizzes and studio requests: every doc attached in this
// thread stays in retrieval scope for the thread, while the last three user
// turns get the ×2 pinned boost (docs/ai-engineering.md §7).
import type { NiniUIMessage } from '@shared/types'

export function attachmentDocIds(message: NiniUIMessage): string[] {
  const ids: string[] = []
  const seen = new Set<string>()
  for (const attachment of message.metadata?.attachments ?? []) {
    if (seen.has(attachment.docId)) continue
    seen.add(attachment.docId)
    ids.push(attachment.docId)
  }
  return ids
}

/** Docs attached in the last 3 user turns → ×2 boost. */
export function collectPinnedDocIds(messages: readonly NiniUIMessage[]): string[] {
  const ids: string[] = []
  const seen = new Set<string>()
  let usersSeen = 0
  for (let index = messages.length - 1; index >= 0 && usersSeen < 3; index -= 1) {
    const message = messages[index]
    if (!message || message.role !== 'user') continue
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
 * Every doc referenced by an attachment on any user message of this thread.
 * Attached docs stay in retrieval scope for the whole thread, even after the
 * ×2 boost window and even when the doc is linked to another thread/notebook.
 */
export function collectAttachedDocIds(messages: readonly NiniUIMessage[]): string[] {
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

/** Docs attached on the newest user turn (seed docs for tokenless / doc-only turns). */
export function latestAttachmentDocIds(messages: readonly NiniUIMessage[]): string[] {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (message?.role === 'user') return attachmentDocIds(message)
  }
  return []
}
