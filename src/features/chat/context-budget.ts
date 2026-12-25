// src/features/chat/context-budget.ts, Dimaag meter math shared by the lazy
// ContextMeter trigger, the context map and its first-paint fallback.
import { contextInputBudget } from '@shared/context-map'
import type { TierId } from '@shared/types'

/** Managed input allowance for a tier (fixed system + every input layer budget). */
export function contextBudgetTokens(tier: TierId): number {
  return contextInputBudget(tier)
}

/** Used-token percentage, clamped to a non-negative integer. */
export function contextPercent(tier: TierId, usedTokens: number): number {
  const limit = contextBudgetTokens(tier)
  const safeUsed = Number.isFinite(usedTokens) ? Math.max(0, usedTokens) : 0
  return limit > 0 ? Math.round((safeUsed / limit) * 100) : 0
}

export type ContextBand = 'low' | 'mid' | 'high'

/** < 50% low · 50–80% mid · > 80% high (docs/copy-deck.md Dimaag meter). */
export function contextBand(percent: number): ContextBand {
  if (percent < 50) return 'low'
  if (percent <= 80) return 'mid'
  return 'high'
}

/** Compact token label (`850`, `4.2k`, `1.1M`) for chips and tiles. */
export function formatTokens(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0
  if (safe < 1000) return String(safe)
  if (safe < 1_000_000) return `${(safe / 1000).toFixed(safe >= 10_000 ? 0 : 1).replace(/\.0$/, '')}k`
  return `${(safe / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
}
