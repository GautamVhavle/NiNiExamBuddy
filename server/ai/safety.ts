// server/ai/safety.ts, untrusted-text helpers (docs/ai-engineering §11) and the
// memory ops filter. The pure deny-list lives in shared/memory-safety.ts so
// client onboarding seeds apply the same guard.
import { LIMITS } from '../../shared/limits.ts'
import type { MemoryOps } from '../../shared/types.ts'
import { isDeniedMemoryText } from '../../shared/memory-safety.ts'

const MEMORY_ADD_MAX = 3 // §6.3, ≤ 3 adds per side-call
const MEMORY_LIST_MAX = LIMITS.memory.maxItems // 60
const MEMORY_ID_MAX = 128 // matches ID_MAX in shared/schemas.ts

/**
 * Sanitises untrusted text before it enters a prompt: strips angle brackets (so it cannot close
 * or open prompt sections), collapses all whitespace (including newlines) to single spaces,
 * trims, and caps the result to `max` characters.
 */
export function sanitiseUntrusted(text: string, max: number): string {
  const limit = Math.max(0, Math.floor(max))
  const cleaned = text.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim()

  if (cleaned.length <= limit) return cleaned
  return cleaned.slice(0, limit).trimEnd()
}

function cleanMemoryText(text: string): string {
  return sanitiseUntrusted(text, LIMITS.memory.text)
}

function cleanMemoryId(raw: string): string {
  const id = sanitiseUntrusted(raw, MEMORY_ID_MAX)
  if (id.length === 0) return ''
  // Ids never contain whitespace; anything else after sanitising is malformed.
  return /\s/.test(id) ? '' : id
}

/**
 * Pure memory-op filter (Review Focus 7, docs/ai-engineering §6.3):
 * - drops adds/updates whose text touches a sensitive category or unsafe instruction content;
 * - sanitises and caps every text to `LIMITS.memory.text` (≤ 120 chars) and collapses whitespace;
 * - drops malformed / unknown-shape ids (empty or containing whitespace);
 * - enforces caps: ≤ 3 adds, ≤ `LIMITS.memory.maxItems` updates/removes, no duplicate entries;
 * - remove wins over update when both target the same id.
 */
export function filterMemoryOps(ops: MemoryOps): MemoryOps {
  const add: MemoryOps['add'] = []
  const seenAddTexts = new Set<string>()
  for (const item of ops.add) {
    if (add.length >= MEMORY_ADD_MAX) break
    const text = cleanMemoryText(item.text)
    if (text.length === 0 || isDeniedMemoryText(text)) continue
    const key = text.toLowerCase()
    if (seenAddTexts.has(key)) continue
    seenAddTexts.add(key)
    add.push({ text, kind: item.kind })
  }

  const remove: string[] = []
  const seenRemoveIds = new Set<string>()
  for (const rawId of ops.remove) {
    if (remove.length >= MEMORY_LIST_MAX) break
    const id = cleanMemoryId(rawId)
    if (id.length === 0 || seenRemoveIds.has(id)) continue
    seenRemoveIds.add(id)
    remove.push(id)
  }

  const update: MemoryOps['update'] = []
  const seenUpdateIds = new Set<string>()
  for (const item of ops.update) {
    if (update.length >= MEMORY_LIST_MAX) break
    const id = cleanMemoryId(item.id)
    const text = cleanMemoryText(item.text)
    if (id.length === 0 || text.length === 0) continue
    if (isDeniedMemoryText(text)) continue
    if (seenUpdateIds.has(id) || seenRemoveIds.has(id)) continue
    seenUpdateIds.add(id)
    update.push({ id, text })
  }

  return { add, update, remove }
}
