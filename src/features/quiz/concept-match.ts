// src/features/quiz/concept-match.ts, keeps quiz concept updates on exact focus
// concept names (docs/ai-engineering §8): a drifting draft concept like
// "light reaction: products" maps back to the focus concept "light reaction"
// so mastery deltas and struggle memories update the concept that triggered
// the quiz instead of creating a look-alike row.
// A dash only separates a suffix when it follows whitespace: `light - products`
// matches `light`, while the distinct term `light-dependent reactions` must not.
const SUFFIX_SEPARATOR = /^(?:\s*[:,]|\s+[-–—])/

function clean(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

/**
 * Resolves a quiz question's `concept` to a focus concept's exact name when it
 * is that focus concept plus a separator suffix (`:`, `, `, `–`, `-`). Exact
 * matches keep the focus concept's spelling; unrelated concepts come back
 * trimmed with collapsed whitespace. Deterministic: longest focus match wins,
 * ties go to the first focus concept listed.
 */
export function resolveQuizConcept(
  concept: string,
  focusConcepts: readonly string[],
): string {
  const cleaned = clean(concept)
  if (!cleaned) return ''
  const key = cleaned.toLowerCase()
  let matched: string | null = null
  let matchedLength = 0
  for (const rawFocus of focusConcepts) {
    const focus = clean(rawFocus)
    if (!focus) continue
    const focusKey = focus.toLowerCase()
    if (key === focusKey) return focus
    if (focusKey.length <= matchedLength || !key.startsWith(focusKey)) continue
    if (!SUFFIX_SEPARATOR.test(key.slice(focusKey.length))) continue
    matched = focus
    matchedLength = focusKey.length
  }
  return matched ?? cleaned
}
