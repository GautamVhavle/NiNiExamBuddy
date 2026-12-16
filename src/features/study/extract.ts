// src/features/study/extract.ts, browser-side document extraction for chat
// attachments (Task 6.2): PDF (unpdf, per page), DOCX (mammoth) and TXT/MD.
// Heavy libraries are dynamically imported only when a matching file is
// attached. Long PDFs yield to the main thread between pages so attaching a
// 40-page file never blocks the UI > 200 ms. Scanned PDFs (average < 50
// chars/page) come back with `needsOcr: true`; `renderPdfPagesAsImages` turns
// their first pages into JPEG files for vision input (Review Focus 1).
import { LIMITS } from '@shared/limits'
import type { getDocumentProxy } from 'unpdf'
import { copy } from '@/copy'

export type StudyDocKind = 'pdf' | 'docx' | 'text'

export type ExtractedDocument = {
  kind: StudyDocKind
  text: string
  pages?: number
  pageTexts?: string[]
  needsOcr: boolean
  /** True when `text` was cut at `LIMITS.docMaxChars`. */
  truncated: boolean
}

export type ExtractPageProgress = { page: number; total: number }

export type ExtractDocumentOptions = {
  /** Called as each PDF page starts extracting (1-based). */
  onProgress?: (progress: ExtractPageProgress) => void
  signal?: AbortSignal
}

export type DocExtractErrorCode = 'unsupported' | 'too-large' | 'unreadable' | 'empty' | 'timeout'

/** Typed extraction failure carrying a user-safe Hinglish message. */
export class DocExtractError extends Error {
  readonly code: DocExtractErrorCode

  constructor(code: DocExtractErrorCode, message: string) {
    super(message)
    this.name = 'DocExtractError'
    this.code = code
  }
}

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const TEXT_MIMES = new Set(['text/plain', 'text/markdown', 'text/x-markdown'])
const TEXT_EXTENSIONS = new Set(['txt', 'md', 'markdown'])
const OCR_MIN_AVG_CHARS_PER_PAGE = 50
const RENDER_MAX_EDGE_PX = 1600
const RENDER_MAX_SCALE = 4
const RENDER_JPEG_QUALITY = 0.82
const PDF_MAX_IMAGE_PIXELS = 16_777_216
// pdf.js and mammoth have no timeout of their own: a malformed file can leave an
// operation pending forever and the upload chip stuck on "Padh raha hoon…".
const PDF_OPEN_TIMEOUT_MS = 20_000
const PDF_PAGE_TIMEOUT_MS = 15_000
const PDF_RENDER_PAGE_TIMEOUT_MS = 20_000
const DOCX_TIMEOUT_MS = 20_000

class ExtractTimeoutError extends Error {
  constructor() {
    super('extraction timed out')
    this.name = 'ExtractTimeoutError'
  }
}

function abortError(): DOMException {
  return new DOMException('Aborted', 'AbortError')
}

/**
 * Races a library promise against a timeout and the caller's abort signal.
 * The losing promise's eventual result is ignored (its rejection is handled).
 */
function raceOperation<T>(
  operation: Promise<T>,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<T> {
  if (signal?.aborted) {
    void operation.catch(() => undefined)
    return Promise.reject(abortError())
  }
  return new Promise<T>((resolve, reject) => {
    let settled = false
    const finish = (settle: () => void): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
      settle()
    }
    const onAbort = (): void => finish(() => reject(abortError()))
    const timer = setTimeout(() => finish(() => reject(new ExtractTimeoutError())), timeoutMs)
    signal?.addEventListener('abort', onAbort, { once: true })
    operation.then(
      (value) => finish(() => resolve(value)),
      (error: unknown) => finish(() => reject(error)),
    )
  })
}

function timeoutError(): DocExtractError {
  return new DocExtractError('timeout', copy.attachments.errors.timeout)
}

type PdfDocument = Awaited<ReturnType<typeof getDocumentProxy>>

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase()
}

/** Coarse document kind from MIME + extension (`application/pdf` or `.pdf`, …), else null. */
export function documentKindOf(file: Pick<File, 'name' | 'type'>): StudyDocKind | null {
  const type = file.type.toLowerCase()
  const extension = extensionOf(file.name)
  if (type === 'application/pdf' || extension === 'pdf') return 'pdf'
  if (type === DOCX_MIME || extension === 'docx') return 'docx'
  if (TEXT_MIMES.has(type) || TEXT_EXTENSIONS.has(extension)) return 'text'
  return null
}

/** True for PDF / DOCX / TXT / MD files accepted by the chat composer. */
export function isDocumentFile(file: Pick<File, 'name' | 'type'>): boolean {
  return documentKindOf(file) !== null
}

/** Max upload size in whole MB for `errors.tooBig`. */
export function docMaxMb(): string {
  return String(Math.round(LIMITS.docMaxBytes / 1_000_000))
}

function tooLargeMessage(): string {
  return copy.errors.tooBig.replace('{mb}', docMaxMb())
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
}

/**
 * Lets the browser paint and handle input between heavy pages. A macrotask
 * (`setTimeout 0`) rather than `scheduler.yield()`: the prioritised yield
 * continuation starved React's progress-chip renders, so the chip jumped
 * straight from "Padh raha hoon…" to "p.40/40".
 */
export async function yieldToMain(): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0)
  })
}

function capText(raw: string): string {
  return raw.length > LIMITS.docMaxChars ? raw.slice(0, LIMITS.docMaxChars) : raw
}

type MammothLike = {
  extractRawText: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>
}

function resolveMammothModule(imported: unknown): MammothLike {
  if (typeof imported === 'object' && imported !== null) {
    const record = imported as Record<string, unknown>
    const candidate = 'extractRawText' in record ? imported : record.default
    if (
      typeof candidate === 'object' &&
      candidate !== null &&
      typeof (candidate as { extractRawText?: unknown }).extractRawText === 'function'
    ) {
      return candidate as MammothLike
    }
  }
  throw new DocExtractError('unreadable', copy.attachments.errors.unreadable)
}

async function extractPlainText(
  file: File,
  options?: ExtractDocumentOptions,
): Promise<ExtractedDocument> {
  throwIfAborted(options?.signal)
  let raw: string
  try {
    raw = await file.text()
  } catch {
    throw new DocExtractError('unreadable', copy.attachments.errors.unreadable)
  }
  throwIfAborted(options?.signal)
  const text = capText(raw).trim()
  if (text.length === 0) {
    throw new DocExtractError('empty', copy.attachments.errors.empty)
  }
  return {
    kind: 'text',
    text,
    needsOcr: false,
    truncated: raw.length > LIMITS.docMaxChars,
  }
}

async function extractDocx(
  file: File,
  options?: ExtractDocumentOptions,
): Promise<ExtractedDocument> {
  throwIfAborted(options?.signal)
  let raw: string
  try {
    const imported: unknown = await import('mammoth')
    const mammoth = resolveMammothModule(imported)
    throwIfAborted(options?.signal)
    const arrayBuffer = await file.arrayBuffer()
    throwIfAborted(options?.signal)
    const result = await raceOperation(
      mammoth.extractRawText({ arrayBuffer }),
      DOCX_TIMEOUT_MS,
      options?.signal,
    )
    raw = typeof result.value === 'string' ? result.value : ''
  } catch (error) {
    if (error instanceof DocExtractError || isAbortError(error)) throw error
    if (error instanceof ExtractTimeoutError) throw timeoutError()
    throw new DocExtractError('unreadable', copy.attachments.errors.unreadable)
  }
  const text = capText(raw).trim()
  if (text.length === 0) {
    throw new DocExtractError('empty', copy.attachments.errors.empty)
  }
  return {
    kind: 'docx',
    text,
    needsOcr: false,
    truncated: raw.length > LIMITS.docMaxChars,
  }
}

function pageTextFromItems(items: readonly unknown[]): string {
  let text = ''
  for (const item of items) {
    if (typeof item !== 'object' || item === null) continue
    const record = item as { str?: unknown; hasEOL?: unknown }
    if (typeof record.str !== 'string') continue
    text += record.str + (record.hasEOL === true ? '\n' : '')
  }
  return text
    .replace(/[^\S\n]+/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

async function extractPdf(
  file: File,
  options?: ExtractDocumentOptions,
): Promise<ExtractedDocument> {
  throwIfAborted(options?.signal)
  let pdf: PdfDocument | null = null
  try {
    const { getDocumentProxy: openPdf } = await import('unpdf')
    throwIfAborted(options?.signal)
    const bytes = new Uint8Array(await file.arrayBuffer())
    throwIfAborted(options?.signal)
    pdf = await raceOperation(
      openPdf(bytes, { maxImageSize: PDF_MAX_IMAGE_PIXELS }),
      PDF_OPEN_TIMEOUT_MS,
      options?.signal,
    )
    const total = pdf.numPages
    const pageTexts: string[] = new Array<string>(total).fill('')
    let fullChars = 0
    let keptChars = 0
    let cutByPage = false

    for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
      throwIfAborted(options?.signal)
      options?.onProgress?.({ page: pageNumber, total })
      const page = await raceOperation(
        pdf.getPage(pageNumber),
        PDF_PAGE_TIMEOUT_MS,
        options?.signal,
      )
      const content = await raceOperation(
        page.getTextContent(),
        PDF_PAGE_TIMEOUT_MS,
        options?.signal,
      )
      const normalized = pageTextFromItems(content.items)
      page.cleanup()
      fullChars += normalized.length
      if (normalized.length > 0 && keptChars < LIMITS.docMaxChars) {
        const room = LIMITS.docMaxChars - keptChars
        const slice = normalized.slice(0, room)
        pageTexts[pageNumber - 1] = slice
        keptChars += slice.length
        if (slice.length < normalized.length) cutByPage = true
      } else if (normalized.length > 0) {
        cutByPage = true
      }
      await yieldToMain()
    }

    const joined = pageTexts.join('\n\n').trim()
    const text = capText(joined)
    const truncated = cutByPage || fullChars > LIMITS.docMaxChars || joined.length > text.length
    const needsOcr =
      total > 0 ? fullChars / total < OCR_MIN_AVG_CHARS_PER_PAGE : false
    return {
      kind: 'pdf',
      text,
      pages: total,
      pageTexts,
      needsOcr,
      truncated,
    }
  } catch (error) {
    if (error instanceof DocExtractError || isAbortError(error)) throw error
    if (error instanceof ExtractTimeoutError) throw timeoutError()
    throw new DocExtractError('unreadable', copy.attachments.errors.unreadable)
  } finally {
    if (pdf) {
      await pdf.loadingTask.destroy().catch(() => undefined)
    }
  }
}

/**
 * Extracts text from a PDF, DOCX, TXT or MD file entirely in the browser.
 * PDFs are read page-by-page with a main-thread yield between pages; text is
 * capped at `LIMITS.docMaxChars`. Throws `DocExtractError` with Hinglish copy.
 */
export async function extractDocument(
  file: File,
  options?: ExtractDocumentOptions,
): Promise<ExtractedDocument> {
  const kind = documentKindOf(file)
  if (!kind) throw new DocExtractError('unsupported', copy.errors.unsupportedFile)
  if (file.size > LIMITS.docMaxBytes) {
    throw new DocExtractError('too-large', tooLargeMessage())
  }
  if (kind === 'pdf') return extractPdf(file, options)
  if (kind === 'docx') return extractDocx(file, options)
  return extractPlainText(file, options)
}

/**
 * Renders the first `maxPages` pages of a PDF to JPEG `File`s (max edge 1600 px,
 * q≈0.82) in the browser via unpdf's DOM-canvas renderer. Used by the scanned
 * PDF CTA: "Pages ko photo bana ke bhej" (Review Focus 1).
 */
export async function renderPdfPagesAsImages(file: File, maxPages = 4): Promise<File[]> {
  if (documentKindOf(file) !== 'pdf') {
    throw new DocExtractError('unsupported', copy.errors.unsupportedFile)
  }
  if (file.size > LIMITS.docMaxBytes) {
    throw new DocExtractError('too-large', tooLargeMessage())
  }
  let pdf: PdfDocument | null = null
  try {
    const { getDocumentProxy: openPdf, renderPageAsImage } = await import('unpdf')
    const bytes = new Uint8Array(await file.arrayBuffer())
    pdf = await raceOperation(
      openPdf(bytes, { maxImageSize: PDF_MAX_IMAGE_PIXELS }),
      PDF_OPEN_TIMEOUT_MS,
    )
    const total = pdf.numPages
    const count = Math.max(0, Math.min(Math.floor(maxPages), total))
    const files: File[] = []

    for (let pageNumber = 1; pageNumber <= count; pageNumber += 1) {
      const page = await raceOperation(pdf.getPage(pageNumber), PDF_PAGE_TIMEOUT_MS)
      const base = page.getViewport({ scale: 1 })
      const maxEdge = Math.max(base.width, base.height)
      const scale =
        maxEdge > 0 ? Math.min(RENDER_MAX_SCALE, RENDER_MAX_EDGE_PX / maxEdge) : 1.5
      const rendered = await raceOperation(
        renderPageAsImage(pdf, pageNumber, {
          scale,
          format: 'jpeg',
          quality: RENDER_JPEG_QUALITY,
        }),
        PDF_RENDER_PAGE_TIMEOUT_MS,
      )
      const jpeg = rendered instanceof Uint8Array ? rendered : new Uint8Array(rendered)
      const copyBytes = new Uint8Array(jpeg)
      files.push(
        new File([copyBytes], `page-${pageNumber}.jpg`, {
          type: 'image/jpeg',
          lastModified: Date.now(),
        }),
      )
      await yieldToMain()
    }

    return files
  } catch (error) {
    if (error instanceof DocExtractError) throw error
    if (error instanceof ExtractTimeoutError) {
      throw new DocExtractError('timeout', copy.attachments.errors.scanRender)
    }
    throw new DocExtractError('unreadable', copy.attachments.errors.scanRender)
  } finally {
    if (pdf) {
      await pdf.loadingTask.destroy().catch(() => undefined)
    }
  }
}
