// ConfirmDialog.tsx — responsive destructive confirm (docs/design-system.md §5.9):
// phone → bottom Drawer, desktop → Dialog. Optional children render extra
// content (e.g. the typed "haan pakka" input) between the header and actions.
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { Spinner } from '@/components/ui/spinner'
import { copy } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'

export type ConfirmDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  onConfirm: () => void | Promise<void>
  confirmDisabled?: boolean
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
  children,
}: ConfirmDialogProps) {
  const isMobile = useIsMobile()
  const [pending, setPending] = useState(false)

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

  const actions = (
    <>
      <Button
        type="button"
        variant="outline"
        className="min-h-11 w-full sm:w-auto"
        disabled={pending}
        onClick={() => handleOpenChange(false)}
      >
        {cancelLabel}
      </Button>
      <Button
        type="button"
        variant="destructive"
        className="min-h-11 w-full sm:w-auto"
        disabled={pending || confirmDisabled}
        onClick={handleConfirm}
      >
        {pending ? <Spinner aria-hidden="true" /> : null}
        {confirmLabel}
      </Button>
    </>
  )

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange} showSwipeHandle>
        <DrawerContent>
          <DrawerHeader className="min-w-0 text-left">
            <DrawerTitle className="min-w-0 font-display text-lg wrap-break-word">
              {title}
            </DrawerTitle>
            <DrawerDescription className="min-w-0 wrap-break-word">
              {description}
            </DrawerDescription>
          </DrawerHeader>
          {children ? <div className="min-w-0 px-4 pb-2">{children}</div> : null}
          <DrawerFooter className="pb-[max(env(safe-area-inset-bottom),0.75rem)]">
            {actions}
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="min-w-0 wrap-break-word">{title}</DialogTitle>
          <DialogDescription className="min-w-0 wrap-break-word">{description}</DialogDescription>
        </DialogHeader>
        {children ? <div className="min-w-0">{children}</div> : null}
        <DialogFooter>{actions}</DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
