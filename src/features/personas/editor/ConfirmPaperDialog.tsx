// Shared paper confirmation overlay for the character editor: phone bottom
// Drawer, desktop/tablet centred Dialog. The caller owns actions and gating.
import type { ReactNode } from 'react'
import { XIcon } from 'lucide-react'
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
import { copy } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'

export type ConfirmPaperDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  actions: ReactNode
  /** False while a destructive action is in flight: closes are ignored. */
  dismissible?: boolean
}

export function ConfirmPaperDialog({
  open,
  onOpenChange,
  title,
  description,
  actions,
  dismissible = true,
}: ConfirmPaperDialogProps) {
  const isMobile = useIsMobile()

  const handleOpenChange = (next: boolean) => {
    if (!next && !dismissible) return
    onOpenChange(next)
  }

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange} showSwipeHandle>
        <DrawerContent>
          <DrawerHeader className="min-w-0 text-left">
            <DrawerTitle className="min-w-0 font-display text-lg wrap-break-word">
              {title}
            </DrawerTitle>
            <DrawerDescription className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">
              {description}
            </DrawerDescription>
          </DrawerHeader>
          <div className="min-w-0 px-4 pt-3 pb-4">{actions}</div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <div className="flex min-w-0 items-start justify-between gap-2">
          <DialogHeader className="min-w-0 flex-1 gap-1">
            <DialogTitle className="min-w-0 font-display text-lg wrap-break-word">
              {title}
            </DialogTitle>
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
