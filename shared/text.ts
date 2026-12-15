// shared/text.ts, display-safe text helpers shared by client and server.
// NiNiExamBuddy keeps em dashes out of the product: copy, prompts and model
// output all normalise them to commas or simple hyphens.

const EM_DASH = '\u2014'
const EN_DASH = '\u2013'

/**
 * Replaces em dashes with commas (or a space next to punctuation) and en
 * dashes with simple hyphens. Safe on plain text and markdown prose.
 */
export function stripEmDashes(text: string): string {
  if (!text.includes(EM_DASH) && !text.includes(EN_DASH)) return text
  return text
    .replace(/\u2013/g, '-')
    .replace(/([ \t]*)\u2014([ \t]*)/g, (match, _before: string, _after: string, offset: number, source: string) => {
      const prev = offset > 0 ? source[offset - 1] : ''
      const next = offset + match.length < source.length ? source[offset + match.length] : ''
      if (!prev || prev === '\n' || !next || next === '\n') return ' '
      if (/[.!?;:]/.test(prev) || /[,.]/.test(next)) return ' '
      return ', '
    })
}

/**
 * Chunk-safe variant for streamed deltas: never relies on surrounding text
 * (the other side of the dash may live in the next chunk).
 */
export function streamStripEmDashes(text: string): string {
  if (!text.includes(EM_DASH) && !text.includes(EN_DASH)) return text
  return text
    .replace(/\u2013/g, '-')
    .replace(/[ \t]*\u2014[ \t]*/g, ' - ')
}
