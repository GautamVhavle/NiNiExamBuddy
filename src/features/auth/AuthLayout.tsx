import { useCallback } from 'react'
import { Auth0Provider } from '@auth0/auth0-react'
import { Outlet, useNavigate } from 'react-router'
import {
  AUTH0_AUDIENCE,
  AUTH0_CLIENT_ID,
  AUTH0_DOMAIN,
  AUTH0_SCOPE,
  callbackUrl,
  isAuthConfigured,
  sanitizeReturnTo,
} from './auth-config'
import { AuthConfigMissing } from './AuthConfigMissing'
import { TokenBridge } from './TokenBridge'

/**
 * Lazy route layout that owns the Auth0 SDK: `/login`, `/callback` and every
 * protected route render under it. The public landing page stays outside, so
 * the SDK never lands in the entry chunk.
 */
export default function AuthLayout() {
  const navigate = useNavigate()
  const handleRedirect = useCallback(
    (appState?: { returnTo?: string }) => {
      navigate(sanitizeReturnTo(appState?.returnTo), { replace: true })
    },
    [navigate],
  )

  if (!isAuthConfigured) return <AuthConfigMissing />

  return (
    <Auth0Provider
      domain={AUTH0_DOMAIN}
      clientId={AUTH0_CLIENT_ID}
      cacheLocation="localstorage"
      useRefreshTokens
      authorizationParams={{
        redirect_uri: callbackUrl(),
        audience: AUTH0_AUDIENCE,
        scope: AUTH0_SCOPE,
      }}
      onRedirectCallback={handleRedirect}
    >
      <TokenBridge />
      <Outlet />
    </Auth0Provider>
  )
}
