// src/features/soul/onboarding-gate.ts, single source of truth for "has this
// learner finished the Pehle intro?". The `onboarding` flag lives in
// localStorage while the soul lives in IndexedDB, so the flag can drift (stale
// tab writes, backup import, cleared settings). The soul wins both ways:
// - a saved soul heals the flag to `done`;
// - a missing soul resets `done`/`skipped` back to `pending`, so onboarding
//   cannot be bypassed by editing localStorage or from legacy skip data.
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { getSoul } from '@/lib/repos/soul'
import { useSettings } from '@/stores/settings'
import {
  resolveOnboardingFromSoul,
  type ResolvedOnboarding,
} from '@/features/auth/entry-guard'

export type { ResolvedOnboarding }
export type OnboardingStatus = ResolvedOnboarding | 'checking'

/** Reconciles the localStorage flag with the actual soul row. Soul wins. */
export async function reconcileOnboarding(): Promise<ResolvedOnboarding> {
  const settings = useSettings.getState()
  const soul = await getSoul()
  const resolved = resolveOnboardingFromSoul(Boolean(soul))
  if (settings.onboarding !== resolved) settings.set({ onboarding: resolved })
  return resolved
}

type VerifiedOnboarding = { key: string; status: ResolvedOnboarding }

/**
 * Onboarding state for route guards. Always starts as `checking` and resolves
 * from the actual soul row in IndexedDB, never from the localStorage flag
 * alone. If storage cannot be read, fail closed to `pending` so the learner is
 * sent through onboarding instead of slipping into the app.
 *
 * Freshness: every navigation (`location.key`) is a new verification. Until
 * the soul row for the current location has been read, the hook returns
 * `checking`, so a stale `done` from the previous route never unlocks the next
 * destination. It also re-verifies when the settings flag changes (data wipe
 * or import) and when the tab regains focus/visibility, again failing closed
 * while the persisted flag disagrees with a verified `done`. Re-checks keep
 * the last verification for the same location while in flight, avoiding
 * unnecessary shell unmounts on focus changes.
 */
export function useOnboardingStatus(): OnboardingStatus {
  const { key: locationKey } = useLocation()
  const flag = useSettings((state) => state.onboarding)
  const [verified, setVerified] = useState<VerifiedOnboarding | null>(null)

  useEffect(() => {
    let cancelled = false
    void reconcileOnboarding()
      .then((resolved) => {
        if (!cancelled) setVerified({ key: locationKey, status: resolved })
      })
      .catch(() => {
        if (!cancelled) setVerified({ key: locationKey, status: 'pending' })
      })
    return () => {
      cancelled = true
    }
  }, [locationKey, flag])

  useEffect(() => {
    let cancelled = false
    const recheck = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      void reconcileOnboarding()
        .then((resolved) => {
          if (!cancelled) setVerified({ key: locationKey, status: resolved })
        })
        .catch(() => {
          if (!cancelled) setVerified({ key: locationKey, status: 'pending' })
        })
    }
    window.addEventListener('focus', recheck)
    document.addEventListener('visibilitychange', recheck)
    return () => {
      cancelled = true
      window.removeEventListener('focus', recheck)
      document.removeEventListener('visibilitychange', recheck)
    }
  }, [locationKey])

  // Fail closed until the current location's soul row has been verified.
  if (verified === null || verified.key !== locationKey) return 'checking'
  // Fail closed the moment the persisted flag says onboarding is not done
  // (wipe/import/another tab) while the fresh soul check is still running.
  if (verified.status === 'done' && flag !== 'done') return 'checking'
  return verified.status
}
