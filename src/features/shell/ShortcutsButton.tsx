import { KeyboardIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { copy } from '@/copy'
import { usePlatform } from '@/lib/platform'
import { openShortcuts } from '@/stores/shortcuts'

/** Header trigger for the platform-tailored shortcuts sheet. */
export function ShortcutsButton({ className }: { className?: string }) {
  const platform = usePlatform()
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-label={copy.shortcuts.triggerAria}
      aria-haspopup="dialog"
      aria-keyshortcuts={platform.desktop ? copy.shortcuts.keys.shortcuts : undefined}
      title={copy.shortcuts.triggerAria}
      data-slot="shortcuts-trigger"
      onClick={openShortcuts}
      className={cn(
        'hidden h-11 min-h-11 shrink-0 gap-1.5 rounded-full px-2.5 sm:inline-flex',
        className,
      )}
    >
      <KeyboardIcon aria-hidden="true" className="size-4" />
      <span className="hidden min-w-0 md:inline">{copy.shortcuts.trigger}</span>
      {platform.desktop ? (
        <Kbd className="hidden lg:inline-flex">{copy.shortcuts.keys.shortcuts}</Kbd>
      ) : null}
    </Button>
  )
}
