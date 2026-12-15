// Create/edit a folder for Games, Cheat sheets or Visualisations.
import { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'
import { ShuffleIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import {
  NOTEBOOK_ICONS,
  NotebookIcon,
  DEFAULT_NOTEBOOK_ICON_ID,
  isKnownNotebookIconId,
} from '@/components/brand/NotebookIcon'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { copy } from '@/copy'
import type { StudioFolder, StudioKind } from '@/lib/db'
import {
  NOTEBOOK_COLORS,
  normalizeNotebookColor,
  notebookTint,
  type NotebookColorIndex,
} from '@/lib/notebook-style'
import {
  createStudioFolder,
  updateStudioFolder,
} from '@/lib/repos/studio'

const NAME_MAX = 30

export type StudioFolderDialogProps = {
  open: boolean
  kind: StudioKind
  folder?: StudioFolder | null
  parentId?: string | null
  parentName?: string | null
  onOpenChange: (open: boolean) => void
}

export function StudioFolderDialog({
  open,
  kind,
  folder = null,
  parentId = null,
  parentName = null,
  onOpenChange,
}: StudioFolderDialogProps) {
  const isEdit = Boolean(folder)
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('📁')
  const [iconId, setIconId] = useState<string>(DEFAULT_NOTEBOOK_ICON_ID)
  const [colorIndex, setColorIndex] = useState<NotebookColorIndex>(0)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const nameId = useId()
  const formId = useId()
  const errorId = useId()
  const text = copy.studio.folderDialog
  const common = copy.studio.common

  useEffect(() => {
    if (!open) return
    const hasIcon = isKnownNotebookIconId(folder?.icon)
    setName(folder?.name ?? '')
    setEmoji(folder?.emoji ?? '📁')
    setIconId(hasIcon ? (folder?.icon ?? DEFAULT_NOTEBOOK_ICON_ID) : DEFAULT_NOTEBOOK_ICON_ID)
    setColorIndex(normalizeNotebookColor(folder?.colorIndex ?? 0))
    setError(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, folder])

  const previewName = name.trim().slice(0, NAME_MAX) || text.namePlaceholder
  const iconLabels = copy.notebooks.iconNames as Record<string, string>

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const trimmed = name.trim().slice(0, NAME_MAX)
    if (!trimmed) {
      setError(text.nameRequired)
      return
    }
    setSaving(true)
    try {
      if (folder) {
        const updated = await updateStudioFolder(folder.id, {
          name: trimmed,
          emoji,
          colorIndex,
          icon: iconId,
        })
        if (!updated) throw new Error('update failed')
        toast.success(text.updated)
      } else {
        await createStudioFolder(kind, {
          name: trimmed,
          emoji,
          colorIndex,
          icon: iconId,
          ...(parentId ? { parentId } : {}),
        })
        toast.success(text.created)
      }
      onOpenChange(false)
    } catch {
      toast.error(folder ? text.updateFailed : text.createFailed)
    } finally {
      setSaving(false)
    }
  }

  const shuffleStyle = () => {
    const nextIcon = NOTEBOOK_ICONS[Math.floor(Math.random() * NOTEBOOK_ICONS.length)]
    const nextColor = NOTEBOOK_COLORS[Math.floor(Math.random() * NOTEBOOK_COLORS.length)]
    if (nextIcon) setIconId(nextIcon.id)
    if (nextColor) setColorIndex(nextColor.index)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[calc(100dvh-1.25rem)] w-full max-w-[calc(100%-1.25rem)] flex-col gap-0 overflow-hidden rounded-xl p-0 sm:max-w-lg"
      >
        <DialogHeader className="flex shrink-0 flex-row items-start gap-3 border-b-2 border-foreground/80 bg-paper px-4 py-3.5 text-left sm:px-5">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <DialogTitle className="font-display text-lg leading-tight">
              {isEdit
                ? text.editTitle
                : parentId && parentName
                  ? text.createSubTitle
                  : text.createTitle}
            </DialogTitle>
            <DialogDescription className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {isEdit
                ? text.editDescription
                : parentId && parentName
                  ? text.createSubDescription.replace('{name}', parentName)
                  : text.createDescription}
            </DialogDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="size-11 shrink-0"
            aria-label={text.closeAria}
            onClick={() => onOpenChange(false)}
          >
            <XIcon aria-hidden="true" />
          </Button>
        </DialogHeader>

        <form
          id={formId}
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => void handleSubmit(event)}
        >
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
            <div className="flex min-w-0 flex-col gap-4">
              <div className="flex min-w-0 items-center gap-2">
                <div
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-border p-1.5"
                  style={{ backgroundColor: notebookTint(colorIndex, 10) }}
                >
                  <NotebookIcon
                    icon={iconId}
                    emoji={emoji}
                    colorIndex={colorIndex}
                    size="md"
                  />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {previewName}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  className="size-11 shrink-0"
                  aria-label="Folder style randomize kar"
                  onClick={shuffleStyle}
                >
                  <ShuffleIcon aria-hidden="true" className="size-4" />
                </Button>
              </div>

              <Field data-invalid={Boolean(error)}>
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <FieldLabel htmlFor={nameId}>{text.nameLabel}</FieldLabel>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground" aria-hidden="true">
                    {name.length}/{NAME_MAX}
                  </span>
                </div>
                <Input
                  id={nameId}
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value)
                    if (error) setError(null)
                  }}
                  maxLength={NAME_MAX}
                  placeholder={text.namePlaceholder}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? errorId : undefined}
                  autoComplete="off"
                  className="h-11 text-base"
                />
                {error ? (
                  <p id={errorId} className="text-xs font-medium text-destructive">
                    {error}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">{text.nameHint}</p>
                )}
              </Field>

              <div className="flex min-w-0 flex-col gap-2">
                <span id={`${nameId}-icon`} className="text-sm font-medium">
                  {text.iconLegend}
                </span>
                <div
                  role="group"
                  aria-labelledby={`${nameId}-icon`}
                  className="grid max-h-40 grid-cols-6 gap-1.5 overflow-y-auto overscroll-contain pr-1"
                >
                  {NOTEBOOK_ICONS.map(({ id, Icon }) => {
                    const selected = iconId === id
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-label={iconLabels[id] ?? id}
                        aria-pressed={selected}
                        title={iconLabels[id] ?? id}
                        onClick={() => setIconId(id)}
                        className={cn(
                          'flex size-11 items-center justify-center rounded-lg border text-base outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring',
                          selected
                            ? 'border-primary bg-accent text-primary'
                            : 'border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground',
                        )}
                      >
                        <Icon aria-hidden="true" className="size-4" />
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="flex min-w-0 flex-col gap-2">
                <span className="text-sm font-medium">{text.colorLegend}</span>
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label={text.colorLegend}>
                  {NOTEBOOK_COLORS.map((color) => {
                    const selected = colorIndex === color.index
                    const label =
                      copy.notebooks.colors[color.index] ?? `Colour ${color.index + 1}`
                    return (
                      <button
                        key={color.index}
                        type="button"
                        aria-label={label}
                        aria-pressed={selected}
                        title={label}
                        onClick={() => setColorIndex(color.index)}
                        className={cn(
                          'size-11 rounded-full border-2 p-1 outline-none transition-transform focus-visible:ring-3 focus-visible:ring-ring',
                          selected ? 'scale-105 border-foreground' : 'border-border hover:border-foreground/50',
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="block size-full rounded-full"
                          style={{ backgroundColor: color.cssVar }}
                        />
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-2 border-t border-border bg-popover px-4 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:flex-row sm:justify-end sm:px-5">
            <Button
              type="button"
              variant="ghost"
              className="min-h-11"
              onClick={() => onOpenChange(false)}
            >
              {common.cancel}
            </Button>
            <Button type="submit" className="min-h-11" disabled={saving}>
              {saving
                ? text.saving
                : isEdit
                  ? text.submitEdit
                  : text.submitCreate}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
