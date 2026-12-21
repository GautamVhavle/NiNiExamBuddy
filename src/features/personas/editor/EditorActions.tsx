// Character editor actions: Save / Cancel / Delete grouped in the desktop
// page-header cluster or the sticky safe-area bar on phones and tablets.
import { Link } from 'react-router'
import { SaveIcon, Trash2Icon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { copy } from '@/copy'

export type EditorActionButtonsProps = {
  saveLabel: string
  saving: boolean
  canDelete: boolean
  deleting: boolean
  onSave: () => void
  onDelete: () => void
  className?: string
}

export function EditorActionButtons({
  saveLabel,
  saving,
  canDelete,
  deleting,
  onSave,
  onDelete,
  className,
}: EditorActionButtonsProps) {
  const busy = saving || deleting
  return (
    <div
      className={cn(
        'flex min-w-0 flex-wrap items-center justify-end gap-2',
        className,
      )}
    >
      {canDelete ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 border-2 border-destructive/50 bg-paper px-3 whitespace-normal text-destructive hover:bg-destructive/10 hover:text-destructive dark:bg-paper"
          disabled={busy}
          aria-busy={deleting || undefined}
          onClick={onDelete}
        >
          {deleting ? (
            <Spinner className="size-3.5" aria-hidden="true" />
          ) : (
            <Trash2Icon data-icon="inline-start" aria-hidden="true" />
          )}
          {deleting ? copy.characters.editor.deleting : copy.characters.delete}
        </Button>
      ) : null}
      <Button
        variant="ghost"
        className="min-h-11 px-3 whitespace-normal"
        nativeButton={false}
        render={<Link to="/characters" />}
      >
        <XIcon data-icon="inline-start" aria-hidden="true" />
        {copy.characters.editor.cancel}
      </Button>
      <Button
        type="button"
        className="min-h-11 border-2 border-foreground/80 px-4 whitespace-normal shadow-ink"
        disabled={busy}
        aria-busy={saving || undefined}
        onClick={onSave}
      >
        {saving ? (
          <Spinner className="size-3.5" aria-hidden="true" />
        ) : (
          <SaveIcon data-icon="inline-start" aria-hidden="true" />
        )}
        {saveLabel}
      </Button>
    </div>
  )
}

export type EditorActionBarProps = EditorActionButtonsProps & {
  /** Kitchen-sink previews pass false to avoid viewport stickiness. */
  sticky?: boolean
}

export function EditorActionBar({
  sticky = true,
  className,
  ...actions
}: EditorActionBarProps) {
  return (
    <div
      data-slot="editor-action-bar"
      className={cn(
        '-mx-4 mt-auto flex min-w-0 flex-wrap items-center justify-end gap-2 border-t-2 border-foreground/80 bg-paper px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:-mx-6 sm:px-6',
        sticky ? 'sticky bottom-0 z-composer' : undefined,
        className,
      )}
    >
      <EditorActionButtons {...actions} />
    </div>
  )
}
