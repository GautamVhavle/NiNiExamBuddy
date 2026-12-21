// src/features/chat/AttachmentChips.tsx, Prompt Input attachment chips + the
// chat drag-drop overlay (docs/ai-elements.md §4.5). Chips wrap the AI Elements
// Attachment primitives: thumbnail (image), document states (extracting page
// progress, ready with pages/truncation note, scanned → pages-to-photos CTA,
// error), a 44 px labelled remove button and AnimatePresence enter/exit per
// design-system §3. Task 6.2 adds document drafts.
import type { FileUIPart } from 'ai'
import { AnimatePresence, motion } from 'motion/react'
import {
  CameraIcon,
  CheckIcon,
  FileDownIcon,
  FileTextIcon,
  FileTypeIcon,
  ImageIcon,
  ImageOffIcon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { LIMITS } from '@shared/limits'
import type { AttachmentRef } from '@shared/types'
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from '@/components/ui/attachment'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Spinner } from '@/components/ui/spinner'
import { copy, pickLine } from '@/copy'
import type { ExtractPageProgress, StudyDocKind } from '@/features/study/extract'
import { presets, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'

export type ImageAttachmentDraft = {
  id: string
  kind: 'image'
  name: string
  status: 'processing' | 'ready' | 'error'
  /** Object URL used for the live thumbnail while compressing. */
  previewUrl?: string
  /** Compressed JPEG data URL once ready. */
  dataUrl?: string
  mediaType?: 'image/jpeg'
  bytes?: number
  /** 0–100 from browser-image-compression. */
  progress?: number
  /** Friendly Hinglish error when `status === 'error'`. */
  error?: string
}

/** Document attachments: extracted in the browser and saved to Dexie (Task 6.2). */
export type DocumentAttachmentDraft = {
  id: string
  kind: 'document'
  name: string
  status: 'processing' | 'ready' | 'needsOcr' | 'error'
  docKind?: StudyDocKind
  bytes?: number
  pages?: number
  /** Text hit `LIMITS.docMaxChars`; the chip shows the truncation note. */
  truncated?: boolean
  /** 1-based extraction progress while `status === 'processing'`. */
  progress?: ExtractPageProgress
  error?: string
  /** Saved `StudyDoc` id once extraction finished. */
  docId?: string
  /** Original bytes kept while extracting and for the scanned → photos CTA. */
  file?: File
  /** True while rendering scanned pages to JPEGs. */
  converting?: boolean
  /** Picked from Stash (already persisted), removing the chip must not delete the doc. */
  fromStash?: boolean
}

export type AttachmentDraft = ImageAttachmentDraft | DocumentAttachmentDraft

export type AttachmentChipsProps = {
  attachments: readonly AttachmentDraft[]
  onRemove: (id: string) => void
  /** Scanned PDF CTA: render the first pages as JPEG attachments. */
  onConvertScanned?: (attachment: DocumentAttachmentDraft) => void
  className?: string
}

export type DropOverlayProps = {
  open: boolean
  className?: string
}

const BYTE_KB = 1024
const BYTE_MB = BYTE_KB * 1024
const CHAR_FORMAT = new Intl.NumberFormat('en-IN')

/** Counts images that occupy one of the `imagesPerMessage` slots. */
export function countActiveAttachments(attachments: readonly AttachmentDraft[]): number {
  return attachments.filter(
    (attachment) => attachment.kind === 'image' && attachment.status !== 'error',
  ).length
}

/** Ready images as AI SDK file parts (`{ type: 'file', mediaType, url, filename }`). */
export function attachmentsToFileParts(attachments: readonly AttachmentDraft[]): FileUIPart[] {
  const parts: FileUIPart[] = []
  for (const attachment of attachments) {
    if (attachment.kind !== 'image') continue
    if (attachment.status !== 'ready' || !attachment.dataUrl) continue
    parts.push({
      type: 'file',
      mediaType: attachment.mediaType ?? 'image/jpeg',
      url: attachment.dataUrl,
      filename: attachment.name,
    })
  }
  return parts
}

/** Extracted documents as outgoing message `AttachmentRef`s (ready or scanned). */
export function attachmentsToDocRefs(attachments: readonly AttachmentDraft[]): AttachmentRef[] {
  const refs: AttachmentRef[] = []
  for (const attachment of attachments) {
    if (attachment.kind !== 'document') continue
    if (attachment.status !== 'ready' && attachment.status !== 'needsOcr') continue
    if (!attachment.docId) continue
    const ref: AttachmentRef = {
      docId: attachment.docId,
      name: attachment.name,
      kind: attachment.docKind ?? 'text',
    }
    if (typeof attachment.pages === 'number' && attachment.pages > 0) ref.pages = attachment.pages
    refs.push(ref)
  }
  return refs
}

function formatBytes(bytes: number | undefined): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < BYTE_KB) return `${Math.round(bytes)} B`
  if (bytes < BYTE_MB) return `${Math.round(bytes / BYTE_KB)} KB`
  return `${(bytes / BYTE_MB).toFixed(1)} MB`
}

function imageDescription(attachment: ImageAttachmentDraft): string {
  if (attachment.status === 'error') {
    return attachment.error?.trim() || copy.errors.imageUnreadable
  }
  if (attachment.status === 'processing') {
    const percent =
      typeof attachment.progress === 'number' && attachment.progress > 0
        ? Math.min(100, Math.round(attachment.progress))
        : null
    return percent === null
      ? copy.attachments.compressing
      : copy.attachments.compressingProgress.replace('{percent}', String(percent))
  }
  const size = formatBytes(attachment.bytes)
  return size
    ? copy.attachments.readyMeta.replace('{size}', size)
    : copy.attachments.readyState
}

function progressPercent(attachment: AttachmentDraft): number | null {
  if (attachment.status !== 'processing') return null
  if (attachment.kind === 'image') {
    if (typeof attachment.progress !== 'number' || !Number.isFinite(attachment.progress)) {
      return null
    }
    return Math.max(0, Math.min(100, Math.round(attachment.progress)))
  }
  const progress = attachment.progress
  if (!progress || !Number.isFinite(progress.total) || progress.total <= 0) return null
  if (!Number.isFinite(progress.page)) return null
  return Math.max(0, Math.min(100, Math.round((progress.page / progress.total) * 100)))
}

function documentExtension(attachment: DocumentAttachmentDraft): string | null {
  if (attachment.docKind) return copy.attachments.extension[attachment.docKind]
  const match = /\.([a-z0-9]{2,4})$/i.exec(attachment.name.trim())
  return match?.[1] ? match[1].toUpperCase() : null
}

function isDocxAttachment(attachment: DocumentAttachmentDraft): boolean {
  return attachment.docKind === 'docx' || /\.docx$/i.test(attachment.name.trim())
}

function documentMeta(attachment: DocumentAttachmentDraft): string {
  const kind = copy.attachments.kind[attachment.docKind ?? 'text']
  const size = formatBytes(attachment.bytes)
  const pages =
    typeof attachment.pages === 'number' && attachment.pages > 0
      ? copy.attachments.pages.replace('{n}', String(attachment.pages))
      : null
  if (pages && size) {
    return copy.attachments.docMeta
      .replace('{kind}', kind)
      .replace('{pages}', pages)
      .replace('{size}', size)
  }
  if (pages) return copy.attachments.docMetaPages.replace('{kind}', kind).replace('{pages}', pages)
  if (size) return copy.attachments.docMetaNoPages.replace('{kind}', kind).replace('{size}', size)
  return kind
}

function documentDescription(attachment: DocumentAttachmentDraft): string {
  if (attachment.status === 'error') {
    return attachment.error?.trim() || copy.attachments.errors.unreadable
  }
  if (attachment.status === 'processing') {
    const progress = attachment.progress
    if (progress && progress.total > 0) {
      return copy.empty.loading.docExtraction[0]
        .replace('{n}', String(progress.page))
        .replace('{total}', String(progress.total))
    }
    return copy.attachments.extracting
  }
  if (attachment.converting) return copy.attachments.scanConverting
  if (attachment.status === 'needsOcr') return copy.attachments.docScanned
  return documentMeta(attachment)
}

function AttachmentChip({
  attachment,
  onRemove,
  onConvertScanned,
}: {
  attachment: AttachmentDraft
  onRemove: (id: string) => void
  onConvertScanned?: (attachment: DocumentAttachmentDraft) => void
}) {
  const isDoc = attachment.kind === 'document'
  const processing = attachment.status === 'processing'
  const converting = isDoc && attachment.converting === true
  const failed = attachment.status === 'error'
  const needsOcr = isDoc && attachment.status === 'needsOcr' && !converting
  const thumbnail =
    attachment.kind === 'image' ? (attachment.dataUrl ?? attachment.previewUrl) : undefined
  const state = failed ? 'error' : processing || converting ? 'processing' : needsOcr ? 'idle' : 'done'
  const ready = state === 'done'
  const name = attachment.name.trim() || copy.attachments.fileFallback
  const removeLabel = isDoc
    ? copy.attachments.removeDocLabel.replace('{name}', name)
    : copy.attachments.removeLabel.replace('{name}', name)
  const description = isDoc ? documentDescription(attachment) : imageDescription(attachment)
  const extension = isDoc ? documentExtension(attachment) : null
  const docx = isDoc && isDocxAttachment(attachment)
  const progress = progressPercent(attachment)
  const truncatedNote =
    isDoc && attachment.status === 'ready' && attachment.truncated
      ? copy.attachments.docTruncated.replace('{n}', CHAR_FORMAT.format(LIMITS.docMaxChars))
      : null
  const mediaLabel =
    processing && isDoc
      ? copy.attachments.extracting
      : converting
        ? copy.attachments.scanConverting
        : copy.attachments.compressing

  return (
    <Attachment
      size="sm"
      state={state}
      data-attachment-id={attachment.id}
      data-attachment-status={attachment.status}
      data-attachment-kind={attachment.kind}
      className={cn('max-w-full', failed && 'items-start')}
    >
      <AttachmentMedia
        variant={thumbnail ? 'image' : 'icon'}
        className="rounded-lg border border-border"
      >
        {thumbnail ? (
          <img src={thumbnail} alt="" draggable={false} decoding="async" />
        ) : failed && !isDoc ? (
          <ImageOffIcon aria-hidden="true" />
        ) : isDoc ? (
          docx ? (
            <FileTypeIcon aria-hidden="true" />
          ) : (
            <FileTextIcon aria-hidden="true" />
          )
        ) : (
          <ImageIcon aria-hidden="true" />
        )}
        {processing || converting ? (
          <span className="absolute inset-0 flex items-center justify-center bg-background/55">
            <Spinner aria-label={mediaLabel} className="size-4" />
          </span>
        ) : null}
      </AttachmentMedia>
      <AttachmentContent className="max-w-full sm:max-w-72">
        <div className="flex min-w-0 items-center gap-1.5">
          <AttachmentTitle
            title={name}
            className="min-w-0 flex-1 overflow-hidden text-clip whitespace-normal wrap-break-word [overflow-wrap:anywhere] line-clamp-2 sm:line-clamp-1 sm:whitespace-nowrap sm:text-ellipsis"
          >
            {name}
          </AttachmentTitle>
          {extension ? (
            <span
              data-slot="attachment-extension"
              aria-hidden="true"
              className="shrink-0 rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-xs leading-none font-bold tracking-wide text-muted-foreground"
            >
              {extension}
            </span>
          ) : null}
          {ready ? (
            <span
              data-slot="attachment-ready"
              className="inline-flex shrink-0 items-center text-success"
            >
              <CheckIcon aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
              <span className="sr-only">{copy.attachments.readyState}</span>
            </span>
          ) : null}
        </div>
        <AttachmentDescription
          className={cn(
            (failed || isDoc) && 'min-w-0 whitespace-normal [overflow-wrap:anywhere]',
          )}
        >
          {description}
        </AttachmentDescription>
        {progress !== null && progress > 0 ? (
          <div data-slot="attachment-progress" aria-hidden="true" className="mt-1.5 w-full">
            <Progress value={progress} className="w-full gap-0" />
          </div>
        ) : null}
        {truncatedNote ? (
          <span
            data-slot="attachment-note"
            className="mt-0.5 block min-w-0 text-xs text-muted-foreground wrap-break-word [overflow-wrap:anywhere]"
          >
            {truncatedNote}
          </span>
        ) : null}
        {isDoc && (needsOcr || converting) && onConvertScanned ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-slot="scan-to-photos"
            className="mt-1.5 min-h-11 max-w-full gap-1.5 whitespace-normal px-2.5 text-left text-xs"
            disabled={converting}
            onClick={() => onConvertScanned(attachment)}
          >
            {converting ? (
              <Spinner aria-hidden="true" className="size-3.5 shrink-0" />
            ) : (
              <CameraIcon aria-hidden="true" className="size-3.5 shrink-0" />
            )}
            <span className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">
              {copy.attachments.scanToPhotos}
            </span>
          </Button>
        ) : null}
      </AttachmentContent>
      <AttachmentActions>
        <AttachmentAction
          aria-label={removeLabel}
          title={removeLabel}
          className="relative size-11 shrink-0 pointer-fine:size-8 pointer-fine:after:absolute pointer-fine:after:-inset-1.5 pointer-fine:after:content-['']"
          onClick={() => onRemove(attachment.id)}
        >
          <XIcon aria-hidden="true" className="size-4" />
        </AttachmentAction>
      </AttachmentActions>
    </Attachment>
  )
}

export function AttachmentChips({
  attachments,
  onRemove,
  onConvertScanned,
  className,
}: AttachmentChipsProps) {
  const { reduced } = useMotionPrefs()
  const hasDocs = attachments.some((attachment) => attachment.kind === 'document')

  return (
    <ul
      data-slot="attachment-chips"
      aria-label={hasDocs ? copy.attachments.docListLabel : copy.attachments.listLabel}
      className={cn(
        'm-0 flex min-w-0 list-none flex-wrap items-center gap-2 p-0',
        className,
      )}
    >
      <AnimatePresence initial={false}>
        {attachments.map((attachment) => (
          <motion.li
            key={attachment.id}
            layout
            variants={presets.pop}
            initial={reduced ? false : 'hidden'}
            animate="visible"
            exit="exit"
            className="flex max-w-full min-w-0"
          >
            <AttachmentChip
              attachment={attachment}
              onRemove={onRemove}
              onConvertScanned={onConvertScanned}
            />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}

/** Chat-stage drop overlay: a dashed paper sheet shown while dragging files over chat. */
export function DropOverlay({ open, className }: DropOverlayProps) {
  const copyTone = useSettings((state) => state.copyTone)
  const headline = pickLine(copy.composer.dropOverlay.headlines, `drop-overlay:${copyTone}`)

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="drop-overlay"
          data-slot="drop-overlay"
          role="status"
          aria-live="polite"
          aria-atomic="true"
          variants={presets.fadeSwap}
          initial="initial"
          animate="animate"
          exit="exit"
          className={cn(
            'pointer-events-none absolute inset-0 z-overlay flex items-center justify-center bg-paper/70 p-4',
            className,
          )}
        >
          <div className="flex min-w-0 max-w-sm flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary bg-card px-6 py-7 text-center shadow-ink">
            <span
              aria-hidden="true"
              className="flex size-12 items-center justify-center rounded-xl border-2 border-foreground/80 bg-hl-1 text-hl-ink"
            >
              <FileDownIcon aria-hidden="true" className="size-6" />
            </span>
            <p className="min-w-0 font-display text-2xl leading-tight text-foreground wrap-break-word [overflow-wrap:anywhere]">
              {headline}
            </p>
            <p className="min-w-0 font-hand text-sm font-bold text-muted-foreground wrap-break-word [overflow-wrap:anywhere]">
              {copy.composer.dropOverlay.hint}
            </p>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
