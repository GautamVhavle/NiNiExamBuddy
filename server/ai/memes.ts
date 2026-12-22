// server/ai/memes.ts, memegen.link client for the optional side-call meme.
// The model picks a curated template and captions; this module re-validates the
// captions and asks memegen for the canonical image URL (docs: api.memegen.link).
import { cleanMemeLines, getMemeTemplate, isSafeMemeImageUrl } from '../../shared/memes.ts'
import type { MemeData } from '../../shared/types.ts'

const MEMEGEN_CREATE_URL = 'https://api.memegen.link/images'
const MEMEGEN_TIMEOUT_MS = 4_500

/** Minimum reply length before a meme is worth attaching (tiny facts stay clean). */
export const MEME_MIN_REPLY_CHARS = 240

// Defense in depth behind the prompt: never add a meme when the learner sounds
// distressed or the exchange brushes against safety (docs/ai-engineering §10.4).
const DISTRESS_PATTERN =
  /\b(suicid\w*|self[- ]?harm|kill(?:ing)? myself|end my life|depress\w*|hopeless|panick?ing|panic attack|anxiety attack|breakdown|burn(?:t|ed)? out|overwhelmed|bahut (?:bura|dukh)|ro raha|ro rahi|ro rahe|sab khatam|kuch nahi aata|kuch bhi nahi aata|nahi ho paega|nahi ho payega|mar jaunga|mar jaungi|jeena nahi)\b/i

export function looksLikeDistress(text: string): boolean {
  return DISTRESS_PATTERN.test(text)
}

/**
 * Validates the model's pick against the curated catalog, then asks memegen
 * for the canonical image URL. Returns undefined on any mismatch or failure:
 * the meme is always optional and never fails the reply.
 */
export async function createMeme(
  templateId: string,
  rawLines: readonly string[],
  signal: AbortSignal,
): Promise<MemeData | undefined> {
  if (signal.aborted) return undefined
  const template = getMemeTemplate(templateId)
  if (!template) return undefined
  const lines = cleanMemeLines(template, rawLines)
  if (!lines) return undefined

  const controller = new AbortController()
  const onAbort = () => controller.abort()
  signal.addEventListener('abort', onAbort, { once: true })
  const timer = setTimeout(() => controller.abort(), MEMEGEN_TIMEOUT_MS)

  try {
    const response = await fetch(MEMEGEN_CREATE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ template_id: template.id, text: lines, extension: 'jpg' }),
      signal: controller.signal,
    })
    if (!response.ok) {
      console.error(`[meme] memegen status=${response.status}`)
      return undefined
    }
    const payload: unknown = await response.json()
    const url = (payload as { url?: unknown } | null)?.url
    if (typeof url !== 'string' || !isSafeMemeImageUrl(url)) return undefined
    return { template: template.id, lines, url }
  } catch {
    if (!signal.aborted) console.error('[meme] create failed')
    return undefined
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', onAbort)
  }
}
