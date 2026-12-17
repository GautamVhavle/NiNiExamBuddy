// Recovers from stale lazy chunks after a redeploy: the open tab still points at
// old hashed files that Vercel no longer serves, so the first dynamic import fails.
// One automatic reload fetches the new index.html; a short guard stops reload loops.

const RELOAD_KEY = 'nini:chunk-reload-at'
const RELOAD_GUARD_MS = 30_000

/** Returns the app path of a navigation waiting on a lazy chunk, if any. */
export type StaleChunkTargetResolver = () => string | null

let resolveReloadTarget: StaleChunkTargetResolver = () => null

// True once this page load has asked for a stale-chunk reload (the browser is
// about to replace the document). Resets naturally with the new document.
let reloadRequested = false

function currentPath(): string {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`
}

/** Only same-origin absolute paths are valid reload targets. */
function safeTarget(value: string | null): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) return null
  return trimmed
}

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

/**
 * Synthesises a chunk-load failure. Vite resolves a dynamic import with
 * `undefined` when `vite:preloadError` is prevented (our handler does that when
 * it starts a reload), so lazy route loaders must turn that into a recognised
 * chunk error instead of crashing on `module.default`.
 */
export function staleChunkError(): Error {
  return new Error('Failed to fetch dynamically imported module')
}

/** True when this page load already initiated a stale-chunk reload. */
export function reloadRequestedThisLoad(): boolean {
  return reloadRequested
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
  reloadRequested = true
  let target: string | null = null
  try {
    target = safeTarget(resolveReloadTarget())
  } catch {
    target = null
  }
  // A lazy route chunk fails while the browser URL is still the previous page
  // (React Router only pushes history after the chunk resolves), so reloading
  // the current URL would land back on the old tab. Load the pending target
  // instead so the tab switch the learner asked for actually completes.
  if (target && target !== currentPath()) {
    window.location.replace(target)
  } else {
    window.location.reload()
  }
  return true
}

/** Vite fires `vite:preloadError` when a lazy chunk or its CSS fails to load. */
export function installChunkReloadHandler(resolveTarget?: StaleChunkTargetResolver): void {
  if (resolveTarget) resolveReloadTarget = resolveTarget
  window.addEventListener('vite:preloadError', (event) => {
    if (reloadForStaleChunk()) event.preventDefault()
  })
}
