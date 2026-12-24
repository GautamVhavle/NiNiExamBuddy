// src/features/voice/cache.ts, account-scoped IndexedDB cache for generated
// voice clips. Replaying a reply (or the same text with the same voice) after a
// reload hits this cache and never spends ElevenLabs characters again.
import { LIMITS } from '@shared/limits'
import type { VoiceId } from '@shared/voices'
import { db, isStorageSupported } from '@/lib/db'

/** FNV-1a 32-bit hash; good enough for a content cache key. */
function hashText(text: string): string {
  let hash = 2166136261
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

export function voiceCacheKey(voiceId: VoiceId, text: string): string {
  return `${voiceId}:${text.length}:${hashText(text)}`
}

export async function getCachedVoiceClip(key: string): Promise<Blob | null> {
  if (!isStorageSupported()) return null
  try {
    const row = await db.voiceClips.get(key)
    return row?.blob instanceof Blob && row.blob.size > 0 ? row.blob : null
  } catch {
    return null
  }
}

async function pruneVoiceClips(): Promise<void> {
  const rows = await db.voiceClips.orderBy('createdAt').reverse().toArray()
  let total = 0
  for (const row of rows) total += row.blob.size
  if (rows.length <= LIMITS.voice.cacheMaxClips && total <= LIMITS.voice.cacheMaxBytes) {
    return
  }
  const keep = new Set<string>()
  let keptBytes = 0
  for (const row of rows) {
    if (keep.size >= LIMITS.voice.cacheMaxClips) break
    const size = row.blob.size
    if (keep.size > 0 && keptBytes + size > LIMITS.voice.cacheMaxBytes) continue
    keep.add(row.key)
    keptBytes += size
  }
  const stale = rows.filter((row) => !keep.has(row.key)).map((row) => row.key)
  if (stale.length > 0) await db.voiceClips.bulkDelete(stale)
}

export async function putCachedVoiceClip(key: string, blob: Blob): Promise<void> {
  if (!isStorageSupported()) return
  try {
    await db.voiceClips.put({ key, createdAt: Date.now(), blob })
    await pruneVoiceClips()
  } catch {
    // Cache is best-effort; playback already succeeded.
  }
}
