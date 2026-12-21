import { useEffect } from 'react'
import { KeyboardIcon, XIcon } from 'lucide-react'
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
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { copy } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'
import { usePlatform } from '@/lib/platform'
import { useShortcuts } from '@/stores/shortcuts'
import { ShortcutsList } from './ShortcutsList'

/**
 * Shortcut cheat sheet, mounted once by `AppSidebar`. Desktop: centred paper
 * dialog with the platform badge and two-column cards; phone: bottom drawer
 * that scrolls. Opened from the header Shortcuts button, the profile menu or
 * the global `?` key. The list tailors itself to the detected platform
 * (mac / windows / linux keyboard keys, or phone / tablet tap gestures).
 */
export function ShortcutsDialog() {
  const open = useShortcuts((state) => state.open)
  const setOpen = useShortcuts((state) => state.setOpen)
  const isMobile = useIsMobile()
  const platform = usePlatform()
  const title = platform.desktop ? copy.shortcuts.title : copy.shortcuts.touchTitle

  useEffect(
    () => () => {
      useShortcuts.getState().setOpen(false)
    },
    [],
  )

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={setOpen} showSwipeHandle>
        <DrawerContent className="rounded-t-2xl! border-t-2! border-foreground/80 bg-paper text-foreground [--drawer-bleed-background:var(--color-paper)]">
          <div className="flex min-w-0 shrink-0 items-start justify-between gap-2 border-b border-border/70 px-4 pt-2 pb-3">
            <DrawerHeader className="min-w-0 flex-1 p-0 text-left">
              <DrawerTitle className="flex min-w-0 items-center gap-2 font-display text-lg leading-tight text-foreground">
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink"
                >
                  <KeyboardIcon className="size-4" />
                </span>
                <span className="min-w-0 wrap-break-word">{title}</span>
              </DrawerTitle>
              <DrawerDescription className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                {copy.shortcuts.description}
              </DrawerDescription>
            </DrawerHeader>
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
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-4">
            <ShortcutsList />
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[min(92dvh,44rem)] flex-col gap-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper p-0 text-foreground shadow-ink ring-0 sm:max-w-3xl"
      >
        <div className="flex min-w-0 shrink-0 items-start gap-3 border-b-2 border-foreground/80 px-4 py-3.5 sm:px-5">
          <span
            aria-hidden="true"
            className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink"
          >
            <KeyboardIcon className="size-5" />
          </span>
          <DialogHeader className="min-w-0 flex-1 gap-0.5 text-left">
            <DialogTitle className="min-w-0 font-display text-lg leading-tight text-foreground wrap-break-word">
              {title}
            </DialogTitle>
            <DialogDescription className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {copy.shortcuts.description}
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
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <ShortcutsList columns />
        </div>
      </DialogContent>
    </Dialog>
  )
}
