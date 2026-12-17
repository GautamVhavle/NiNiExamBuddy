// src/features/study/DocSheets.tsx, shared Stash-doc overlays: upload status
// line, preview Sheet/Drawer (*Is pe chat kar*, *Iska quiz bana*, delete) and
// the delete confirmation. Used by Mera Stash and the folder Files tab.
import {
  LoaderCircleIcon,
  XIcon,
} from 'lucide-react'
import { copy } from '@/copy'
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
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { useIsMobile } from '@/hooks/use-mobile'
import type { StudyDoc } from '@/lib/db'

const PREVIEW_CHARS = 5_000

export type DocUploadProgress = { name: string; page?: number; total?: number }

export function DocUploadStatus({ progress }: { progress: DocUploadProgress }) {
  const label =
    progress.page !== undefined && progress.total !== undefined
      ? copy.library.processingPages
          .replace('{n}', String(progress.page))
          .replace('{total}', String(progress.total))
      : copy.library.processing
  return (
    <p
      role="status"
      className="flex min-w-0 items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm text-muted-foreground"
    >
      <LoaderCircleIcon
        aria-hidden="true"
        className="size-4 shrink-0 animate-spin motion-reduce:animate-none"
      />
      <span className="shimmer min-w-0 truncate">
        {progress.name}, {label}
      </span>
    </p>
  )
}

export type DocPreviewSheetProps = {
  doc: StudyDoc | null
  onOpenChange: (open: boolean) => void
  onChat: (doc: StudyDoc) => void
  onQuiz: (doc: StudyDoc) => void
  onDelete: (doc: StudyDoc) => void
}

export function DocPreviewSheet({
  doc,
  onOpenChange,
  onChat,
  onQuiz,
  onDelete,
}: DocPreviewSheetProps) {
  const isMobile = useIsMobile()
  const preview = doc ? doc.text.slice(0, PREVIEW_CHARS) : ''
  const truncated = doc ? doc.text.length > PREVIEW_CHARS : false
  const unreadable = doc ? doc.needsOcr || doc.text.trim().length === 0 : false

  return (
    <Sheet open={doc !== null} onOpenChange={onOpenChange}>
      <SheetContent
        side={isMobile ? 'bottom' : 'right'}
        showCloseButton={false}
        className={
          isMobile
            ? 'max-h-[85dvh] pb-[max(env(safe-area-inset-bottom),1rem)]'
            : 'data-[side=right]:w-full data-[side=right]:sm:max-w-lg'
        }
      >
        {doc ? (
          <>
            <div className="flex min-w-0 shrink-0 items-start justify-between gap-2 px-4 pt-4">
              <SheetHeader className="min-w-0 flex-1 gap-0.5 p-0 text-left">
                <SheetTitle className="min-w-0 font-display text-lg wrap-break-word [overflow-wrap:anywhere]">
                  {doc.name}
                </SheetTitle>
                <SheetDescription className="min-w-0 wrap-break-word">
                  {copy.library.sheetDescription}
                </SheetDescription>
              </SheetHeader>
              <SheetClose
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
              </SheetClose>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-2">
              {doc.needsOcr ? (
                <p className="mb-3 min-w-0 rounded-md border border-warning/60 bg-warning/10 px-3 py-2 font-hand text-sm text-foreground wrap-break-word">
                  {copy.library.needsOcr}
                </p>
              ) : null}
              <p className="min-w-0 rounded-md border border-border bg-muted/30 px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap wrap-break-word [overflow-wrap:anywhere]">
                {preview || copy.library.previewEmpty}
              </p>
              {truncated ? (
                <p className="mt-2 min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
                  {copy.library.previewTruncated}
                </p>
              ) : null}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-border px-4 py-3">
              <Button
                type="button"
                className="min-h-11 px-3 sm:px-4"
                disabled={unreadable}
                onClick={() => onChat(doc)}
              >
                {copy.library.chatWithDoc}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 px-3 sm:px-4"
                disabled={unreadable}
                onClick={() => onQuiz(doc)}
              >
                {copy.library.quizDoc}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 px-3 text-destructive hover:text-destructive"
                onClick={() => onDelete(doc)}
              >
                {copy.library.delete}
              </Button>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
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
  const title = copy.library.deleteTitle
  const description = doc ? copy.library.deleteDescription.replace('{name}', doc.name) : ''

  const actions = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 px-4"
        disabled={deleting}
        onClick={() => onOpenChange(false)}
      >
        {copy.library.deleteCancel}
      </Button>
      <Button
        type="button"
        variant="destructive"
        className="min-h-11 px-4"
        disabled={deleting}
        onClick={onConfirm}
      >
        {copy.library.deleteConfirm}
      </Button>
    </div>
  )

  if (isMobile) {
    return (
      <Drawer open={doc !== null} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent>
          <DrawerHeader className="min-w-0 text-left">
            <DrawerTitle className="font-display text-lg">{title}</DrawerTitle>
            <DrawerDescription className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">
              {description}
            </DrawerDescription>
          </DrawerHeader>
          <div className="px-4 pb-4">{actions}</div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={doc !== null} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <div className="flex min-w-0 items-start justify-between gap-2">
          <DialogHeader className="min-w-0 flex-1 gap-1">
            <DialogTitle className="font-display text-lg">{title}</DialogTitle>
            <DialogDescription className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">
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
        {actions}
      </DialogContent>
    </Dialog>
  )
}
