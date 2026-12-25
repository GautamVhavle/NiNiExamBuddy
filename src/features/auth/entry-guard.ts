// src/features/auth/entry-guard.ts, pure entry-policy helpers shared by the
// route guards, the login route, onboarding and the public landing CTAs.
//
// Policy:
// 1. Guests never enter the app or `/welcome`; every protected destination
//    (including landing buttons for Characters Studio, Chat, Library, etc.)
//    goes to `/login` first.
// 2. Signed-in learners must finish onboarding (a real soul row exists) before
//    any app route (chat, characters, library, settings, quiz, studio) opens.
// 3. A learner who still needs onboarding is taken to `/welcome`. Completing it
//    always lands on the first chat (`/c/<threadId>`), never the original CTA
//    target they clicked before signing in.
// 4. Only already-onboarded learners keep their requested destination.

export type OnboardingLike = 'checking' | 'pending' | 'skipped' | 'done'

export type ProtectedAccess = 'checking' | 'login' | 'onboarding' | 'allow'

/** Verified onboarding result from the actual soul row (never localStorage). */
export type ResolvedOnboarding = 'pending' | 'done'

/** Soul existence is the only proof that onboarding is complete. */
export function resolveOnboardingFromSoul(hasSoul: boolean): ResolvedOnboarding {
  return hasSoul ? 'done' : 'pending'
}

/** Pure decision behind `RequireAuth` + `RequireOnboarding` + `LoginRoute`. */
export function resolveProtectedAccess(
  isAuthenticated: boolean,
  onboarding: OnboardingLike,
): ProtectedAccess {
  if (!isAuthenticated) return 'login'
  if (onboarding === 'checking') return 'checking'
  if (onboarding !== 'done') return 'onboarding'
  return 'allow'
}

/** Where a signed-in learner who lands on `/login` should be sent. */
export function resolveAuthenticatedDestination(
  onboarding: OnboardingLike,
  returnTo: string,
): string {
  if (onboarding !== 'done') return '/welcome'
  return returnTo
}

/**
 * Landing hero / final CTA target. The persisted onboarding flag is only a
 * hint here; the protected route guards re-check auth + soul before any app
 * screen renders, so a stale flag can never bypass onboarding.
 */
export function resolveLandingEntry(onboarding: OnboardingLike): {
  to: '/welcome' | '/chat'
  returning: boolean
} {
  const done = onboarding === 'done'
  return { to: done ? '/chat' : '/welcome', returning: done }
}

/** Completing onboarding always opens the freshly created welcome/first chat. */
export function resolvePostOnboardingDestination(threadId: string): string {
  const id = threadId.trim()
  return id ? `/c/${encodeURIComponent(id)}` : '/welcome'
}
