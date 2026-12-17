import { Navigate, useLocation } from 'react-router'
import { useAuth0 } from '@auth0/auth0-react'
import { AuthLoading } from './AuthLoading'
import { LoginScreen } from './LoginScreen'
import { sanitizeReturnTo } from './auth-config'

/** `/login`: guests see the login card, signed-in users go straight back in. */
export default function LoginRoute() {
  const { isLoading, isAuthenticated } = useAuth0()
  const location = useLocation()
  const state = location.state as { from?: unknown } | null
  const returnTo = sanitizeReturnTo(state?.from)

  if (isLoading) return <AuthLoading />
  if (isAuthenticated) return <Navigate to={returnTo} replace />
  return <LoginScreen returnTo={returnTo} />
}
