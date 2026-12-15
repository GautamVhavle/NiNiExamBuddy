// src/features/chat/persist.ts — Dexie persistence helpers for one chat turn.
// The user message and an interrupted placeholder assistant row are saved at
// send time; throttled checkpoints keep the in-flight reply's partial text in
// Dexie; the finished turn (including partial assistant text on Stop / error /
// thread switch) is saved from `onFinish`.
import { nanoid } from 'nanoid'
import type { NiniDataParts, NiniMetadata, NiniUIMessage } from '@shared/types'
import { saveMessages, upsertMessage } from '@/lib/repos/messages'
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

/**
 * Client-only thread marker row (docs/ai-elements.md §4.9): a lightweight
 * assistant-less message whose only part is `data-marker`. `buildChatRequest`
 * drops it from requests; MessageList renders it as a Checkpoint separator.
 */
export function createMarkerMessage(
  kind: NiniDataParts['marker']['kind'],
  text: string,
  createdAt: number = Date.now(),
): NiniUIMessage {
  return {
    id: nanoid(),
    role: 'assistant',
    parts: [{ type: 'data-marker', data: { kind, text } }],
    metadata: { createdAt },
  }
}

/** Empty assistant row for a turn that hasn't streamed anything yet. */
export function createInterruptedPlaceholder(
  id: string,
  createdAt: number = Date.now(),
): NiniUIMessage {
  return {
    id,
    role: 'assistant',
    parts: [],
    metadata: { createdAt, interrupted: true },
  }
}

export type PersistTurnStartInput = {
  threadId: string
  /** Full history including the new user message, without the assistant reply. */
  messages: NiniUIMessage[]
  /** Interrupted placeholder assistant row appended as the last message. */
  assistant: NiniUIMessage
}

/**
 * Saves the user message together with an interrupted placeholder for the
 * in-flight assistant reply, so a reload before the first chunk still shows a
 * retryable turn (Review Focus 3) instead of a dangling user message.
 */
export async function persistTurnStart(input: PersistTurnStartInput): Promise<void> {
  const stored = [...input.messages, input.assistant]
  await saveMessages(input.threadId, stored)
  await updateThread(input.threadId, {
    updatedAt: Date.now(),
    userTurns: countUserTurns(stored),
  })
}

export type CheckpointInput = {
  placeholderId: string
  createdAt: number
  /** Live in-flight assistant message from useChat (partial parts), if any. */
  assistant?: NiniUIMessage
}

/**
 * Builds the interrupted checkpoint row for the in-flight assistant message:
 * keeps the partial parts and metadata under the stable placeholder id so
 * every checkpoint updates one row and never reorders the conversation.
 */
export function buildInterruptedCheckpoint(input: CheckpointInput): NiniUIMessage {
  const base = input.assistant
  const metadata: NiniMetadata = {
    ...(base?.metadata ?? {}),
    createdAt: base?.metadata?.createdAt ?? input.createdAt,
    interrupted: true,
  }
  return {
    id: input.placeholderId,
    role: 'assistant',
    parts: base?.parts ?? [],
    metadata,
  }
}

/** Single-row upsert of the in-flight assistant message (throttled by the caller). */
export async function persistCheckpoint(
  threadId: string,
  message: NiniUIMessage,
): Promise<void> {
  await upsertMessage(threadId, message)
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
 * message (always on abort/error, even with empty parts) and marks it
 * interrupted when the stream was stopped or errored (Review Focus 3).
 * A normal completion clears any interrupted flag from an earlier snapshot.
 */
export function finalizeTurnMessages(input: TurnOutcomeInput): NiniUIMessage[] {
  const interrupted = input.isAbort || input.isError
  const hasAssistant = input.messages.some((message) => message.id === input.message.id)
  const includeAssistant = hasAssistant || input.message.parts.length > 0 || interrupted
  const base =
    !hasAssistant && includeAssistant ? [...input.messages, input.message] : input.messages
  return base.map((message) => {
    if (message.id !== input.message.id) return message
    if (interrupted) return markInterrupted(message)
    if (message.metadata?.interrupted === true) {
      const clean: NiniMetadata = { ...withCreatedAt(message) }
      delete clean.interrupted
      return { ...message, metadata: clean }
    }
    if (message.metadata?.createdAt === undefined) {
      return { ...message, metadata: withCreatedAt(message) }
    }
    return message
  })
}

/**
 * Persists the whole conversation after a stream ends. Aborted / errored turns
 * keep their partial assistant text (or an empty placeholder) and get
 * `metadata.interrupted = true`. Recomputes `userTurns` from the saved rows so
 * retries can't double-count.
 */
export async function persistTurnFinish(input: PersistTurnFinishInput): Promise<void> {
  const nextMessages = finalizeTurnMessages(input)
  await saveMessages(input.threadId, nextMessages)
  await updateThread(input.threadId, {
    updatedAt: Date.now(),
    userTurns: countUserTurns(nextMessages),
  })
}
