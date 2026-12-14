import { useSyncExternalStore } from 'react'
import type { Variants } from 'motion/react'
import { useSettings } from '@/stores/settings'

/** Motion timings, easings and springs — the single source for every animation (docs/design-system.md §3). */
export const duration = { instant: 0.09, fast: 0.15, base: 0.22, slow: 0.36 } as const

export const ease = { out: [0.22, 1, 0.36, 1], inOut: [0.65, 0, 0.35, 1] } as const

export const spring = {
  snappy: { type: 'spring', stiffness: 520, damping: 34 }, // buttons, chips, toggles
  bouncy: { type: 'spring', stiffness: 420, damping: 18 }, // sticky-note slap, stamps, rewards
  gentle: { type: 'spring', stiffness: 220, damping: 28 }, // sheets, layout shifts
} as const

/** Shared Motion `variants` for the signature moments in docs/design-system.md §3. */
export const presets = {
  enterUp: {
    hidden: { opacity: 0, y: 8 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: duration.base, ease: ease.out },
    },
    exit: {
      opacity: 0,
      y: 4,
      transition: { duration: duration.fast, ease: ease.out },
    },
  },
  pop: {
    hidden: { opacity: 0, scale: 0.9 },
    visible: { opacity: 1, scale: 1, transition: spring.snappy },
    exit: {
      opacity: 0,
      scale: 0.95,
      transition: { duration: duration.fast, ease: ease.out },
    },
  },
  slap: {
    hidden: { opacity: 0, scale: 1.06, rotate: -2, y: 8 },
    visible: {
      opacity: 1,
      scale: 1,
      rotate: 0,
      y: 0,
      transition: spring.bouncy,
    },
    exit: {
      opacity: 0,
      scale: 1.02,
      transition: { duration: duration.fast, ease: ease.out },
    },
  },
  stampPress: {
    initial: { opacity: 0, scale: 1.12, rotate: -4 },
    animate: {
      opacity: 1,
      scale: 1,
      rotate: -4,
      transition: spring.bouncy,
    },
    exit: {
      opacity: 0,
      scale: 0.96,
      rotate: -4,
      transition: { duration: duration.fast, ease: ease.out },
    },
  },
  shake: {
    initial: { x: 0 },
    animate: {
      x: [0, -6, 6, -4, 4, 0],
      transition: { duration: 0.3, ease: ease.inOut },
    },
    exit: { x: 0, transition: { duration: duration.instant } },
  },
  listItem: {
    hidden: { opacity: 0, y: 6 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: duration.base, ease: ease.out },
    },
    exit: {
      opacity: 0,
      transition: { duration: duration.fast, ease: ease.out },
    },
  },
  fadeSwap: {
    initial: { opacity: 0 },
    animate: {
      opacity: 1,
      transition: { duration: duration.base, ease: ease.out },
    },
    exit: {
      opacity: 0,
      transition: { duration: duration.fast, ease: ease.out },
    },
  },
} as const satisfies Record<string, Variants>

export type MotionPreset = keyof typeof presets

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)'

const subscribeReduced = (onChange: () => void): (() => void) => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {}
  }
  const media = window.matchMedia(REDUCED_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

const getReducedSnapshot = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia(REDUCED_QUERY).matches
}

const getReducedServerSnapshot = (): boolean => false

/** OS `prefers-reduced-motion` + `settings.motion` ('system' | 'full' | 'reduced'). */
export function useMotionPrefs(): { reduced: boolean; haptics: boolean } {
  const motion = useSettings((state) => state.motion)
  const haptics = useSettings((state) => state.haptics)
  const osReduced = useSyncExternalStore(
    subscribeReduced,
    getReducedSnapshot,
    getReducedServerSnapshot,
  )
  const reduced = motion === 'reduced' || (motion === 'system' && osReduced)
  return { reduced, haptics }
}

const HAPTIC_PATTERN: Record<'tap' | 'success' | 'error', number | number[]> = {
  tap: 8,
  success: [10, 40, 10],
  error: 30,
}

/** Best-effort vibration: no-op when unsupported or disabled in settings. */
export function haptic(kind: 'tap' | 'success' | 'error'): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return
  }
  if (!useSettings.getState().haptics) return
  try {
    navigator.vibrate(HAPTIC_PATTERN[kind])
  } catch {
    // Vibration can throw in restricted frames — haptics are best-effort.
  }
}
