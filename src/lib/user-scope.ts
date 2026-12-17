// Per-user local data scope (IndexedDB name + localStorage key prefix).
// The first account that signs in on a browser keeps the legacy `nini` DB and
// unscoped keys, so existing local data survives without migration. Any other
// account gets its own DB (`nini-u-<hash>`) and key prefix (`u:<hash>:`).
// Switching accounts happens with a reload: db.ts reads the active DB name at
// module load and zustand persist hydrates against the active prefix.
import type { StateStorage } from 'zustand/middleware'

const OWNER_KEY = 'nini:db-owner'
const ACTIVE_PREFIX_KEY = 'nini:active-scope'
const ACTIVE_DB_KEY = 'nini:active-db'

export const LEGACY_DB_NAME = 'nini'

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

function readRaw(key: string): string | null {
  try {
    return storage()?.getItem(key) ?? null
  } catch {
    return null
  }
}

/** Short stable hash of the Auth0 `sub` for DB names and key prefixes. */
export function hashSub(sub: string): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < sub.length; index += 1) {
    hash ^= sub.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

export type LocalScopeTarget = {
  /** localStorage key prefix; '' for the legacy (owner) scope. */
  prefix: string
  dbName: string
}

function targetForUser(sub: string): LocalScopeTarget {
  const owner = readRaw(OWNER_KEY)
  if (!owner) {
    try {
      storage()?.setItem(OWNER_KEY, sub)
    } catch {
      // Storage blocked: fall back to the legacy scope for this session.
    }
    return { prefix: '', dbName: LEGACY_DB_NAME }
  }
  if (owner === sub) return { prefix: '', dbName: LEGACY_DB_NAME }
  const slug = hashSub(sub)
  return { prefix: `u:${slug}:`, dbName: `${LEGACY_DB_NAME}-u-${slug}` }
}

/** Active localStorage key prefix ('' for the legacy/owner scope). */
export function activeScopePrefix(): string {
  return readRaw(ACTIVE_PREFIX_KEY) ?? ''
}

/** Active IndexedDB name; read once by db.ts when the module loads. */
export function activeDbName(): string {
  return readRaw(ACTIVE_DB_KEY) || LEGACY_DB_NAME
}

/** Prefixes a localStorage key for the active account. */
export function scopedKey(base: string): string {
  const prefix = activeScopePrefix()
  return prefix ? `${prefix}${base}` : base
}

/**
 * Aligns the persisted scope markers with the signed-in user's target scope.
 * Returns 'reload' when the active scope changed (caller reloads the page) and
 * 'ok' when this page already runs in the right scope.
 */
let reloadPendingFor: string | null = null

export function syncLocalScope(sub: string): 'ok' | 'reload' {
  if (!sub) return 'ok'
  // A reload was just requested for this account (StrictMode re-runs effects):
  // report 'reload' again so nothing renders in the old scope before navigating.
  if (reloadPendingFor === sub) return 'reload'
  const target = targetForUser(sub)
  const currentPrefix = readRaw(ACTIVE_PREFIX_KEY) ?? ''
  const currentDb = readRaw(ACTIVE_DB_KEY) || LEGACY_DB_NAME
  if (currentPrefix === target.prefix && currentDb === target.dbName) return 'ok'

  const store = storage()
  if (!store) return 'ok'
  try {
    if (target.prefix) store.setItem(ACTIVE_PREFIX_KEY, target.prefix)
    else store.removeItem(ACTIVE_PREFIX_KEY)
    if (target.dbName !== LEGACY_DB_NAME) store.setItem(ACTIVE_DB_KEY, target.dbName)
    else store.removeItem(ACTIVE_DB_KEY)
    reloadPendingFor = sub
    return 'reload'
  } catch {
    // Storage full/blocked mid-write: restore the previous markers best-effort.
    try {
      if (currentPrefix) store.setItem(ACTIVE_PREFIX_KEY, currentPrefix)
      else store.removeItem(ACTIVE_PREFIX_KEY)
      if (currentDb !== LEGACY_DB_NAME) store.setItem(ACTIVE_DB_KEY, currentDb)
      else store.removeItem(ACTIVE_DB_KEY)
    } catch {
      // Ignore: a blocked store cannot be repaired here.
    }
    return 'ok'
  }
}

/** Clears active markers on logout; owner + per-user data stay for next login. */
export function clearActiveScope(): void {
  try {
    const store = storage()
    store?.removeItem(ACTIVE_PREFIX_KEY)
    store?.removeItem(ACTIVE_DB_KEY)
  } catch {
    // Blocked storage has no markers to clear.
  }
}

/** zustand persist storage adapter scoped to the active account. */
export function createScopedStateStorage(): StateStorage {
  return {
    getItem: (name) => {
      try {
        return storage()?.getItem(scopedKey(name)) ?? null
      } catch {
        return null
      }
    },
    setItem: (name, value) => {
      try {
        storage()?.setItem(scopedKey(name), value)
      } catch {
        // Storage blocked/full: persist silently skips the write.
      }
    },
    removeItem: (name) => {
      try {
        storage()?.removeItem(scopedKey(name))
      } catch {
        // Ignore blocked storage.
      }
    },
  }
}
