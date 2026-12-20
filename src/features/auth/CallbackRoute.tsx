import { useEffect } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { useAuth0 } from '@auth0/auth0-react'
import { copy } from '@/copy'
import { AuthLoading } from './AuthLoading'
import { LoginScreen } from './LoginScreen'

const CALLBACK_FALLBACK_MS = 1500

/**
 * `/callback`: the SDK exchanges the code (and calls `onRedirectCallback`,
 * which navigates to the saved `returnTo`). A failed, direct or missed
 * callback falls back to the login card or `/chat` instead of a blank spinner.
 */
export default function CallbackRoute() {
  const { isLoading, isAuthenticated, error } = useAuth0()
  const navigate = useNavigate()
  const location = useLocation()
  const params = new URLSearchParams(location.search)
  const hasAuthResponse = ['code', 'state', 'error', 'error_description'].some((key) =>
    params.has(key),
  )
  const queryError = params.has('error') || params.has('error_description')

  useEffect(() => {
    if (isLoading || !isAuthenticated || !hasAuthResponse) return
    // Normally onRedirectCallback already navigated to returnTo; this fallback
    // only runs if the SDK missed the callback on an already-authenticated visit.
    const timer = window.setTimeout(() => {
      navigate('/chat', { replace: true })
    }, CALLBACK_FALLBACK_MS)
    return () => window.clearTimeout(timer)
  }, [isLoading, isAuthenticated, hasAuthResponse, navigate])

  if (!isLoading && (error || queryError)) return <LoginScreen returnTo="/chat" />
  if (!isLoading && !isAuthenticated) return <Navigate to="/login" replace />
  if (!isLoading && isAuthenticated && !hasAuthResponse) return <Navigate to="/chat" replace />
  return <AuthLoading status={copy.auth.callback.working} />
}
