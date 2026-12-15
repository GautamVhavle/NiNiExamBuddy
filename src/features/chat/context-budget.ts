// src/features/chat/context-budget.ts — Dimaag meter math shared by the full
// ContextMeter (HoverCard) and its lightweight first-paint fallback.
import { DEFAULT_TIER, TIERS } from '@shared/tiers'
import type { TierId } from '@shared/types'

/** Sum of the tier's input budgets (every budget except the output allowance). */
export function contextBudgetTokens(tier: TierId): number {
  const budgets = (TIERS[tier] ?? TIERS[DEFAULT_TIER]).budgets
  return (
    budgets.soulTokens +
    budgets.threadMemoryTokens +
    budgets.contextTokens +
    budgets.historyTokens
  )
}

/** Used-token percentage, clamped to a non-negative integer. */
export function contextPercent(tier: TierId, usedTokens: number): number {
  const limit = contextBudgetTokens(tier)
  const safeUsed = Number.isFinite(usedTokens) ? Math.max(0, usedTokens) : 0
  return limit > 0 ? Math.round((safeUsed / limit) * 100) : 0
}
