import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  COMPACT_BATCH_SHARE,
  historyMessageTokens,
  planHistoryWindow,
  selectHistoryWindow,
} from '../history-window.ts'
import type { NiniUIMessage, ThreadMemory } from '../types.ts'

function msg(
  id: string,
  role: 'user' | 'assistant',
  text: string,
): NiniUIMessage {
  return { id, role, parts: [{ type: 'text', text }] }
}

/** Completed user/assistant pairs followed by one current (unanswered) user turn. */
function conversation(
  pairs: number,
  textChars: number,
  includeCurrentUser = true,
): NiniUIMessage[] {
  const messages: NiniUIMessage[] = []
  for (let index = 0; index < pairs; index += 1) {
    messages.push(msg(`u${index}`, 'user', `u${index}${'x'.repeat(textChars)}`))
    messages.push(msg(`a${index}`, 'assistant', `a${index}${'y'.repeat(textChars)}`))
  }
  if (includeCurrentUser) {
    messages.push(msg(`u${pairs}`, 'user', `current${'z'.repeat(textChars)}`))
  }
  return messages
}

function memory(upToMessageId: string): ThreadMemory {
  return {
    summary: 'summary',
    concepts: [],
    struggles: [],
    openLoops: [],
    upToMessageId,
  }
}

function ids(messages: readonly NiniUIMessage[]): string[] {
  return messages.map((message) => message.id)
}

function plan(messages: readonly NiniUIMessage[], tier: Parameters<typeof planHistoryWindow>[2], anchor?: string) {
  return planHistoryWindow(messages, anchor ? memory(anchor) : undefined, tier)
}

describe('historyMessageTokens', () => {
  it('counts text and image parts but not other attachments', () => {
    const message: NiniUIMessage = {
      id: 'm',
      role: 'user',
      parts: [
        { type: 'text', text: 'a'.repeat(350) },
        { type: 'file', mediaType: 'image/png', url: 'data:image/png;base64,xx' },
        { type: 'file', mediaType: 'application/pdf', url: 'data:application/pdf;base64,xx' },
      ],
    }
    assert.equal(historyMessageTokens(message), 100 + 1000)
  })
})

describe('planHistoryWindow — anchored append-only window', () => {
  it('excludes messages covered by threadMemory.upToMessageId and stays append-only under threshold', () => {
    const first = conversation(2, 10)
    // first = u0,a0,u1,a1,u2 current
    const before = plan(first, 'medium', 'a0')
    assert.deepEqual(ids(before.windowMessages), ['u1', 'a1', 'u2'])
    assert.equal(before.compact.length, 0)

    const nextTurn = [...first, msg('a2', 'assistant', 'answer'), msg('u3', 'user', 'follow up')]
    const after = plan(nextTurn, 'medium', 'a0')
    assert.deepEqual(ids(after.windowMessages).slice(0, before.windowMessages.length), ids(before.windowMessages))
    assert.deepEqual(ids(after.windowMessages).slice(-2), ['a2', 'u3'])
    assert.equal(after.compact.length, 0)
  })

  it('falls back to all messages when the stored anchor no longer exists', () => {
    const all = conversation(2, 10)
    const planned = plan(all, 'medium', 'deleted-message')
    assert.equal(planned.windowMessages[0]?.id, 'u0')
    assert.equal(planned.windowMessages.length, all.length)
  })

  it('selectHistoryWindow returns a contiguous suffix and honors forced latest turn', () => {
    // Chhota history budget is 8 000 tokens; 20 × ~400-token messages overflow it.
    const all = conversation(10, 1400)
    const windowMessages = selectHistoryWindow(all, 'chhota')
    const start = all.findIndex((message) => message.id === windowMessages[0]?.id)
    assert.ok(start > 0)
    assert.deepEqual(ids(all.slice(start)), ids(windowMessages))
    assert.equal(windowMessages.at(-1)?.role, 'user')
  })
})

describe('planHistoryWindow — proactive batch compaction', () => {
  it('triggers at the token high-water mark and cuts on a turn boundary', () => {
    // 25 messages × ceil(900/3.5)=258 tokens ≈ 6 450 > chhota high-water 6 400.
    const all = conversation(12, 900)
    const planned = plan(all, 'chhota')
    assert.equal(planned.windowMessages.length, all.length, 'current request keeps all history')
    assert.ok(planned.compact.length > 0)
    assert.ok(planned.compact.length <= all.length - 2, 'never compacts the latest two messages')
    assert.equal(planned.compact[0]?.id, 'u0')
    assert.equal(planned.compact.at(-1)?.role, 'assistant')
    assert.equal(planned.windowMessages[planned.compact.length]?.role, 'user')
    assert.deepEqual(
      ids(planned.compact),
      ids(planned.windowMessages.slice(0, planned.compact.length)),
    )
    const cap = Math.max(1500, Math.round(8000 * COMPACT_BATCH_SHARE))
    const compactTokens = planned.compact.reduce((sum, message) => sum + historyMessageTokens(message), 0)
    assert.ok(compactTokens <= cap, `compact ${compactTokens} <= cap ${cap}`)
  })

  it('triggers by message-count high-water even when tokens are tiny', () => {
    // 16 pairs (32 messages) + current user = 33 >= floor(40 × 0.8)=32, tokens tiny.
    const all = conversation(16, 10)
    // Medium has ample tokens, so this isolates the message-count high-water path.
    const medium = plan(all, 'medium')
    assert.equal(medium.windowMessages.length, all.length)
    assert.ok(medium.compact.length > 0)
    assert.ok(medium.compact.length <= Math.floor(40 * COMPACT_BATCH_SHARE))
    assert.equal(medium.compact.at(-1)?.role, 'assistant')
    assert.equal(medium.windowMessages[medium.compact.length]?.role, 'user')
  })

  it('advances the anchor after compaction so the next request drops the batch in one step', () => {
    const all = conversation(12, 900)
    const first = plan(all, 'chhota')
    assert.ok(first.compact.length > 0)
    const lastCompacted = first.compact.at(-1)
    assert.ok(lastCompacted)
    const firstRemainingId = first.windowMessages[first.compact.length]?.id
    assert.ok(firstRemainingId)

    // Next real turn appends the assistant reply and a fresh user message.
    const nextAll = [...all, msg('a12', 'assistant', 'jawab'), msg('u13', 'user', 'agla sawaal')]
    const next = planHistoryWindow(nextAll, memory(lastCompacted.id), 'chhota')
    assert.equal(next.windowMessages[0]?.id, firstRemainingId)
    const compactedIds = new Set(ids(first.compact))
    assert.equal(next.windowMessages.some((message) => compactedIds.has(message.id)), false)
    assert.equal(next.compact.length, 0, 'remaining active history is back under the high-water mark')
  })

  it('does not enter the proactive path when active history is already summarized', () => {
    const all = conversation(2, 10)
    // Anchor at the second-to-last assistant leaves only the current user active.
    const summarized = plan(all, 'medium', 'a1')
    assert.deepEqual(ids(summarized.windowMessages), ['u2'])
    assert.equal(summarized.compact.length, 0)
  })
})

describe('planHistoryWindow — overflow fallback', () => {
  it('compacts oldest overflow when active history exceeds windowMaxMessages', () => {
    // 25 pairs = 50 tiny messages; windowMaxMessages is 40.
    const all: NiniUIMessage[] = []
    for (let index = 0; index < 25; index += 1) {
      all.push(msg(`u${index}`, 'user', 'hi'))
      all.push(msg(`a${index}`, 'assistant', 'ok'))
    }
    all.push(msg('current', 'user', 'ab batao'))
    const planned = plan(all, 'medium')
    assert.equal(planned.windowMessages.length, 40)
    // 51 active messages: the 40-message window is the suffix, leaving 11 for compaction.
    assert.equal(planned.compact.length, 11)
    assert.deepEqual(ids(planned.compact), ids(all.slice(0, 11)))
    const windowFirstIndex = all.findIndex((message) => message.id === planned.windowMessages[0]?.id)
    assert.equal(windowFirstIndex, planned.compact.length)
  })
})
