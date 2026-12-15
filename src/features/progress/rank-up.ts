// src/features/progress/rank-up.ts — tiny store for the rank-up banner.
// `recordProgress` announces a crossed rank here; `RankBanner` (mounted once
// in the shell) renders it. Deduped per rank id per session so concurrent
// events (e.g. last quiz answer + quiz-complete) never show two banners.
import { create } from 'zustand'
import type { Rank } from './record'

type RankUpState = {
  pending: Rank | null
  show: (rank: Rank) => void
  dismiss: () => void
}

export const useRankUpStore = create<RankUpState>((set) => ({
  pending: null,
  show: (rank) => set({ pending: rank }),
  dismiss: () => set({ pending: null }),
}))

const announced = new Set<string>()

/** Shows the banner for `rank` once per session. */
export function announceRankUp(rank: Rank): void {
  if (announced.has(rank.id)) return
  announced.add(rank.id)
  useRankUpStore.getState().show(rank)
}

/** Clears the session dedupe (probes / a fresh start after data reset). */
export function resetRankUpAnnouncements(): void {
  announced.clear()
  useRankUpStore.getState().dismiss()
}
