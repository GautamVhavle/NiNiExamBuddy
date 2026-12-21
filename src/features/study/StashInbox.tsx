// src/features/study/StashInbox.tsx, Mera Stash paper inbox and upload chits
// (docs/design-system.md §7 Library): the dashed paper tray that accepts the
// existing file input and drag/drop handlers, plus the paper chit list that
// renders the existing extraction status, progress strip, saved exit and
// failed inline error with retry/remove. Presentation only: no data access,
// no upload logic and no limits live here.
import type { DragEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  CheckIcon,
  FileTextIcon,
  FileTypeIcon,
  LoaderCircleIcon,
  RotateCcwIcon,
  UploadIcon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { copy } from '@/copy'
import { presets } from '@/lib/motion'
import { formatDocBytes } from './DocCard'
import type { UploadItem } from './use-doc-upload'

export type StashPaperInboxProps = {
  dragging: boolean
  uploading: boolean
  onPick: () => void
  onDragOver: (event: DragEvent<HTMLDivElement>) => void
  onDragLeave: (event: DragEvent<HTMLDivElement>) => void
  onDrop: (event: DragEvent<HTMLDivElement>) => void
  className?: string
}

/**
 * Paper inbox: a dashed paper tray with an upload icon tile, the plain line
 * "File yahan chhod de, main padh lungi." and a real 44 px Upload button.
 * Clicking anywhere on the tray or pressing the button opens the same input;
 * dragging files sets `data-dragover` (CSS scales/opacity-highlights the tray
 * with no layout shift and stays colour-only under reduced motion).
 */
export function StashPaperInbox({
  dragging,
  uploading,
  onPick,
  onDragOver,
  onDragLeave,
  onDrop,
  className,
}: StashPaperInboxProps) {
  return (
    <div
      data-slot="library-dropzone"
      data-dragover={dragging ? 'true' : undefined}
      aria-label={copy.library.inbox.ariaLabel}
      role="group"
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={() => {
        if (!uploading) onPick()
      }}
      className={cn(
        'stash-inbox group/stash-inbox relative min-w-0 cursor-pointer rounded-2xl border-2 border-dashed border-foreground/40 bg-card/50 p-3 sm:p-4',
        className,
      )}
    >
      <div className="relative flex min-w-0 flex-col items-center justify-center gap-2.5 overflow-hidden rounded-xl border-2 border-foreground/70 bg-paper px-4 py-6 text-center shadow-ink sm:py-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-hl-1/35 opacity-0 transition-opacity duration-150 ease-out group-data-[dragover=true]/stash-inbox:opacity-100 motion-reduce:transition-none"
        />
        <span
          aria-hidden="true"
          className="relative flex size-12 shrink-0 items-center justify-center rounded-xl border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink"
        >
          <UploadIcon className="size-6" />
        </span>
        <p className="relative min-w-0 max-w-md font-display text-xl leading-snug text-foreground wrap-break-word [overflow-wrap:anywhere] sm:text-2xl">
          {copy.library.inbox.line}
        </p>
        <p className="relative min-w-0 max-w-sm font-hand text-sm leading-snug font-bold text-muted-foreground wrap-break-word [overflow-wrap:anywhere]">
          {dragging ? copy.library.inbox.activeHint : copy.library.inbox.hint}
        </p>
        <Button
          type="button"
          className="relative mt-1 min-h-11 px-4"
          disabled={uploading}
          aria-label={copy.library.inbox.uploadAria}
          onClick={(event) => {
            event.stopPropagation()
            onPick()
          }}
        >
          <UploadIcon data-icon="inline-start" aria-hidden="true" />
          {copy.library.inbox.upload}
        </Button>
      </div>
    </div>
  )
}

export type StashUploadChitProps = {
  item: UploadItem
  uploading: boolean
  onRetry?: (id: string) => void
  onRemove?: (id: string) => void
  className?: string
}

/** One upload paper chit: file icon, name, size, status line, progress strip. */
export function StashUploadChit({
  item,
  uploading,
  onRetry,
  onRemove,
  className,
}: StashUploadChitProps) {
  const active =
    item.status === 'queued' || item.status === 'extracting' || item.status === 'saving'
  const failed = item.status === 'failed'
  const saved = item.status === 'saved'
  const size = formatDocBytes(item.size)
  const docx = item.name.toLowerCase().endsWith('.docx')
  const percent =
    item.page !== undefined && item.total !== undefined && item.total > 0
      ? Math.max(0, Math.min(100, Math.round((item.page / item.total) * 100)))
      : null
  const statusText =
    item.status === 'queued'
      ? copy.library.uploadQueued
      : item.status === 'extracting'
        ? item.page !== undefined && item.total !== undefined
          ? copy.library.processingPages
              .replace('{n}', String(item.page))
              .replace('{total}', String(item.total))
          : copy.library.processing
        : item.status === 'saving'
          ? copy.library.uploadSaving
          : item.status === 'saved'
            ? copy.library.saved
            : null

  return (
    <div
      data-slot="stash-upload-chit"
      data-status={item.status}
      className={cn(
        'flex min-w-0 items-start gap-2.5 rounded-lg border-2 bg-paper px-2.5 py-2.5 text-foreground shadow-ink',
        failed ? 'border-destructive/70' : 'border-foreground/70',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'relative flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 shadow-ink',
          failed
            ? 'bg-destructive/10 text-destructive'
            : saved
              ? 'bg-hl-3 text-hl-ink'
              : 'bg-hl-1 text-hl-ink',
        )}
      >
        {docx ? <FileTypeIcon className="size-5" /> : <FileTextIcon className="size-5" />}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <p
            className="min-w-0 flex-1 font-sans text-sm leading-snug font-semibold text-foreground wrap-break-word [overflow-wrap:anywhere]"
            title={item.name}
          >
            {item.name}
          </p>
          {size ? (
            <span className="shrink-0 font-hand text-xs text-muted-foreground">{size}</span>
          ) : null}
        </div>
        {failed ? (
          <p
            role="alert"
            className="min-w-0 text-xs leading-relaxed font-medium text-destructive wrap-break-word [overflow-wrap:anywhere]"
          >
            {item.error ?? copy.library.readFailed}
          </p>
        ) : statusText ? (
          <p
            role="status"
            className={cn(
              'flex min-w-0 items-center gap-1.5 text-xs leading-snug wrap-break-word',
              saved ? 'text-success' : 'text-muted-foreground',
            )}
          >
            {saved ? (
              <CheckIcon
                aria-hidden="true"
                className="size-4 shrink-0 text-success"
                strokeWidth={2.5}
              />
            ) : (
              <LoaderCircleIcon
                aria-hidden="true"
                className="size-4 shrink-0 animate-spin motion-reduce:animate-none"
              />
            )}
            <span
              className={cn(
                'min-w-0 wrap-break-word [overflow-wrap:anywhere]',
                item.status === 'extracting' && 'shimmer',
              )}
            >
              {statusText}
            </span>
          </p>
        ) : null}
        {active ? (
          <Progress
            value={percent}
            aria-hidden="true"
            className="mt-0.5 w-full min-w-0 flex-nowrap gap-0 [&_[data-slot=progress-track]]:h-1.5 [&_[data-slot=progress-track]]:border [&_[data-slot=progress-track]]:border-foreground/25 [&_[data-slot=progress-track]]:bg-background [&_[data-slot=progress-indicator]]:rounded-full [&_[data-slot=progress-indicator]]:bg-hl-1 [&_[data-slot=progress-indicator][data-indeterminate]]:w-1/3"
          />
        ) : null}
        {failed ? (
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 px-3"
              aria-label={copy.library.retryUploadAria.replace('{name}', item.name)}
              disabled={uploading}
              onClick={() => onRetry?.(item.id)}
            >
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {copy.library.retry}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-11 px-3"
              aria-label={copy.library.removeUploadAria.replace('{name}', item.name)}
              onClick={() => onRemove?.(item.id)}
            >
              <XIcon data-icon="inline-start" aria-hidden="true" />
              {copy.library.removeUpload}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  )
}

export type StashUploadListProps = {
  items: readonly UploadItem[]
  uploading: boolean
  onRetry?: (id: string) => void
  onRemove?: (id: string) => void
  className?: string
}

/** Paper chit list: chits enter with `presets.listItem` (no bounce). */
export function StashUploadList({
  items,
  uploading,
  onRetry,
  onRemove,
  className,
}: StashUploadListProps) {
  return (
    <ul
      data-slot="stash-upload-list"
      aria-label={copy.library.uploadListAria}
      className={cn('flex min-w-0 flex-col gap-2', className)}
    >
      <AnimatePresence initial={false}>
        {items.map((item) => (
          <motion.li
            key={item.id}
            variants={presets.listItem}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="min-w-0"
          >
            <StashUploadChit
              item={item}
              uploading={uploading}
              onRetry={onRetry}
              onRemove={onRemove}
            />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}
