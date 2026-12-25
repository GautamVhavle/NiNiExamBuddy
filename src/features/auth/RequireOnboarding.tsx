import { useState } from 'react'
import type { CSSProperties } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth0 } from '@auth0/auth0-react'
import { RouteLoadingScene } from '@/components/experience/RouteLoadingScene'
import { useOnboardingStatus } from '@/features/soul/onboarding-gate'
import { AuthLoading } from './AuthLoading'
import { resolveProtectedAccess } from './entry-guard'

const VISIBLE_OUTLET: CSSProperties = { display: 'contents' }
const HIDDEN_OUTLET: CSSProperties = { display: 'none' }

/**
 * Second half of the protected-route gate (the first is `RequireAuth`).
 *
 * Runs for every app route (chat, characters/studio, library, settings, quiz,
 * standalone studio viewer) while `/welcome` stays outside this layout. Only an
 * authenticated learner with a verified soul (`onboarding === 'done'`) passes.
 * The gate re-verifies on every navigation (`location.key`), fails closed to the
 * route loading scene while checking, redirects guests to `/login` keeping the
 * attempted path, and sends anything else to `/welcome` so onboarding is
 * mandatory. Completing onboarding lands on the first chat, not on whatever
 * page was originally requested.
 *
 * Once the outlet has been allowed, a later `checking` transition (the normal
 * per-navigation re-verification) keeps the mounted shell and chat view alive
 * but hidden/inert behind the loading scene. That preserves `ChatView` across
 * the `/chat` → `/c/:threadId` draft handoff while never exposing a destination
 * before its fresh soul check resolves.
 */
export default function RequireOnboarding() {
  const { isLoading, isAuthenticated } = useAuth0()
  const location = useLocation()
  const onboarding = useOnboardingStatus()
  const access = resolveProtectedAccess(isAuthenticated, onboarding)
  const [allowedOnce, setAllowedOnce] = useState(false)
  if (access === 'allow' && !allowedOnce) setAllowedOnce(true)

  if (isLoading) return <AuthLoading />
  if (access === 'login') {
    const currentPath = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to="/login" replace state={{ from: currentPath }} />
  }
  if (access === 'checking') {
    if (!allowedOnce) return <RouteLoadingScene />
    return (
      <>
        <div
          data-slot="onboarding-gate-outlet"
          data-state="checking"
          style={HIDDEN_OUTLET}
          hidden
          inert
          aria-hidden="true"
        >
          <Outlet />
        </div>
        <RouteLoadingScene />
      </>
    )
  }
  if (access !== 'allow') return <Navigate to="/welcome" replace />
  return (
    <>
      <div
        data-slot="onboarding-gate-outlet"
        data-state="allowed"
        style={VISIBLE_OUTLET}
      >
        <Outlet />
      </div>
    </>
  )
}
