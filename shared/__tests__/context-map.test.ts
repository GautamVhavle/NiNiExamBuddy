import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  AUTO_COMPACT_THRESHOLD_PERCENT,
  buildContextSnapshot,
  contextBudgetPlan,
  contextInputBudget,
  contextLayerBudget,
  CONTEXT_FIXED_SYSTEM_TOKENS,
  CONTEXT_LAYER_ORDER,
  emptyContextLayerTokens,
  estimateUiMessagesTokens,
} from '../context-map.ts'
import { TIERS } from '../tiers.ts'

describe('context budget math', () => {
  it('sums fixed allowance and every tier input budget', () => {
    const medium = TIERS.medium.budgets
    const expected =
      CONTEXT_FIXED_SYSTEM_TOKENS +
      medium.soulTokens +
      medium.folderBriefTokens +
      medium.selfLearnTokens +
      medium.threadMemoryTokens +
      medium.contextTokens +
      medium.historyTokens
    assert.equal(contextInputBudget('medium'), expected)
    assert.equal(contextBudgetPlan('medium').reduce((sum, layer) => sum + layer.tokens, 0), expected)
    assert.equal(contextLayerBudget('medium', 'history'), medium.historyTokens)
    assert.equal(contextLayerBudget('medium', 'learnerMemories'), undefined)
  })

  it('builds a snapshot with free space and layer order', () => {
    const tokens = emptyContextLayerTokens()
    tokens.rules = 1200
    tokens.soul = 300
    tokens.history = 5000
    tokens.studyMaterial = 4000
    const snapshot = buildContextSnapshot({
      tier: 'medium',
      layerTokens: tokens,
      capturedAt: 42,
    })
    const budget = contextInputBudget('medium')
    assert.equal(snapshot.version, 1)
    assert.equal(snapshot.capturedAt, 42)
    assert.equal(snapshot.inputBudgetTokens, budget)
    assert.equal(snapshot.usedTokens, 1200 + 300 + 5000 + 4000)
    assert.deepEqual(
      snapshot.layers.slice(0, CONTEXT_LAYER_ORDER.length).map((layer) => layer.id),
      [...CONTEXT_LAYER_ORDER],
    )
    const free = snapshot.layers.find((layer) => layer.id === 'free')
    assert.equal(free?.tokens, budget - snapshot.usedTokens)
    assert.equal(snapshot.compaction.thresholdPercent, AUTO_COMPACT_THRESHOLD_PERCENT)
    assert.equal(snapshot.compaction.state, 'ok')
  })

  it('arms at 80 percent pressure and marks compacted when overflow was queued', () => {
    const overThreshold = emptyContextLayerTokens()
    overThreshold.history = Math.ceil(contextInputBudget('chhota') * 0.85)
    const armed = buildContextSnapshot({ tier: 'chhota', layerTokens: overThreshold })
    assert.equal(armed.compaction.state, 'armed')
    assert.ok(armed.compaction.pressurePercent >= 80)

    const compacted = buildContextSnapshot({
      tier: 'chhota',
      layerTokens: { history: 500 },
      compactMessages: 3,
      compactTokens: 900,
    })
    assert.equal(compacted.compaction.state, 'compacted')
    assert.equal(compacted.compaction.queuedMessages, 3)
    assert.equal(compacted.compaction.queuedTokens, 900)
  })

  it('clamps free space at zero when the request is over budget', () => {
    const over = emptyContextLayerTokens()
    over.history = contextInputBudget('medium') * 2
    const snapshot = buildContextSnapshot({ tier: 'medium', layerTokens: over })
    assert.equal(snapshot.layers.find((layer) => layer.id === 'free')?.tokens, 0)
    assert.equal(snapshot.compaction.state, 'armed')
    assert.ok(snapshot.compaction.pressurePercent > 100)
  })

  it('sanitises invalid token inputs', () => {
    const snapshot = buildContextSnapshot({
      tier: 'medium',
      layerTokens: { rules: Number.NaN, history: -50, soul: 10.7 },
    })
    assert.equal(snapshot.layers.find((layer) => layer.id === 'rules')?.tokens, 0)
    assert.equal(snapshot.layers.find((layer) => layer.id === 'history')?.tokens, 0)
    assert.equal(snapshot.layers.find((layer) => layer.id === 'soul')?.tokens, 11)
  })
})

describe('estimateUiMessagesTokens', () => {
  it('counts text and image parts using the chat image allowance', () => {
    const messages = [
      { parts: [{ type: 'text' as const, text: 'a'.repeat(350) }] },
      {
        parts: [
          { type: 'file' as const, mediaType: 'image/png', url: 'data:image/png;base64,xx' },
          { type: 'file' as const, mediaType: 'application/pdf', url: 'data:application/pdf;base64,xx' },
        ],
      },
    ]
    assert.equal(estimateUiMessagesTokens(messages as never), 100 + 1000)
  })
})
