// src/lib/celebrate.ts, the one celebration helper for healthy, themed
// confetti (docs/design-system.md §3, experience plan §3.3). One burst per
// event, never under reduced motion, and failures never block the action.
import { fireConfetti, themeConfettiColors } from '@/lib/confetti'

export type CelebrationTier = 'win' | 'milestone'

export type CelebrateOptions = {
  /** Pass useMotionPrefs().reduced; true skips confetti entirely. */
  reduced: boolean
  /** Viewport fractions; defaults to { x: 0.5, y: 0.42 }. */
  origin?: { x: number; y: number }
}

type TierConfig = {
  particleCount: number
  spread: number
  startVelocity: number
  scalar: number
  ticks: number
}

const TIERS: Record<CelebrationTier, TierConfig> = {
  win: { particleCount: 36, spread: 60, startVelocity: 24, scalar: 0.72, ticks: 120 },
  milestone: { particleCount: 70, spread: 80, startVelocity: 30, scalar: 0.9, ticks: 160 },
}

const CONFETTI_Z = 80 // mirrors the z-confetti token (design-system §2)

export function celebrate(tier: CelebrationTier, options: CelebrateOptions): void {
  if (options.reduced) return
  try {
    const config = TIERS[tier]
    const colors = themeConfettiColors()
    void fireConfetti({
      ...config,
      origin: options.origin ?? { x: 0.5, y: 0.42 },
      colors: colors.length > 0 ? colors : undefined,
      zIndex: CONFETTI_Z,
      disableForReducedMotion: true,
    })
  } catch {
    // Confetti is additive; it must never block the action that triggered it.
  }
}
