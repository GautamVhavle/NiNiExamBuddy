import type { Soul } from '@shared/types'
import { useSettings } from '@/stores/settings'

const TOKEN = /\{(\w+)\}/g

const hasMissingVar = (
  line: string,
  vars: Record<string, string | undefined> | undefined,
): boolean => {
  TOKEN.lastIndex = 0
  let missing = false
  let match: RegExpExecArray | null = TOKEN.exec(line)
  while (match) {
    const name = match[1]
    const value = vars?.[name]
    if (value === undefined || value === '') missing = true
    match = TOKEN.exec(line)
  }
  TOKEN.lastIndex = 0
  return missing
}

const fillVars = (
  line: string,
  vars: Record<string, string | undefined> | undefined,
): string => {
  if (!vars) return line
  return line.replace(TOKEN, (token, name: string) => vars[name] ?? token)
}

/** Small FNV-1a hash so the same key always maps to the same line (no hydration surprises). */
const hash = (value: string): number => {
  let result = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index)
    result = Math.imul(result, 16777619)
  }
  return result >>> 0
}

/**
 * Pick a line from a rotating pool (docs/copy-deck.md §1–§2).
 *
 * - Deterministic per `key`, so re-renders never reshuffle a message.
 * - `copyTone === 'seedha'` always returns the pool's plain first line.
 * - Lines that need a missing `{var}` are skipped (rule 4).
 */
export function pickLine(
  pool: readonly string[],
  key: string,
  vars?: Record<string, string | undefined>,
): string {
  if (pool.length === 0) return ''
  const usable = pool.filter((line) => !hasMissingVar(line, vars))
  const candidates = usable.length > 0 ? usable : pool
  const plain = useSettings.getState().copyTone === 'seedha'
  const index = plain ? 0 : hash(key) % candidates.length
  return fillVars(candidates[index], vars)
}

/**
 * Hinglish verb-gender helper (docs/copy-deck.md §2).
 * `bhai` → masculine, `behen` → feminine, anything else → neutral.
 */
export function g(
  addressAs: Soul['addressAs'] | undefined,
  masc: string,
  fem: string,
  neutral: string,
): string {
  if (addressAs === 'bhai') return masc
  if (addressAs === 'behen') return fem
  return neutral
}
