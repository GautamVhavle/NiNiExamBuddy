// Token bridge: the Auth0 SDK lives in the lazy auth chunk, while API helpers
// (src/lib/api.ts, chat transport, CharacterPreview) need a bearer token
// without importing the SDK. AuthLayout registers the getter after mount.
export const AUTH_UNAUTHORIZED_EVENT = 'nini:unauthorized'

type TokenGetter = () => Promise<string | null>

let tokenGetter: TokenGetter | null = null

export function setTokenGetter(getter: TokenGetter | null): void {
  tokenGetter = getter
}

/** Returns a valid access token or null; never throws. */
export async function getAccessToken(): Promise<string | null> {
  if (!tokenGetter) return null
  try {
    const token = await tokenGetter()
    return typeof token === 'string' && token.length > 0 ? token : null
  } catch {
    return null
  }
}

function notifyUnauthorized(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT))
}

/**
 * `fetch` with the active bearer token. A 401 on a request that carried a
 * token dispatches `AUTH_UNAUTHORIZED_EVENT` so the auth layout can recover
 * the session (silent re-login) once.
 */
export async function authFetch(
  input: Parameters<typeof fetch>[0],
  init?: Parameters<typeof fetch>[1],
): Promise<Response> {
  const token = await getAccessToken()
  const headers = new Headers(init?.headers)
  if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(input, { ...init, headers })
  if (response.status === 401 && token) notifyUnauthorized()
  return response
}
