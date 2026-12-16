import { KeyboardIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { copy } from '@/copy'
import { openShortcuts } from '@/stores/shortcuts'

/** Desktop header trigger for the Mac + Windows keyboard shortcuts sheet. */
export function ShortcutsButton({ className }: { className?: string }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-label={copy.shortcuts.triggerAria}
      aria-haspopup="dialog"
      aria-keyshortcuts="?"
      title={copy.shortcuts.triggerAria}
      onClick={openShortcuts}
      className={cn(
        'hidden h-11 min-h-11 shrink-0 gap-1.5 rounded-full px-2.5 sm:inline-flex',
        className,
      )}
    >
      <KeyboardIcon aria-hidden="true" className="size-4" />
      <span className="hidden min-w-0 md:inline">{copy.shortcuts.trigger}</span>
      <Kbd className="hidden lg:inline-flex">?</Kbd>
    </Button>
  )
}
