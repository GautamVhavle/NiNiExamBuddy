import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth0 } from '@auth0/auth0-react'
import { RouteLoadingScene } from '@/components/experience/RouteLoadingScene'
import { useOnboardingStatus } from '@/features/soul/onboarding-gate'
import { AuthLoading } from './AuthLoading'
import { resolveProtectedAccess } from './entry-guard'

/**
 * Second half of the protected-route gate (the first is `RequireAuth`).
 *
 * Runs for every app route (chat, characters/studio, library, settings, quiz,
 * standalone studio viewer) while `/welcome` stays outside this layout. Only an
 * authenticated learner with a verified soul (`onboarding === 'done'`) passes;
 * checking shows the route loading scene, guests go to `/login` with the
 * attempted path kept, and anything else is redirected to `/welcome` so
 * onboarding is mandatory. Completing onboarding lands on the first chat, not
 * on whatever page was originally requested.
 */
export default function RequireOnboarding() {
  const { isLoading, isAuthenticated } = useAuth0()
  const location = useLocation()
  const onboarding = useOnboardingStatus()
  const access = resolveProtectedAccess(isAuthenticated, onboarding)

  if (isLoading) return <AuthLoading />
  if (access === 'login') {
    const currentPath = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to="/login" replace state={{ from: currentPath }} />
  }
  if (access === 'checking') return <RouteLoadingScene />
  if (access !== 'allow') return <Navigate to="/welcome" replace />
  return <Outlet />
}
