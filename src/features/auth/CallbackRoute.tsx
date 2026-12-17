import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { useAuth0 } from '@auth0/auth0-react'
import { AuthLoading } from './AuthLoading'
import { LoginScreen } from './LoginScreen'

/**
 * `/callback`: the SDK exchanges the code (and calls `onRedirectCallback`,
 * which navigates to the saved `returnTo`). A failed or direct visit falls
 * back to the login card instead of a blank page.
 */
export default function CallbackRoute() {
  const { isLoading, isAuthenticated, error } = useAuth0()
  const navigate = useNavigate()

  useEffect(() => {
    if (isLoading) return
    if (!isAuthenticated && !error) navigate('/login', { replace: true })
  }, [isLoading, isAuthenticated, error, navigate])

  if (!isLoading && error) return <LoginScreen returnTo="/chat" />
  return <AuthLoading />
}
