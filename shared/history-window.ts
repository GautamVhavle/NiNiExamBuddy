// shared/history-window.ts, cache-stable history window and compaction planning.
//
// Once the history window fills, the old client dropped one message from the
// front every turn. That made the prompt's history prefix change on every turn
// so the provider KV/prefix cache could only reuse the system prompt.
//
// Policy now:
// 1. Messages up to `threadMemory.upToMessageId` are already summarised in L3
//    and never re-enter the active window.
// 2. While the active history is below the high-water mark (80% tokens or 80%
//    of `windowMaxMessages`), the whole active history is sent append-only.
// 3. At/above the high-water mark, schedule a proactive compaction batch from
//    the oldest turn boundary (~35% of history budget / count) while still
//    sending those messages with this request. After the reply updates
//    `upToMessageId`, the next request drops the compacted batch in one step
//    and starts a fresh append-only prefix.
// 4. If active history cannot fit the window (legacy backlog, huge message),
//    fall back to the existing sliding overflow + compaction thresholds.
import { AUTO_COMPACT_THRESHOLD_PERCENT } from './context-map.ts'
import { LIMITS } from './limits.ts'
import { TIERS } from './tiers.ts'
import { estimateTokens } from './tokens.ts'
import type { NiniUIMessage, ThreadMemory, TierId } from './types.ts'

const IMAGE_TOKENS = 1_000
const COMPACT_MIN_TOKENS = 1_500
const COMPACT_OVERFLOW_SHARE = 0.15
const COMPACT_OVERFLOW_COUNT = 12
const COMPACT_TOKEN_SHARE = 0.5
/** Share of the history allowance compacted per proactive batch. */
export const COMPACT_BATCH_SHARE = 0.35
/** Shared high-water mark for both token and message-count pressure. */
const COUNT_HIGH_WATER_SHARE = AUTO_COMPACT_THRESHOLD_PERCENT / 100

export type HistoryWindowPlan = {
  /** Messages actually sent in the prompt this turn. */
  windowMessages: NiniUIMessage[]
  /** Older turn(s) to merge into the rolling thread memory after the reply. */
  compact: NiniUIMessage[]
}

type HistoryMessage = Pick<NiniUIMessage, 'id' | 'role' | 'parts'>

function isImageMediaType(mediaType: unknown): boolean {
  if (typeof mediaType !== 'string') return false
  const normalized = mediaType.trim().toLowerCase()
  return normalized.startsWith('image/') || normalized === 'image'
}

/** Token estimate for one history message; images count as 1 000 tokens. */
export function historyMessageTokens(message: HistoryMessage): number {
  let tokens = 0
  for (const part of message.parts) {
    if (part.type === 'text') {
      tokens += estimateTokens(part.text)
    } else if (part.type === 'file' && isImageMediaType((part as { mediaType?: unknown }).mediaType)) {
      tokens += IMAGE_TOKENS
    }
  }
  return tokens
}

function totalTokens(messages: readonly HistoryMessage[]): number {
  return messages.reduce((sum, message) => sum + historyMessageTokens(message), 0)
}

/**
 * Step 4: walk backwards until the history budget or `windowMaxMessages`;
 * the newest message, the newest user message and the assistant turn right
 * before it always make the cut. Returns a contiguous suffix of `messages`.
 */
export function selectHistoryWindow(
  messages: readonly NiniUIMessage[],
  tier: TierId,
): NiniUIMessage[] {
  if (messages.length === 0) return []
  const historyBudget = TIERS[tier].budgets.historyTokens
  const lastIndex = messages.length - 1
  let newestUserIndex = -1
  for (let index = lastIndex; index >= 0; index -= 1) {
    if (messages[index].role === 'user') {
      newestUserIndex = index
      break
    }
  }

  const forced = new Set<number>([lastIndex])
  if (newestUserIndex >= 0) {
    forced.add(newestUserIndex)
    const before = newestUserIndex - 1
    if (before >= 0 && messages[before].role === 'assistant') forced.add(before)
  }

  const picked: NiniUIMessage[] = []
  let usedTokens = 0
  for (let index = lastIndex; index >= 0; index -= 1) {
    const message = messages[index]
    if (!message) continue
    const tokens = historyMessageTokens(message)
    if (!forced.has(index)) {
      if (picked.length >= LIMITS.windowMaxMessages) break
      if (usedTokens + tokens > historyBudget) break
    }
    picked.push(message)
    usedTokens += tokens
  }
  return picked.reverse()
}

/**
 * Picks the oldest complete turn prefix for proactive compaction. Returns an
 * empty list until at least one user-facing turn boundary exists before the
 * last two messages (the latest assistant + current user are never compacted).
 */
function selectProactiveBatch(
  active: readonly NiniUIMessage[],
  historyBudget: number,
): NiniUIMessage[] {
  if (active.length <= 2) return []
  const tokenCap = Math.max(
    COMPACT_MIN_TOKENS,
    Math.round(historyBudget * COMPACT_BATCH_SHARE),
  )
  const countCap = Math.max(
    2,
    Math.min(
      LIMITS.compactMaxMessages,
      Math.floor(LIMITS.windowMaxMessages * COMPACT_BATCH_SHARE),
    ),
  )

  let usedTokens = 0
  let bestEnd = 0
  const maxIndex = Math.min(active.length - 2, countCap)
  for (let index = 0; index < maxIndex; index += 1) {
    const message = active[index]
    if (!message) break
    const tokens = historyMessageTokens(message)
    // Always let the first turn through so a single large turn cannot stall
    // compaction forever; later turns must stay within the batch token cap.
    if (bestEnd > 0 && usedTokens + tokens > tokenCap) break
    usedTokens += tokens
    const next = active[index + 1]
    // Safe cut: the next message starts a fresh user turn, so the remaining
    // window starts with a user message (never a dangling assistant reply).
    if (next && next.role === 'user') {
      bestEnd = index + 1
    }
    if (usedTokens > tokenCap) break
  }
  return bestEnd > 0 ? active.slice(0, bestEnd) : []
}

/** Existing overflow compaction: oldest-first prefix within half the history budget. */
function compactOverflowPrefix(
  overflow: readonly NiniUIMessage[],
  historyBudget: number,
): NiniUIMessage[] {
  const tokenCap = COMPACT_TOKEN_SHARE * historyBudget
  const compact: NiniUIMessage[] = []
  let usedTokens = 0
  for (const message of overflow) {
    if (compact.length >= LIMITS.compactMaxMessages) break
    const tokens = historyMessageTokens(message)
    if (compact.length > 0 && usedTokens + tokens > tokenCap) break
    compact.push(message)
    usedTokens += tokens
  }
  return compact
}

/**
 * Plans the history window and optional compaction batch for one request.
 * `allMessages` is the cleaned, image-stripped, middle-truncated transcript.
 */
export function planHistoryWindow(
  allMessages: readonly NiniUIMessage[],
  threadMemory: ThreadMemory | undefined,
  tier: TierId,
): HistoryWindowPlan {
  if (allMessages.length === 0) return { windowMessages: [], compact: [] }
  const historyBudget = TIERS[tier].budgets.historyTokens
  const tokenHighWater = (historyBudget * AUTO_COMPACT_THRESHOLD_PERCENT) / 100
  const countHighWater = Math.max(
    1,
    Math.floor(LIMITS.windowMaxMessages * COUNT_HIGH_WATER_SHARE),
  )

  // 1. Drop messages already summarised into L3. If the anchor no longer exists
  // (rewind/deleted message), treat all messages as uncovered for safety.
  let activeStart = 0
  if (threadMemory) {
    const anchor = allMessages.findIndex((message) => message.id === threadMemory.upToMessageId)
    if (anchor >= 0 && anchor + 1 < allMessages.length) activeStart = anchor + 1
  }
  const active = allMessages.slice(activeStart)
  const activeTokens = totalTokens(active)

  // 2. Append-only fast path: the whole uncovered history fits in the window.
  const windowMessages = selectHistoryWindow(active, tier)
  const windowFirst = windowMessages[0]
  const windowStartInActive = windowFirst
    ? active.findIndex((message) => message.id === windowFirst.id)
    : -1
  const overflow = windowStartInActive > 0 ? active.slice(0, windowStartInActive) : []

  // 3a. Everything fits: schedule proactive batch compaction at the high-water mark.
  if (overflow.length === 0) {
    const tokenHot = activeTokens >= tokenHighWater
    const countHot = active.length >= countHighWater
    if (!tokenHot && !countHot) return { windowMessages, compact: [] }
    return {
      windowMessages,
      compact: selectProactiveBatch(active, historyBudget),
    }
  }

  // 3b. Fallback when active history exceeds the window: keep only the recent
  // suffix and offer the oldest overflow messages for compaction.
  const overflowTokens = totalTokens(overflow)
  const windowTokens = totalTokens(windowMessages)
  const threshold = Math.max(COMPACT_MIN_TOKENS, COMPACT_OVERFLOW_SHARE * historyBudget)
  const windowIsHot =
    windowTokens >= tokenHighWater || windowMessages.length >= LIMITS.windowMaxMessages
  if (overflowTokens <= threshold && overflow.length < COMPACT_OVERFLOW_COUNT && !windowIsHot) {
    return { windowMessages, compact: [] }
  }
  return {
    windowMessages,
    compact: compactOverflowPrefix(overflow, historyBudget),
  }
}
