// Recovers from stale lazy chunks after a redeploy: the open tab still points at
// old hashed files that Vercel no longer serves, so the first dynamic import fails.
// One automatic reload fetches the new index.html; a short guard stops reload loops.

const RELOAD_KEY = 'nini:chunk-reload-at'
const RELOAD_GUARD_MS = 30_000

const CHUNK_ERROR_PATTERNS = [
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
  /unable to preload css/i,
  /loading (css )?chunk [\w-]+ failed/i,
]

export function isChunkLoadError(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  return message.length > 0 && CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(message))
}

/** Reloads once per guard window. Returns false when a reload already happened recently. */
export function reloadForStaleChunk(): boolean {
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? '0')
    if (Number.isFinite(last) && Date.now() - last < RELOAD_GUARD_MS) return false
    window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  } catch {
    // Storage blocked: we can't remember that we already reloaded, so never reload
    // automatically (a persistently failing chunk would loop). Show the error page.
    return false
  }
  window.location.reload()
  return true
}

/** Vite fires `vite:preloadError` when a lazy chunk or its CSS fails to load. */
export function installChunkReloadHandler(): void {
  window.addEventListener('vite:preloadError', (event) => {
    if (reloadForStaleChunk()) event.preventDefault()
  })
}
