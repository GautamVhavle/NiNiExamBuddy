// src/features/soul/onboarding-gate.ts, single source of truth for "has this
// learner finished the Pehle intro?". The `onboarding` flag lives in
// localStorage while the soul lives in IndexedDB, so the flag can drift (stale
// tab writes, backup import, cleared settings). The soul wins: if one exists,
// the intro is done and the flag is healed.
import { useEffect, useState } from 'react'
import { getSoul } from '@/lib/repos/soul'
import { useSettings } from '@/stores/settings'
import type { OnboardingState } from '@/stores/settings'

export type OnboardingStatus = OnboardingState | 'checking'

/** Marks the intro done when a soul already exists. Returns the healed state. */
export async function reconcileOnboarding(): Promise<OnboardingState> {
  const current = useSettings.getState().onboarding
  if (current === 'done') return current
  const soul = await getSoul()
  if (!soul) return useSettings.getState().onboarding
  useSettings.getState().set({ onboarding: 'done' })
  return 'done'
}

/**
 * Onboarding state for route guards. `pending` resolves to `checking` until the
 * soul lookup finishes, so a learner with a saved soul is never bounced to
 * `/welcome` by a drifted flag. `skipped` heals in the background without
 * blocking render.
 */
export function useOnboardingStatus(): OnboardingStatus {
  const onboarding = useSettings((state) => state.onboarding)
  const [checkedPending, setCheckedPending] = useState(false)

  useEffect(() => {
    if (onboarding === 'done') return
    let cancelled = false
    void reconcileOnboarding()
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setCheckedPending(true)
      })
    return () => {
      cancelled = true
    }
  }, [onboarding])

  if (onboarding === 'pending' && !checkedPending) return 'checking'
  return onboarding
}
