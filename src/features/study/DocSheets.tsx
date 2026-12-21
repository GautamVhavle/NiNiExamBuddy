// src/features/study/DocSheets.tsx, shared Stash-doc overlays: upload status
// chit, preview Drawer/Dialog with readable ruled text and sticky 44 px
// actions, and the paper delete confirmation. Used by Mera Stash and folder
// Files.
import { useRef } from 'react'
import {
  InfoIcon,
  ListChecksIcon,
  LoaderCircleIcon,
  MessageCircleIcon,
  ScanLineIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react'
import { copy } from '@/copy'
import { RuledSheet } from '@/components/brand/RuledSheet'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@/components/ui/drawer'
import { Progress } from '@/components/ui/progress'
import { useIsMobile } from '@/hooks/use-mobile'
import type { StudyDoc } from '@/lib/db'
import { DocKindTile, docMetaLine } from './DocCard'

const PREVIEW_CHARS = 5_000

export type DocUploadProgress = { name: string; page?: number; total?: number }

export function DocUploadStatus({ progress }: { progress: DocUploadProgress }) {
  const label =
    progress.page !== undefined && progress.total !== undefined
      ? copy.library.processingPages
          .replace('{n}', String(progress.page))
          .replace('{total}', String(progress.total))
      : copy.library.processing
  const percent =
    progress.page !== undefined && progress.total !== undefined && progress.total > 0
      ? Math.max(0, Math.min(100, Math.round((progress.page / progress.total) * 100)))
      : null
  return (
    <div
      role="status"
      data-slot="doc-upload-status"
      className="flex min-w-0 items-start gap-2.5 rounded-lg border-2 border-foreground/70 bg-paper px-2.5 py-2.5 text-foreground shadow-ink"
    >
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink"
      >
        <LoaderCircleIcon className="size-4 animate-spin motion-reduce:animate-none" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span
          className="min-w-0 font-sans text-sm leading-snug font-semibold wrap-break-word [overflow-wrap:anywhere]"
          title={progress.name}
        >
          {progress.name}
        </span>
        <span className="shimmer min-w-0 font-hand text-xs leading-snug font-bold text-muted-foreground wrap-break-word [overflow-wrap:anywhere]">
          {label}
        </span>
        <Progress
          value={percent}
          aria-hidden="true"
          className="mt-0.5 w-full min-w-0 flex-nowrap gap-0 [&_[data-slot=progress-track]]:h-1.5 [&_[data-slot=progress-track]]:border [&_[data-slot=progress-track]]:border-foreground/25 [&_[data-slot=progress-track]]:bg-background [&_[data-slot=progress-indicator]]:rounded-full [&_[data-slot=progress-indicator]]:bg-hl-1 [&_[data-slot=progress-indicator][data-indeterminate]]:w-1/3"
        />
      </span>
    </div>
  )
}

export type DocPreviewSheetProps = {
  doc: StudyDoc | null
  onOpenChange: (open: boolean) => void
  onChat: (doc: StudyDoc) => void
  onQuiz: (doc: StudyDoc) => void
  onDelete: (doc: StudyDoc) => void
}

function PreviewMeta({ doc }: { doc: StudyDoc }) {
  return (
    <p
      data-slot="doc-preview-meta"
      className="min-w-0 font-hand text-xs leading-snug font-bold text-muted-foreground wrap-break-word [overflow-wrap:anywhere]"
    >
      {docMetaLine(doc)}
    </p>
  )
}

function PreviewText({ doc }: { doc: StudyDoc }) {
  const preview = doc.text.slice(0, PREVIEW_CHARS)
  const truncated = doc.text.length > PREVIEW_CHARS
  const unreadable = doc.needsOcr || doc.text.trim().length === 0
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {doc.needsOcr ? (
        <div
          data-slot="doc-preview-status"
          className="flex min-w-0 items-start gap-2.5 rounded-lg border-2 border-warning/60 bg-warning/10 px-3 py-2.5"
        >
          <ScanLineIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="min-w-0 font-hand text-sm leading-snug font-bold text-foreground wrap-break-word">
              {copy.library.needsOcr}
            </p>
            <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
              {copy.library.previewDisabledHint}
            </p>
          </div>
        </div>
      ) : null}
      <RuledSheet data-slot="doc-preview-sheet" className="min-w-0">
        <div className="typeset typeset-nini min-w-0">
          <p
            data-slot="doc-preview-text"
            className="min-w-0 whitespace-pre-wrap text-foreground wrap-break-word [overflow-wrap:anywhere]"
          >
            {preview || copy.library.previewEmpty}
          </p>
        </div>
      </RuledSheet>
      {!doc.needsOcr && unreadable ? (
        <p className="min-w-0 font-hand text-xs leading-snug font-bold text-muted-foreground wrap-break-word">
          {copy.library.previewDisabledHint}
        </p>
      ) : null}
      {truncated ? (
        <p
          data-slot="doc-preview-truncated"
          className="flex min-w-0 items-start gap-1.5 font-hand text-xs leading-snug font-bold text-muted-foreground wrap-break-word"
        >
          <InfoIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <span className="min-w-0">{copy.library.previewTruncated}</span>
        </p>
      ) : null}
    </div>
  )
}

function PreviewActions({
  doc,
  unreadable,
  onChat,
  onQuiz,
  onDelete,
}: {
  doc: StudyDoc
  unreadable: boolean
  onChat: (doc: StudyDoc) => void
  onQuiz: (doc: StudyDoc) => void
  onDelete: (doc: StudyDoc) => void
}) {
  return (
    <div
      role="group"
      aria-label={copy.library.sheetActionsAria}
      className="flex min-w-0 flex-wrap items-center gap-2"
    >
      <Button
        type="button"
        className="h-auto min-h-11 min-w-0 flex-1 basis-32 gap-1.5 px-3 py-2 whitespace-normal"
        disabled={unreadable}
        onClick={() => onChat(doc)}
      >
        <MessageCircleIcon data-icon="inline-start" aria-hidden="true" />
        {copy.library.chatWithDoc}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="h-auto min-h-11 min-w-0 flex-1 basis-32 gap-1.5 px-3 py-2 whitespace-normal"
        disabled={unreadable}
        onClick={() => onQuiz(doc)}
      >
        <ListChecksIcon data-icon="inline-start" aria-hidden="true" />
        {copy.library.quizDoc}
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="h-auto min-h-11 min-w-0 gap-1.5 px-3 py-2 whitespace-normal text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={() => onDelete(doc)}
      >
        <Trash2Icon data-icon="inline-start" aria-hidden="true" />
        {copy.library.delete}
      </Button>
    </div>
  )
}

export function DocPreviewSheet({
  doc,
  onOpenChange,
  onChat,
  onQuiz,
  onDelete,
}: DocPreviewSheetProps) {
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <Drawer open={doc !== null} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent className="max-h-[calc(100dvh-1.5rem)] rounded-t-2xl! border-t-2! border-foreground/80 bg-paper text-foreground [--drawer-bleed-background:var(--color-paper)]">
          {doc ? (
            <div data-slot="doc-preview" className="flex min-h-0 min-w-0 flex-1 flex-col">
              <div className="flex min-w-0 shrink-0 items-start gap-3 border-b-2 border-foreground/80 bg-paper px-4 pt-2 pb-3">
                <DocKindTile doc={doc} className="mt-0.5" />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <DrawerTitle
                    title={doc.name}
                    className="min-w-0 font-display text-lg leading-tight text-foreground wrap-break-word [overflow-wrap:anywhere]"
                  >
                    {doc.name}
                  </DrawerTitle>
                  <PreviewMeta doc={doc} />
                  <DrawerDescription className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                    {copy.library.sheetDescription}
                  </DrawerDescription>
                </div>
                <DrawerClose
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-lg"
                      className="size-11 shrink-0"
                      aria-label={copy.common.close}
                    />
                  }
                >
                  <XIcon aria-hidden="true" />
                </DrawerClose>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
                <PreviewText doc={doc} />
              </div>
              <div className="shrink-0 border-t-2 border-foreground/80 bg-paper px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
                <PreviewActions
                  doc={doc}
                  unreadable={doc.needsOcr || doc.text.trim().length === 0}
                  onChat={onChat}
                  onQuiz={onQuiz}
                  onDelete={onDelete}
                />
              </div>
            </div>
          ) : null}
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={doc !== null} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper p-0 text-foreground shadow-ink ring-0 sm:max-w-2xl"
      >
        {doc ? (
          <div data-slot="doc-preview" className="flex min-h-0 min-w-0 flex-col">
            <div className="flex min-w-0 shrink-0 items-start gap-3 border-b-2 border-foreground/80 bg-paper px-5 pt-4 pb-3">
              <DocKindTile doc={doc} className="mt-0.5" />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <DialogTitle
                  title={doc.name}
                  className="min-w-0 font-display text-lg leading-tight text-foreground wrap-break-word [overflow-wrap:anywhere]"
                >
                  {doc.name}
                </DialogTitle>
                <PreviewMeta doc={doc} />
                <DialogDescription className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                  {copy.library.sheetDescription}
                </DialogDescription>
              </div>
              <DialogClose
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    className="size-11 shrink-0"
                    aria-label={copy.common.close}
                  />
                }
              >
                <XIcon aria-hidden="true" />
              </DialogClose>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
              <PreviewText doc={doc} />
            </div>
            <div className="shrink-0 border-t-2 border-foreground/80 bg-paper px-5 py-3">
              <PreviewActions
                doc={doc}
                unreadable={doc.needsOcr || doc.text.trim().length === 0}
                onChat={onChat}
                onQuiz={onQuiz}
                onDelete={onDelete}
              />
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

export type DeleteDocConfirmProps = {
  doc: StudyDoc | null
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  deleting: boolean
}

export function DeleteDocConfirm({
  doc,
  onOpenChange,
  onConfirm,
  deleting,
}: DeleteDocConfirmProps) {
  const isMobile = useIsMobile()
  const cancelRef = useRef<HTMLButtonElement>(null)
  const title = copy.library.deleteTitle
  const description = doc ? copy.library.deleteDescription.replace('{name}', doc.name) : ''

  const iconTile = (
    <span
      aria-hidden="true"
      className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-xl border-2 border-foreground/80 bg-destructive/10 text-destructive shadow-ink"
    >
      <Trash2Icon className="size-5 shrink-0" />
    </span>
  )

  const actions = (
    <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:justify-end">
      <Button
        ref={cancelRef}
        type="button"
        variant="outline"
        className="h-auto min-h-11 px-4 whitespace-normal"
        disabled={deleting}
        onClick={() => onOpenChange(false)}
      >
        {copy.library.deleteCancel}
      </Button>
      <Button
        type="button"
        variant="destructive"
        className="h-auto min-h-11 gap-1.5 border-2 border-destructive/50 px-4 py-2 font-semibold whitespace-normal"
        disabled={deleting}
        aria-busy={deleting || undefined}
        onClick={onConfirm}
      >
        {deleting ? (
          <LoaderCircleIcon
            data-icon="inline-start"
            aria-hidden="true"
            className="animate-spin motion-reduce:animate-none"
          />
        ) : (
          <Trash2Icon data-icon="inline-start" aria-hidden="true" />
        )}
        {deleting ? copy.library.deleteBusy : copy.library.deleteConfirm}
      </Button>
    </div>
  )

  if (isMobile) {
    return (
      <Drawer open={doc !== null} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent
          initialFocus={cancelRef}
          className="max-h-[calc(100dvh-1.5rem)] rounded-t-2xl! border-t-2! border-foreground/80 bg-paper text-foreground [--drawer-bleed-background:var(--color-paper)]"
        >
          <div data-slot="doc-delete-confirm" className="flex min-w-0 flex-col">
            <div className="flex min-w-0 shrink-0 items-start gap-3 border-b-2 border-foreground/80 px-4 pt-2 pb-3">
              {iconTile}
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <DrawerTitle className="min-w-0 font-display text-lg leading-tight text-foreground wrap-break-word">
                  {title}
                </DrawerTitle>
                <DrawerDescription className="min-w-0 text-sm leading-relaxed text-muted-foreground wrap-break-word [overflow-wrap:anywhere]">
                  {description}
                </DrawerDescription>
              </div>
              <DrawerClose
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    className="size-11 shrink-0"
                    aria-label={copy.common.close}
                  />
                }
              >
                <XIcon aria-hidden="true" />
              </DrawerClose>
            </div>
            <div className="px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1rem)]">{actions}</div>
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={doc !== null} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        initialFocus={cancelRef}
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper p-0 text-foreground shadow-ink ring-0 sm:max-w-md"
      >
        <div data-slot="doc-delete-confirm" className="flex min-w-0 flex-col">
          <div className="flex min-w-0 shrink-0 items-start gap-3 border-b-2 border-foreground/80 px-5 pt-4 pb-3">
            {iconTile}
            <DialogHeader className="min-w-0 flex-1 gap-0.5 text-left">
              <DialogTitle className="min-w-0 font-display text-lg leading-tight text-foreground wrap-break-word">
                {title}
              </DialogTitle>
              <DialogDescription className="min-w-0 text-sm leading-relaxed text-muted-foreground wrap-break-word [overflow-wrap:anywhere]">
                {description}
              </DialogDescription>
            </DialogHeader>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="size-11 shrink-0"
                  aria-label={copy.common.close}
                />
              }
            >
              <XIcon aria-hidden="true" />
            </DialogClose>
          </div>
          <div className="px-5 py-4">{actions}</div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
