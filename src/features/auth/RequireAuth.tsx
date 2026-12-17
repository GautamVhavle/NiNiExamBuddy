import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth0 } from '@auth0/auth0-react'
import { syncLocalScope } from '@/lib/user-scope'
import { AuthLoading } from './AuthLoading'
import { sanitizeReturnTo } from './auth-config'
import { AUTH_UNAUTHORIZED_EVENT } from './token'

const RELOGIN_LOCK_KEY = 'nini:auth-relogin-at'
const RELOGIN_COOLDOWN_MS = 10_000

/** At most one silent re-login per 10 s so a bad token cannot loop. */
function claimReloginSlot(): boolean {
  try {
    const now = Date.now()
    const last = Number(window.sessionStorage.getItem(RELOGIN_LOCK_KEY) ?? '0')
    if (Number.isFinite(last) && now - last < RELOGIN_COOLDOWN_MS) return false
    window.sessionStorage.setItem(RELOGIN_LOCK_KEY, String(now))
    return true
  } catch {
    return true
  }
}

/**
 * Protected layout: waits for the SDK, redirects guests to `/login` (keeping
 * the attempted path), aligns the local data scope with the signed-in account
 * (one reload when switching accounts) and recovers an expired session once
 * when an API call answers 401.
 */
export default function RequireAuth() {
  const { isLoading, isAuthenticated, user, loginWithRedirect } = useAuth0()
  const location = useLocation()
  const currentPath = `${location.pathname}${location.search}${location.hash}`
  const sub = user?.sub ?? ''
  const [scopeReadyFor, setScopeReadyFor] = useState<string | null>(null)

  useEffect(() => {
    if (isLoading || !isAuthenticated || !sub) return
    const result = syncLocalScope(sub)
    if (result === 'reload') {
      window.location.replace(`${window.location.pathname}${window.location.search}${window.location.hash}`)
      return
    }
    setScopeReadyFor(sub)
  }, [isLoading, isAuthenticated, sub])

  useEffect(() => {
    if (!isAuthenticated) return
    const onUnauthorized = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return
      if (!claimReloginSlot()) return
      void loginWithRedirect({
        appState: { returnTo: sanitizeReturnTo(currentPath) },
      })
    }
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, onUnauthorized)
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, onUnauthorized)
  }, [isAuthenticated, loginWithRedirect, currentPath])

  if (isLoading) return <AuthLoading />
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: currentPath }} />
  }
  if (scopeReadyFor !== sub) return <AuthLoading />
  return <Outlet />
}
