// shared/context-map.ts, pure budget math + snapshot builder for the Dimaag map.
// One place defines the managed context-window budget, layer caps, auto-compaction
// threshold and layer token accounting so server prompts, the client meter and
// tests agree on every number.
import { TIERS } from './tiers.ts'
import { estimateTokens } from './tokens.ts'
import type {
  ContextLayer,
  ContextLayerId,
  ContextSnapshot,
  NiniUIMessage,
  TierId,
} from './types.ts'

export const CONTEXT_MAP_VERSION = 1 as const
/** Fixed L0 rules + L1 character allowance (docs/ai-engineering §3). */
export const CONTEXT_FIXED_SYSTEM_TOKENS = 1800
/** Arms auto-compaction once planned input crosses this share of the budget. */
export const AUTO_COMPACT_THRESHOLD_PERCENT = 80

/** Story order: stable prefix first, then history, then volatile turn context. */
export const CONTEXT_LAYER_ORDER: readonly Exclude<ContextLayerId, 'free'>[] = [
  'rules',
  'persona',
  'soul',
  'folderBrief',
  'selfLearn',
  'threadMemory',
  'history',
  'learnerMemories',
  'studyMaterial',
  'turn',
] as const

export type ContextLayerTokens = Record<Exclude<ContextLayerId, 'free'>, number>

export function emptyContextLayerTokens(): ContextLayerTokens {
  return {
    rules: 0,
    persona: 0,
    soul: 0,
    folderBrief: 0,
    selfLearn: 0,
    threadMemory: 0,
    history: 0,
    learnerMemories: 0,
    studyMaterial: 0,
    turn: 0,
  }
}

function clampTokens(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.round(value))
    : 0
}

function sanitizeLayerTokens(tokens: Partial<ContextLayerTokens>): ContextLayerTokens {
  return {
    rules: clampTokens(tokens.rules),
    persona: clampTokens(tokens.persona),
    soul: clampTokens(tokens.soul),
    folderBrief: clampTokens(tokens.folderBrief),
    selfLearn: clampTokens(tokens.selfLearn),
    threadMemory: clampTokens(tokens.threadMemory),
    history: clampTokens(tokens.history),
    learnerMemories: clampTokens(tokens.learnerMemories),
    studyMaterial: clampTokens(tokens.studyMaterial),
    turn: clampTokens(tokens.turn),
  }
}

/**
 * Managed input-window budget for one tier: fixed system allowance plus all
 * tier input budgets. Output reserve is separate and never shown as input.
 */
export function contextInputBudget(tier: TierId): number {
  const info = TIERS[tier] ?? TIERS.medium
  const budgets = info.budgets
  return (
    CONTEXT_FIXED_SYSTEM_TOKENS +
    budgets.soulTokens +
    budgets.folderBriefTokens +
    budgets.selfLearnTokens +
    budgets.threadMemoryTokens +
    budgets.contextTokens +
    budgets.historyTokens
  )
}

/** Tier cap shown on a layer detail card, when that layer owns one. */
export function contextLayerBudget(tier: TierId, id: ContextLayerId): number | undefined {
  const budgets = (TIERS[tier] ?? TIERS.medium).budgets
  switch (id) {
    case 'rules':
      return CONTEXT_FIXED_SYSTEM_TOKENS
    case 'soul':
      return budgets.soulTokens
    case 'folderBrief':
      return budgets.folderBriefTokens
    case 'selfLearn':
      return budgets.selfLearnTokens
    case 'threadMemory':
      return budgets.threadMemoryTokens
    case 'studyMaterial':
      return budgets.contextTokens
    case 'history':
      return budgets.historyTokens
    default:
      return undefined
  }
}

/** Allocation-only plan for a brand-new chat with no replied snapshot yet. */
export function contextBudgetPlan(tier: TierId): ContextLayer[] {
  const info = TIERS[tier] ?? TIERS.medium
  const budgets = info.budgets
  const layers: ContextLayer[] = [
    {
      id: 'rules',
      tokens: CONTEXT_FIXED_SYSTEM_TOKENS,
      budgetTokens: CONTEXT_FIXED_SYSTEM_TOKENS,
    },
    { id: 'soul', tokens: budgets.soulTokens, budgetTokens: budgets.soulTokens },
    {
      id: 'folderBrief',
      tokens: budgets.folderBriefTokens,
      budgetTokens: budgets.folderBriefTokens,
    },
    {
      id: 'selfLearn',
      tokens: budgets.selfLearnTokens,
      budgetTokens: budgets.selfLearnTokens,
    },
    {
      id: 'threadMemory',
      tokens: budgets.threadMemoryTokens,
      budgetTokens: budgets.threadMemoryTokens,
    },
    {
      id: 'history',
      tokens: budgets.historyTokens,
      budgetTokens: budgets.historyTokens,
    },
    {
      id: 'studyMaterial',
      tokens: budgets.contextTokens,
      budgetTokens: budgets.contextTokens,
    },
  ]
  return layers
}

export type BuildContextSnapshotInput = {
  tier: TierId
  layerTokens: Partial<ContextLayerTokens>
  /** Overflow messages compacted alongside this turn. */
  compactMessages?: number
  compactTokens?: number
  /** True when the server's fitToBudget guard had to trim this request. */
  trimmed?: boolean
  capturedAt?: number
}

/**
 * Builds the persisted Dimaag snapshot. `usedTokens` is the sum of measured
 * prompt layers; `free` fills the remaining tier allowance (0 once over budget).
 */
export function buildContextSnapshot(input: BuildContextSnapshotInput): ContextSnapshot {
  const organized = sanitizeLayerTokens(input.layerTokens)
  const budget = contextInputBudget(input.tier)
  const usedTokens = CONTEXT_LAYER_ORDER.reduce((sum, id) => sum + organized[id], 0)
  const freeTokens = Math.max(0, budget - usedTokens)
  const layers: ContextLayer[] = [
    ...CONTEXT_LAYER_ORDER.map((id) => {
      const budgetTokens = contextLayerBudget(input.tier, id)
      return budgetTokens !== undefined
        ? { id, tokens: organized[id], budgetTokens }
        : { id, tokens: organized[id] }
    }),
    { id: 'free', tokens: freeTokens },
  ]

  const pressurePercent = budget > 0 ? Math.round((usedTokens / budget) * 100) : 0
  const queuedMessages = clampTokens(input.compactMessages)
  const queuedTokens = clampTokens(input.compactTokens)
  const scheduled = queuedMessages > 0
  const trimmed = input.trimmed === true
  const state: ContextSnapshot['compaction']['state'] = scheduled
    ? 'compacted'
    : pressurePercent >= AUTO_COMPACT_THRESHOLD_PERCENT || trimmed
      ? 'armed'
      : 'ok'

  return {
    version: CONTEXT_MAP_VERSION,
    tier: input.tier,
    capturedAt: input.capturedAt ?? Date.now(),
    inputBudgetTokens: budget,
    usedTokens,
    layers,
    compaction: {
      thresholdPercent: AUTO_COMPACT_THRESHOLD_PERCENT,
      pressurePercent,
      state,
      queuedMessages,
      queuedTokens,
      trimmed,
    },
  }
}

/**
 * Client/server estimate for a list of UI messages (used for the compaction
 * queue token count). Mirrors the chat image token rule of 1 000 per image.
 */
export function estimateUiMessagesTokens(messages: readonly Pick<NiniUIMessage, 'parts'>[]): number {
  let tokens = 0
  for (const message of messages) {
    for (const part of message.parts) {
      if (part.type === 'text') {
        tokens += estimateTokens(part.text)
      } else if (part.type === 'file') {
        const mediaType = (part as { mediaType?: unknown }).mediaType
        if (typeof mediaType === 'string' && mediaType.trim().toLowerCase().startsWith('image/')) {
          tokens += 1_000
        }
      }
    }
  }
  return tokens
}
