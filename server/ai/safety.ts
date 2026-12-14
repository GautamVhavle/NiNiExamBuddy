// server/ai/safety.ts — untrusted-text helpers (docs/ai-engineering §11)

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
