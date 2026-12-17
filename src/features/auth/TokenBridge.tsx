import { useEffect } from 'react'
import { useAuth0 } from '@auth0/auth0-react'
import { AUTH0_AUDIENCE, AUTH0_SCOPE } from './auth-config'
import { setTokenGetter } from './token'

/**
 * Registers the SDK token getter for non-React API helpers. Renders nothing;
 * lives inside Auth0Provider so the entry bundle stays SDK-free.
 */
export function TokenBridge() {
  const { getAccessTokenSilently } = useAuth0()
  useEffect(() => {
    setTokenGetter(async () => {
      const token = await getAccessTokenSilently({
        authorizationParams: { audience: AUTH0_AUDIENCE, scope: AUTH0_SCOPE },
      })
      return token ?? null
    })
    return () => setTokenGetter(null)
  }, [getAccessTokenSilently])
  return null
}
