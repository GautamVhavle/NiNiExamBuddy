// src/features/voice/speech-text.ts, turns a markdown reply into natural
// Hinglish speech text for ElevenLabs: strips code blocks, diagrams, tables,
// markdown syntax, citations, emojis and LaTeX noise, keeps the teachable prose
// and caps at a sentence boundary so a long reply never blows the voice budget.
import { LIMITS } from '@shared/limits'
import { stripEmDashes } from '@shared/text'

export type SpokenReply = {
  text: string
  truncated: boolean
}

const MAX_SPEECH_CHARS = LIMITS.voice.textMax
const EMOJI = /\p{Extended_Pictographic}|\uFE0F|\u200D|\u20E3/gu

const LATEX_COMMANDS: readonly [RegExp, string][] = [
  [/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1 by $2'],
  [/\\sqrt\{([^{}]*)\}/g, 'square root of $1'],
  [/\\text\{([^{}]*)\}/g, '$1'],
  [/\\mathrm\{([^{}]*)\}/g, '$1'],
  [/\\mathbf\{([^{}]*)\}/g, '$1'],
  [/\\operatorname\{([^{}]*)\}/g, '$1'],
  [/\\times\b/g, ' times '],
  [/\\cdot\b/g, ' times '],
  [/\\div\b/g, ' divided by '],
  [/\\pm\b/g, ' plus minus '],
  [/\\leq?\b/g, ' less than or equal to '],
  [/\\geq?\b/g, ' greater than or equal to '],
  [/\\neq\b/g, ' not equal to '],
  [/\\approx\b/g, ' approximately '],
  [/\\pi\b/g, ' pi '],
  [/\\theta\b/g, ' theta '],
  [/\\alpha\b/g, ' alpha '],
  [/\\beta\b/g, ' beta '],
  [/\\Delta\b/g, ' delta '],
  [/\^\{?2\}?/g, ' squared'],
  [/\^\{?3\}?/g, ' cubed'],
  [/\^/g, ' to the power '],
]

/** Lightweight LaTeX -> spoken words for inline/display math. */
function latexToSpeech(formula: string): string {
  let out = formula
  for (const [pattern, replacement] of LATEX_COMMANDS) {
    out = out.replace(pattern, replacement)
  }
  // Unknown control words and grouping braces should not be read aloud.
  out = out.replace(/\\[a-zA-Z]+/g, ' ')
  out = out.replace(/[{}]/g, ' ')
  return out
}

function normaliseProse(input: string): string {
  let out = stripEmDashes(input.replace(/\r\n?/g, '\n'))

  // Fenced code, mermaid diagrams and block math are visual, not speakable.
  out = out.replace(/```[\s\S]*?```/g, '\n')
  out = out.replace(/\$\$([\s\S]*?)\$\$/g, (_match, formula: string) => ` ${latexToSpeech(formula)} `)
  out = out.replace(/\\\[([\s\S]*?)\\\]/g, (_match, formula: string) => ` ${latexToSpeech(formula)} `)
  out = out.replace(/\$([^$\n]+?)\$/g, (_match, formula: string) => ` ${latexToSpeech(formula)} `)
  out = out.replace(/\\\(([\s\S]*?)\\\)/g, (_match, formula: string) => ` ${latexToSpeech(formula)} `)

  // Images, links, citations and raw HTML.
  out = out.replace(/!\[([^\]]*)\]\([^)]*\)/g, ' $1 ')
  out = out.replace(/\[([^\]]+)\]\((?:[^)]*)\)/g, '$1')
  out = out.replace(/https?:\/\/\S+/g, ' ')
  out = out.replace(/<[^>]+>/g, ' ')
  out = out.replace(/\[\s*S\d+(?:\s*,\s*S?\d+)*\s*\]/gi, ' ')
  out = out.replace(/\[\^[^\]]*\]/g, ' ')

  // Per-line block syntax: headings, quotes, list markers, rules, tables.
  const lines = out.split('\n').map((line) => {
    let clean = line
    if (/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(clean)) return ''
    if (/^\s*(?:[-*_]\s*){3,}$/.test(clean)) return ''
    clean = clean.replace(/^\s{0,3}#{1,6}\s+/, '')
    clean = clean.replace(/^\s*(?:>\s*)+/, '')
    clean = clean.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '')
    if (clean.includes('|')) {
      clean = clean.replace(/\|/g, ', ')
    }
    return clean
  })
  out = lines.join('\n')

  // Inline formatting.
  out = out.replace(/`([^`\n]+)`/g, '$1')
  out = out.replace(/(\*\*|__|~~)/g, '')
  out = out.replace(/\*([^*\n]+)\*/g, '$1')
  out = out.replace(/(^|\s)_([^_\n]+)_(?=\s|[.,!?;:]|$)/g, '$1$2')
  out = out.replace(/[>*#`~]/g, ' ')
  out = out.replace(EMOJI, ' ')

  // Whitespace and punctuation cleanup.
  out = out
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/,(\s*,)+/g, ',')
    .replace(/([.!?]){2,}/g, '$1')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  return out
}

/** Cuts at the last sentence boundary within `max`, else the last whitespace. */
function truncateAtBoundary(text: string, max: number): SpokenReply {
  if (text.length <= max) return { text, truncated: false }
  const slice = text.slice(0, max)
  let cut = -1
  const sentenceEnd = /[.!?।…](?=\s|$)/g
  let match: RegExpExecArray | null
  while ((match = sentenceEnd.exec(slice)) !== null) {
    cut = match.index + match[0].length
  }
  if (cut < max * 0.5) {
    cut = Math.max(slice.lastIndexOf(' '), slice.lastIndexOf('\n'))
  }
  if (cut <= 0) cut = max
  return { text: slice.slice(0, cut).trim(), truncated: true }
}

/** Clean, bounded Hinglish speech text for one markdown reply. */
export function replyToSpeech(markdown: string): SpokenReply {
  const text = normaliseProse(markdown)
  if (!/[\p{L}\p{N}]/u.test(text)) return { text: '', truncated: false }
  return truncateAtBoundary(text, MAX_SPEECH_CHARS)
}
