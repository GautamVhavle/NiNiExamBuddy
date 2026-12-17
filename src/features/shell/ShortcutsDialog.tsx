import { useEffect } from 'react'
import { KeyboardIcon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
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
 * Shortcut cheat sheet, mounted once by `AppSidebar`. Desktop: centred dialog;
 * phone: bottom drawer. Opened from the header Shortcuts button, the profile
 * menu or the global `?` key. The list tailors itself to the detected platform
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
        <DrawerContent>
          <div className="flex min-w-0 items-start justify-between gap-2 px-4 pt-2">
            <DrawerHeader className="min-w-0 flex-1 p-0 pb-2 text-left">
              <DrawerTitle className="flex items-center gap-2 font-display">
                <KeyboardIcon aria-hidden="true" className="size-4" />
                {title}
              </DrawerTitle>
              <DrawerDescription>{copy.shortcuts.description}</DrawerDescription>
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
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
            <ShortcutsList />
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[min(92dvh,44rem)] gap-3 sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 pr-8 font-display text-xl">
            <KeyboardIcon aria-hidden="true" className="size-5" />
            {title}
          </DialogTitle>
          <DialogDescription>{copy.shortcuts.description}</DialogDescription>
        </DialogHeader>
        <ShortcutsList columns />
      </DialogContent>
    </Dialog>
  )
}
