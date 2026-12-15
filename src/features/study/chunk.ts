// src/features/study/chunk.ts — splits a saved StudyDoc into retrieval chunks
// (docs/ai-engineering.md §7): ~LIMITS.chunkChars with LIMITS.chunkOverlap,
// paragraph → sentence → word boundaries, page-scoped when `pageTexts` is
// present so every chunk carries a `p.N` locator. Chunk refs are 1-based and
// stable for a given document (`id = docId:ref`); retrieval (Task 6.3) maps
// them to `S1…` context refs in rank order.
import { LIMITS } from '@shared/limits'
import type { DocChunk, StudyDoc } from '@/lib/db'

const MIN_BREAK_SHARE = 0.55
const SENTENCE_END = /[.!?।](?=\s)/g

function normalizeText(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Prefer a paragraph, then line, then sentence, then word boundary in the tail of the window. */
function findBreakIndex(text: string, start: number, limit: number): number {
  const span = limit - start
  const minBreak = start + Math.floor(span * MIN_BREAK_SHARE)
  const search = text.slice(minBreak, limit)
  if (search.length === 0) return limit

  const paragraph = search.lastIndexOf('\n\n')
  if (paragraph !== -1) return minBreak + paragraph + 2

  const line = search.lastIndexOf('\n')
  if (line !== -1) return minBreak + line + 1

  SENTENCE_END.lastIndex = 0
  let sentence = -1
  let match = SENTENCE_END.exec(search)
  while (match !== null) {
    sentence = match.index + 1
    match = SENTENCE_END.exec(search)
  }
  if (sentence !== -1) return minBreak + sentence

  const space = search.lastIndexOf(' ')
  if (space !== -1) return minBreak + space + 1
  return limit
}

/** Start the next chunk inside the overlap tail, snapped forward to a clean boundary when one exists. */
function findOverlapStart(text: string, end: number, overlap: number): number {
  const rawStart = Math.max(0, end - overlap)
  if (rawStart === 0) return 0
  const window = text.slice(rawStart, end)
  if (window.length === 0) return end

  const newline = window.indexOf('\n')
  if (newline !== -1) return rawStart + newline + 1

  SENTENCE_END.lastIndex = 0
  const sentence = SENTENCE_END.exec(window)
  if (sentence !== null) return rawStart + sentence.index + 1

  const space = window.indexOf(' ')
  if (space !== -1) return rawStart + space + 1
  return rawStart
}

function splitText(text: string, maxChars: number, overlap: number): string[] {
  const pieces: string[] = []
  const length = text.length
  let start = 0
  while (start < length) {
    const hardEnd = Math.min(start + maxChars, length)
    const end = hardEnd < length ? findBreakIndex(text, start, hardEnd) : hardEnd
    const safeEnd = end > start ? end : hardEnd
    const piece = text.slice(start, safeEnd).trim()
    if (piece.length > 0) pieces.push(piece)
    if (safeEnd >= length) break
    const nextStart = Math.min(safeEnd, Math.max(start + 1, findOverlapStart(text, safeEnd, overlap)))
    start = nextStart > start && nextStart < safeEnd ? nextStart : Math.max(start + 1, safeEnd - overlap)
  }
  return pieces
}

/**
 * Chunks `doc` for MiniSearch retrieval. With `pageTexts` (PDF), pages are
 * chunked separately and never crossed, each chunk labelled `p.N`; otherwise
 * `doc.text` is chunked with no locator. Empty pages/chunks are skipped.
 */
export function chunkDocument(doc: StudyDoc, pageTexts?: string[]): DocChunk[] {
  const chunks: DocChunk[] = []
  let ref = 0

  const pushFrom = (raw: string, locator?: string): void => {
    const text = normalizeText(raw)
    if (text.length === 0) return
    for (const piece of splitText(text, LIMITS.chunkChars, LIMITS.chunkOverlap)) {
      ref += 1
      const chunk: DocChunk = {
        id: `${doc.id}:${ref}`,
        docId: doc.id,
        notebookId: doc.notebookId,
        threadId: doc.threadId,
        ref,
        text: piece,
      }
      if (locator !== undefined) chunk.locator = locator
      chunks.push(chunk)
    }
  }

  if (pageTexts !== undefined && pageTexts.length > 0) {
    pageTexts.forEach((pageText, index) => {
      pushFrom(pageText ?? '', `p.${index + 1}`)
    })
  } else {
    pushFrom(doc.text)
  }

  return chunks
}
