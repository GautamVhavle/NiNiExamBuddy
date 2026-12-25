import { Navigate, useLocation } from 'react-router'
import { useAuth0 } from '@auth0/auth0-react'
import { copy } from '@/copy'
import { usePageTitle } from '@/hooks/use-page-title'
import { AuthLoading } from './AuthLoading'
import { LoginScreen } from './LoginScreen'
import { sanitizeReturnTo } from './auth-config'
import { resolveAuthenticatedDestination } from './entry-guard'
import { useOnboardingStatus } from '@/features/soul/onboarding-gate'

/**
 * `/login`: guests see the login card. Signed-in users are checked against the
 * onboarding gate: not onboarded goes to `/welcome`, onboarded returns to the
 * sanitized destination they originally asked for.
 */
export default function LoginRoute() {
  const { isLoading, isAuthenticated } = useAuth0()
  const location = useLocation()
  usePageTitle(copy.a11y.routeNames.login)
  const state = location.state as { from?: unknown } | null
  const returnTo = sanitizeReturnTo(state?.from)
  const onboarding = useOnboardingStatus()

  if (isLoading) return <AuthLoading />
  if (isAuthenticated) {
    if (onboarding === 'checking') return <AuthLoading />
    return <Navigate to={resolveAuthenticatedDestination(onboarding, returnTo)} replace />
  }
  return <LoginScreen returnTo={returnTo} />
}
