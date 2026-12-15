// src/features/chat/AttachmentChips.tsx — Prompt Input attachment chips + the
// chat drag-drop overlay (docs/ai-elements.md §4.5). Chips wrap the AI Elements
// Attachment primitives: thumbnail (image), processing/progress state, error
// state with Hinglish copy, and a 44 px labelled remove button. AnimatePresence
// handles enter/exit per design-system §3. Task 6.2 extends `AttachmentDraft`
// with documents.
import type { FileUIPart } from 'ai'
import { AnimatePresence, motion } from 'motion/react'
import { ImageIcon, ImageOffIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from '@/components/ui/attachment'
import { Spinner } from '@/components/ui/spinner'
import { copy } from '@/copy'
import { presets, useMotionPrefs } from '@/lib/motion'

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

/** Future document attachments (Task 6.2) join this union. */
export type AttachmentDraft = ImageAttachmentDraft

export type AttachmentChipsProps = {
  attachments: readonly AttachmentDraft[]
  onRemove: (id: string) => void
  className?: string
}

export type DropOverlayProps = {
  open: boolean
  className?: string
}

const BYTE_KB = 1024
const BYTE_MB = BYTE_KB * 1024

/** Counts attachments that occupy one of the `imagesPerMessage` slots. */
export function countActiveAttachments(attachments: readonly AttachmentDraft[]): number {
  return attachments.filter((attachment) => attachment.status !== 'error').length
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

function formatBytes(bytes: number | undefined): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < BYTE_KB) return `${Math.round(bytes)} B`
  if (bytes < BYTE_MB) return `${Math.round(bytes / BYTE_KB)} KB`
  return `${(bytes / BYTE_MB).toFixed(1)} MB`
}

function descriptionFor(attachment: AttachmentDraft): string {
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
  return copy.attachments.readyMeta.replace('{size}', formatBytes(attachment.bytes))
}

function AttachmentChip({
  attachment,
  onRemove,
}: {
  attachment: AttachmentDraft
  onRemove: (id: string) => void
}) {
  const processing = attachment.status === 'processing'
  const failed = attachment.status === 'error'
  const thumbnail =
    attachment.kind === 'image'
      ? (attachment.dataUrl ?? attachment.previewUrl)
      : undefined
  const state = failed ? 'error' : processing ? 'processing' : 'done'
  const name = attachment.name.trim() || copy.attachments.fileFallback
  const removeLabel = copy.attachments.removeLabel.replace('{name}', name)

  return (
    <Attachment
      size="sm"
      state={state}
      data-attachment-id={attachment.id}
      data-attachment-status={attachment.status}
      className={cn('max-w-full', failed && 'items-start')}
    >
      <AttachmentMedia variant={thumbnail ? 'image' : 'icon'}>
        {thumbnail ? (
          <img src={thumbnail} alt="" />
        ) : failed ? (
          <ImageOffIcon aria-hidden="true" />
        ) : (
          <ImageIcon aria-hidden="true" />
        )}
        {processing ? (
          <span className="absolute inset-0 flex items-center justify-center bg-background/55">
            <Spinner aria-label={copy.attachments.compressing} className="size-4" />
          </span>
        ) : null}
      </AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle title={name}>{name}</AttachmentTitle>
        <AttachmentDescription
          className={cn(
            failed && 'min-w-0 whitespace-normal [overflow-wrap:anywhere]',
          )}
        >
          {descriptionFor(attachment)}
        </AttachmentDescription>
      </AttachmentContent>
      <AttachmentActions>
        <AttachmentAction
          aria-label={removeLabel}
          className="size-11 sm:size-8"
          onClick={() => onRemove(attachment.id)}
        >
          <XIcon aria-hidden="true" />
        </AttachmentAction>
      </AttachmentActions>
    </Attachment>
  )
}

export function AttachmentChips({ attachments, onRemove, className }: AttachmentChipsProps) {
  const { reduced } = useMotionPrefs()

  return (
    <ul
      data-slot="attachment-chips"
      aria-label={copy.attachments.listLabel}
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
            <AttachmentChip attachment={attachment} onRemove={onRemove} />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}

/** Chat-region drop overlay ("Phenk de yahan 📄"), shown while dragging files over chat. */
export function DropOverlay({ open, className }: DropOverlayProps) {
  const { reduced } = useMotionPrefs()

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="drop-overlay"
          data-slot="drop-overlay"
          role="status"
          aria-live="polite"
          variants={presets.fadeSwap}
          initial={reduced ? false : 'initial'}
          animate="animate"
          exit="exit"
          className={cn(
            'pointer-events-none absolute inset-0 z-overlay flex items-center justify-center bg-paper/85 p-4',
            className,
          )}
        >
          <div className="flex min-w-0 max-w-sm flex-col items-center justify-center rounded-2xl border-2 border-dashed border-primary bg-card px-6 py-8 text-center shadow-soft">
            <p className="min-w-0 font-display text-2xl leading-tight text-foreground wrap-break-word [overflow-wrap:anywhere]">
              {copy.composer.dropOverlay}
            </p>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
