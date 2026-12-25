import type { Page, Route } from '@playwright/test'

/** Fake public Auth0 values served by `playwright.config.ts` webServer.env. */
export const E2E_AUTH0_DOMAIN = 'lightningzzz.us.auth0.com'
export const E2E_AUTH0_CLIENT_ID = 'e2e-client-id'
export const E2E_AUTH0_AUDIENCE = 'https://niniexambuddy.vercel.app/api'
export const E2E_AUTH0_SUB = 'auth0|e2e-learner'
export const E2E_AUTH0_EMAIL = 'learner@example.com'

export const E2E_DB_NAME = 'nini'
export const E2E_SOUL_KEY = 'me'
export const E2E_SETTINGS_KEY = 'nini:settings'

/** Deterministic welcome reply streamed by the mocked `/api/chat`. */
export const E2E_CHAT_REPLY = 'E2E welcome reply: chalo pehle concept clear karte hain.'

export type CapturedAuthorizeRequest = {
  url: string
  params: Record<string, string>
}

export type Auth0MockState = {
  authorizeRequests: CapturedAuthorizeRequest[]
  tokenRequests: Array<Record<string, string>>
}

type MutableAuth0MockState = Auth0MockState & {
  lastNonce: string | undefined
}

function encodeBase64Url(value: string): string {
  return Buffer.from(value, 'utf8').toString('base64url')
}

/** RS256-shaped ID token accepted by the Auth0 SPA SDK's bundled verifier. */
export function buildIdToken(options: { nonce?: string; sub?: string; email?: string } = {}): string {
  const now = Math.floor(Date.now() / 1000)
  const header = { alg: 'RS256', typ: 'JWT' }
  const payload: Record<string, unknown> = {
    iss: `https://${E2E_AUTH0_DOMAIN}/`,
    sub: options.sub ?? E2E_AUTH0_SUB,
    aud: E2E_AUTH0_CLIENT_ID,
    iat: now,
    exp: now + 60 * 60,
    email: options.email ?? E2E_AUTH0_EMAIL,
    email_verified: true,
    name: 'Riya E2E',
    nickname: 'Riya',
  }
  if (options.nonce) payload.nonce = options.nonce
  return [
    encodeBase64Url(JSON.stringify(header)),
    encodeBase64Url(JSON.stringify(payload)),
    encodeBase64Url('e2e-signature'),
  ].join('.')
}

/** Minimal valid AI SDK UI message SSE stream. */
export function chatSseBody(reply: string = E2E_CHAT_REPLY): string {
  const chunks = [
    { type: 'start', messageId: 'e2e-assistant-message' },
    { type: 'start-step' },
    { type: 'text-start', id: 'e2e-text' },
    { type: 'text-delta', id: 'e2e-text', delta: reply },
    { type: 'text-end', id: 'e2e-text' },
    { type: 'finish-step' },
    { type: 'finish', finishReason: 'stop' },
  ]
  return `${chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join('')}data: [DONE]\n\n`
}

function corsHeaders(route: Route): Record<string, string> {
  const requestHeaders = route.request().headers()
  const origin = requestHeaders.origin ?? '*'
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers':
      requestHeaders['access-control-request-headers'] ?? 'content-type, auth0-client',
    'access-control-max-age': '600',
    vary: 'Origin',
  }
}

function parseTokenRequestBody(raw: string): Record<string, string> {
  if (raw.trim().startsWith('{')) {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    return Object.fromEntries(
      Object.entries(parsed).map(([key, value]) => [key, String(value ?? '')]),
    )
  }
  return Object.fromEntries(new URLSearchParams(raw))
}

/**
 * Installs deterministic browser-level Auth0 and `/api/chat` mocks. No real
 * Auth0 credentials or network calls are used.
 */
export async function installAuth0Mocks(page: Page): Promise<Auth0MockState> {
  const state: MutableAuth0MockState = {
    authorizeRequests: [],
    tokenRequests: [],
    lastNonce: undefined,
  }

  await page.route(
    /^https:\/\/lightningzzz\.us\.auth0\.com\/authorize(?:\?|$)/,
    async (route) => {
      const requestUrl = new URL(route.request().url())
      const params: Record<string, string> = {}
      for (const [key, value] of requestUrl.searchParams.entries()) params[key] = value
      state.authorizeRequests.push({ url: requestUrl.toString(), params })
      state.lastNonce = params.nonce

      const redirectUri = params.redirect_uri
      const callback = new URL(redirectUri)
      callback.searchParams.set('code', 'e2e-code')
      callback.searchParams.set('state', params.state ?? '')
      await route.fulfill({
        status: 302,
        headers: { location: callback.toString() },
      })
    },
  )

  await page.route(
    /^https:\/\/lightningzzz\.us\.auth0\.com\/oauth\/token(?:\?|$)/,
    async (route) => {
      const request = route.request()
      const cors = corsHeaders(route)
      if (request.method() === 'OPTIONS') {
        await route.fulfill({ status: 204, headers: cors })
        return
      }

      const body = parseTokenRequestBody(request.postData() ?? '')
      state.tokenRequests.push(body)
      const grantType = body.grant_type ?? 'authorization_code'
      const nonce = grantType === 'authorization_code' ? state.lastNonce : undefined
      const scope = body.scope ?? 'openid profile email offline_access'

      await route.fulfill({
        status: 200,
        headers: { ...cors, 'content-type': 'application/json' },
        body: JSON.stringify({
          access_token: 'e2e-access-token',
          id_token: buildIdToken({ nonce }),
          refresh_token: 'e2e-refresh-token',
          token_type: 'Bearer',
          expires_in: 60 * 60,
          scope,
        }),
      })
    },
  )

  await page.route('**/api/chat', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } })
      return
    }
    await route.fulfill({
      status: 200,
      headers: {
        'content-type': 'text/event-stream',
        'cache-control': 'no-cache',
        'x-vercel-ai-ui-message-stream': 'v1',
        'access-control-allow-origin': '*',
      },
      body: chatSseBody(),
    })
  })

  return state
}

/** Reads the single soul row from the active IndexedDB database. */
export async function readStoredSoul(page: Page): Promise<Record<string, unknown> | null> {
  return page.evaluate(
    async ({ dbName, key }) =>
      await new Promise<Record<string, unknown> | null>((resolve, reject) => {
        const request = indexedDB.open(dbName)
        request.onerror = () => reject(request.error ?? new Error('indexedDB open failed'))
        request.onsuccess = () => {
          const db = request.result
          if (!db.objectStoreNames.contains('soul')) {
            db.close()
            resolve(null)
            return
          }
          const tx = db.transaction('soul', 'readonly')
          const get = tx.objectStore('soul').get(key)
          get.onsuccess = () => resolve((get.result as Record<string, unknown> | undefined) ?? null)
          get.onerror = () => reject(get.error ?? new Error('soul read failed'))
          tx.oncomplete = () => db.close()
          tx.onerror = () => {
            db.close()
            reject(tx.error ?? new Error('soul tx failed'))
          }
        }
      }),
    { dbName: E2E_DB_NAME, key: E2E_SOUL_KEY },
  )
}

/** Deletes only the soul row, leaving the localStorage onboarding flag stale. */
export async function deleteStoredSoul(page: Page): Promise<void> {
  await page.evaluate(
    async ({ dbName, key }) => {
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.open(dbName)
        request.onerror = () => reject(request.error ?? new Error('indexedDB open failed'))
        request.onsuccess = () => {
          const db = request.result
          const tx = db.transaction('soul', 'readwrite')
          tx.objectStore('soul').delete(key)
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onerror = () => {
            db.close()
            reject(tx.error ?? new Error('soul delete failed'))
          }
          tx.onabort = () => {
            db.close()
            reject(tx.error ?? new Error('soul delete aborted'))
          }
        }
      })
    },
    { dbName: E2E_DB_NAME, key: E2E_SOUL_KEY },
  )
}

/** Reads the persisted zustand `onboarding` flag (scoped storage aware). */
export async function readOnboardingFlag(page: Page): Promise<string | null> {
  return page.evaluate((baseKey) => {
    // The first account uses the unscoped key; later accounts add a `u:<hash>:`
    // prefix, so match by suffix.
    const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index))
    const match = keys.find((key) => key?.endsWith(baseKey))
    if (!match) return null
    const raw = localStorage.getItem(match)
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw) as { state?: { onboarding?: unknown } }
      return typeof parsed.state?.onboarding === 'string' ? parsed.state.onboarding : null
    } catch {
      return null
    }
  }, E2E_SETTINGS_KEY)
}
