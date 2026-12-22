// ConfirmDialog.tsx, responsive destructive confirm in the Rough Copy paper
// language (docs/design-system.md §6): phone → bottom Drawer, desktop → centred
// Dialog. Both share the paper shell (2 px ink border, bg-paper, shadow-ink),
// destructive icon tile, display title, 44 px close and cancel-focused safe
// default. The optional children render extra content (e.g. the typed "haan
// pakka" input) between the header and actions.
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Trash2Icon, TriangleAlertIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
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
import { Spinner } from '@/components/ui/spinner'
import { copy } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'

export type ConfirmDialogIcon = 'trash' | 'alert'

export type ConfirmDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  onConfirm: () => void | Promise<void>
  confirmDisabled?: boolean
  /** Header tile + confirm glyph: trash for deletes (default), alert for leaving. */
  icon?: ConfirmDialogIcon
  children?: ReactNode
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = copy.settings.confirmCancel,
  onConfirm,
  confirmDisabled = false,
  icon = 'trash',
  children,
}: ConfirmDialogProps) {
  const isMobile = useIsMobile()
  const cancelRef = useRef<HTMLButtonElement>(null)
  const [pending, setPending] = useState(false)
  const Icon = icon === 'alert' ? TriangleAlertIcon : Trash2Icon

  const handleOpenChange = (next: boolean) => {
    if (pending) return
    onOpenChange(next)
  }

  const handleConfirm = () => {
    if (pending || confirmDisabled) return
    setPending(true)
    void (async () => {
      try {
        await onConfirm()
      } catch {
        // Callers toast their own error copy; keep the dialog open to retry.
      } finally {
        setPending(false)
      }
    })()
  }

  const iconTile = (
    <span
      aria-hidden="true"
      className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-xl border-2 border-foreground/80 bg-destructive/10 text-destructive shadow-ink"
    >
      <Icon className="size-5 shrink-0" />
    </span>
  )

  const actions = (
    <>
      <Button
        ref={cancelRef}
        type="button"
        variant="outline"
        className="h-auto min-h-11 px-4 whitespace-normal"
        disabled={pending}
        onClick={() => handleOpenChange(false)}
      >
        {cancelLabel}
      </Button>
      <Button
        type="button"
        variant="destructive"
        className="h-auto min-h-11 gap-1.5 border-2 border-destructive/50 px-4 py-2 font-semibold whitespace-normal"
        disabled={pending || confirmDisabled}
        aria-busy={pending || undefined}
        onClick={handleConfirm}
      >
        {pending ? (
          <Spinner data-icon="inline-start" aria-hidden="true" />
        ) : (
          <Icon data-icon="inline-start" aria-hidden="true" />
        )}
        {confirmLabel}
      </Button>
    </>
  )

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange} showSwipeHandle>
        <DrawerContent
          initialFocus={cancelRef}
          className="max-h-[calc(100dvh-1.5rem)] rounded-t-2xl! border-t-2! border-foreground/80 bg-paper text-foreground [--drawer-bleed-background:var(--color-paper)]"
        >
          <div data-slot="confirm-dialog" className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="flex min-w-0 shrink-0 items-start gap-3 border-b-2 border-foreground/80 bg-paper px-4 pt-2 pb-3">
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
            {children ? (
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
                {children}
              </div>
            ) : null}
            <div
              className={cn(
                'shrink-0 bg-paper px-4 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)]',
                children && 'border-t-2 border-foreground/80',
              )}
            >
              <div className="flex min-w-0 flex-col gap-2">{actions}</div>
            </div>
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        initialFocus={cancelRef}
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper p-0 text-foreground shadow-ink ring-0 sm:max-w-md"
      >
        <div data-slot="confirm-dialog" className="flex min-h-0 min-w-0 flex-col">
          <div className="flex min-w-0 shrink-0 items-start gap-3 border-b-2 border-foreground/80 bg-paper px-5 pt-4 pb-3">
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
          {children ? (
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
              {children}
            </div>
          ) : null}
          <div
            className={cn(
              'shrink-0 bg-paper px-5 py-3',
              children && 'border-t-2 border-foreground/80',
            )}
          >
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:justify-end">{actions}</div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
