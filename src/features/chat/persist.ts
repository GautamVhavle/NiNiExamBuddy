// src/features/chat/persist.ts — Dexie persistence helpers for one chat turn.
// The user message is saved at send time; the finished turn (including partial
// assistant text on Stop / error / thread switch) is saved from `onFinish`.
import type { NiniMetadata, NiniUIMessage } from '@shared/types'
import { saveMessages } from '@/lib/repos/messages'
import { updateThread } from '@/lib/repos/threads'

export function countUserTurns(messages: readonly NiniUIMessage[]): number {
  let count = 0
  for (const message of messages) {
    if (message.role === 'user') count += 1
  }
  return count
}

function withCreatedAt(message: NiniUIMessage): NiniMetadata {
  const metadata: NiniMetadata = message.metadata ? { ...message.metadata } : { createdAt: Date.now() }
  if (metadata.createdAt === undefined) metadata.createdAt = Date.now()
  return metadata
}

/** Returns a copy of `message` with `metadata.interrupted = true` (Review Focus 3). */
export function markInterrupted(message: NiniUIMessage): NiniUIMessage {
  const metadata: NiniMetadata = { ...withCreatedAt(message), interrupted: true }
  return { ...message, metadata }
}

/** Saves the messages sent so far (user message included) and bumps `updatedAt`. */
export async function persistUserSend(
  threadId: string,
  messages: NiniUIMessage[],
): Promise<void> {
  await saveMessages(threadId, messages)
  await updateThread(threadId, { updatedAt: Date.now() })
}

export type PersistTurnFinishInput = {
  threadId: string
  /** Full history from `onFinish.messages`. */
  messages: NiniUIMessage[]
  /** The assistant message from `onFinish.message`. */
  message: NiniUIMessage
  isAbort: boolean
  isError: boolean
}

export type TurnOutcomeInput = Omit<PersistTurnFinishInput, 'threadId'>

/**
 * Pure turn outcome shared by persistence and live UI: keeps the assistant
 * message (unless it never received any part) and marks it interrupted when
 * the stream was stopped or errored (Review Focus 3).
 */
export function finalizeTurnMessages(input: TurnOutcomeInput): NiniUIMessage[] {
  const interrupted = input.isAbort || input.isError
  const hasAssistant = input.messages.some((message) => message.id === input.message.id)
  const base =
    !hasAssistant && input.message.parts.length > 0
      ? [...input.messages, input.message]
      : input.messages
  return base.map((message) => {
    if (message.id !== input.message.id) return message
    if (interrupted) return markInterrupted(message)
    if (message.metadata?.createdAt === undefined) {
      return { ...message, metadata: withCreatedAt(message) }
    }
    return message
  })
}

/**
 * Persists the whole conversation after a stream ends. Aborted / errored turns
 * keep their partial assistant text and get `metadata.interrupted = true`.
 * Recomputes `userTurns` from the saved rows so retries can't double-count.
 */
export async function persistTurnFinish(input: PersistTurnFinishInput): Promise<void> {
  const nextMessages = finalizeTurnMessages(input)
  await saveMessages(input.threadId, nextMessages)
  await updateThread(input.threadId, {
    updatedAt: Date.now(),
    userTurns: countUserTurns(nextMessages),
  })
}
