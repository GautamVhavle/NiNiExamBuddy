// src/features/learnings/trigger.ts, decides when a chat turn may ask for one
// occasional self-learning probe (docs/ai-engineering §6.6). Pure eligibility
// is combined with a per-thread turn pace and an app-wide cooldown, so NiNi
// never interrogates the learner and never asks on every turn. The server
// model can still decline by returning null.
import { LIMITS } from '@shared/limits'
import type { NiniUIMessage } from '@shared/types'
import { scopedKey } from '@/lib/user-scope'
import { getThread, updateThread } from '@/lib/repos/threads'

export const LEARN_PROBE_COOLDOWN_KEY = 'nini:learn-probe-cooldown'
const FIRST_PROBE_MIN_TURN = 3
const FEEDBACK_MIN_GAP = 2
const CHANCE_PERCENT = 45

type LearnProbeThreadPace = {
  learnProbeTurn?: number
  learnProbeCount?: number
}

export type ShouldWantLearnProbeInput = {
  enabled: boolean
  userTurns: number
  messages: readonly NiniUIMessage[]
  thread?: LearnProbeThreadPace | null
  /** Stable thread id used for the deterministic per-turn chance. */
  threadId: string
  now?: number
}

function isMarkerOnly(message: NiniUIMessage): boolean {
  return (
    message.parts.length > 0 &&
    message.parts.every((part) => part.type === 'data-marker')
  )
}

function countUserMessages(messages: readonly NiniUIMessage[]): number {
  let count = 0
  for (const message of messages) {
    if (message.role === 'user') count += 1
  }
  return count
}

/** Assistant reply right before the newest user message, skipping markers. */
function previousAssistantMessage(messages: readonly NiniUIMessage[]): NiniUIMessage | null {
  let lastUserIndex = -1
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index]?.role === 'user') {
      lastUserIndex = index
      break
    }
  }
  for (let index = lastUserIndex - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (!message || message.role !== 'assistant' || isMarkerOnly(message)) continue
    return message
  }
  return null
}

/** Deterministic 0..99 chance for a thread turn (FNV-1a), stable across rebuilds. */
export function learnProbeChance(threadId: string, turn: number): number {
  const input = `${threadId}:${turn}`
  let hash = 0x811c9dc5
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0) % 100
}

export function readLearnProbeCooldown(now: number = Date.now()): boolean {
  try {
    const raw = window.localStorage.getItem(scopedKey(LEARN_PROBE_COOLDOWN_KEY))
    if (!raw) return false
    const stamp = Number(raw)
    if (!Number.isFinite(stamp)) return false
    return now - stamp < LIMITS.learn.cooldownMs
  } catch {
    return false
  }
}

function writeLearnProbeCooldown(now: number = Date.now()): void {
  try {
    window.localStorage.setItem(scopedKey(LEARN_PROBE_COOLDOWN_KEY), String(now))
  } catch {
    // Storage blocked: the thread pace still prevents rapid repeats.
  }
}

/**
 * True when this request may ask the server for one self-learning probe.
 * - never when disabled or paused by the app-wide cooldown
 * - never before the 3rd user turn, never on consecutive turns
 * - a fresh thread gets its first probe from turn 3 onward on a 45% seeded
 *   chance, or immediately after a feedback stamp
 * - after a probe, the next one needs a 2-turn gap (feedback stamp) or a
 *   4-turn gap plus a 45% seeded chance, and at most 4 probes per chat
 */
export function shouldWantLearnProbe(input: ShouldWantLearnProbeInput): boolean {
  if (!input.enabled) return false
  const upcomingTurn = Math.max(input.userTurns, countUserMessages(input.messages))
  if (upcomingTurn < 2) return false

  const previous = previousAssistantMessage(input.messages)
  if (previous?.metadata?.interrupted === true) return false

  const count = input.thread?.learnProbeCount ?? 0
  if (count >= LIMITS.learn.maxProbesPerThread) return false
  const last = input.thread?.learnProbeTurn ?? 0
  const gap = upcomingTurn - last
  const feedbackSignal = previous?.metadata?.feedback !== undefined

  const now = input.now ?? Date.now()
  if (typeof window !== 'undefined' && readLearnProbeCooldown(now)) return false

  if (count === 0) {
    if (upcomingTurn < FIRST_PROBE_MIN_TURN) return false
    return (
      feedbackSignal ||
      learnProbeChance(input.threadId, upcomingTurn) < CHANCE_PERCENT
    )
  }

  if (gap < FEEDBACK_MIN_GAP) return false
  if (feedbackSignal) return true
  if (gap < LIMITS.learn.probeGapTurns) return false
  return learnProbeChance(input.threadId, upcomingTurn) < CHANCE_PERCENT
}

/**
 * Records that a probe was actually shown: bumps the thread pace and starts
 * the app-wide cooldown. Called from ChatView when `data-learnProbe` arrives.
 */
export async function markLearnProbeShown(threadId: string, turn: number): Promise<void> {
  writeLearnProbeCooldown()
  try {
    const thread = await getThread(threadId)
    if (!thread) return
    const currentTurn = thread.learnProbeTurn ?? 0
    const currentCount = thread.learnProbeCount ?? 0
    if (turn <= currentTurn && currentCount > 0) return
    await updateThread(threadId, {
      learnProbeTurn: Math.max(currentTurn, turn),
      learnProbeCount: currentCount + 1,
    })
  } catch {
    // Pacing is best effort; a probe already shown must not fail the reply.
  }
}

/** Test helper: clears the app-wide cooldown key. */
export function clearLearnProbeCooldown(): void {
  try {
    window.localStorage.removeItem(scopedKey(LEARN_PROBE_COOLDOWN_KEY))
  } catch {
    // Ignore blocked storage.
  }
}

export { FIRST_PROBE_MIN_TURN }
