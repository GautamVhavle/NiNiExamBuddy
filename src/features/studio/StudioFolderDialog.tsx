// Create/edit a folder for Games, Cheat sheets or Visualisations.
import { useEffect, useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { CheckIcon, ChevronRightIcon, ShuffleIcon, XIcon } from 'lucide-react'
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
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { copy } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'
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

type FolderOverlayProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  closeAria: string
  children?: ReactNode
  footer?: ReactNode
}

/**
 * Paper folder form shell: phones get a bottom Drawer, tablet/desktop get the
 * centred Dialog (design-system §5.9). Both share the same paper header,
 * scrollable body and safe-area footer.
 */
function FolderOverlay({
  open,
  onOpenChange,
  title,
  description,
  closeAria,
  children,
  footer,
}: FolderOverlayProps) {
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent className="max-h-[calc(100dvh-1.5rem)] rounded-t-2xl! border-t-2! border-foreground/80 bg-paper text-foreground [--drawer-bleed-background:var(--color-paper)]">
          <div className="flex min-w-0 shrink-0 items-start justify-between gap-2 border-b-2 border-foreground/80 bg-paper px-4 pt-2 pb-3 text-left">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <DrawerTitle className="min-w-0 font-display text-lg leading-tight text-foreground wrap-break-word">
                {title}
              </DrawerTitle>
              <DrawerDescription className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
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
                  aria-label={closeAria}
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
          {footer ? (
            <div className="shrink-0 border-t-2 border-foreground/80 bg-paper px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
              {footer}
            </div>
          ) : null}
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[calc(100dvh-1.25rem)] w-full max-w-[calc(100%-1.25rem)] flex-col gap-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper p-0 text-foreground shadow-ink ring-0 sm:max-w-md"
      >
        <div className="flex min-w-0 shrink-0 items-start justify-between gap-2 border-b-2 border-foreground/80 bg-paper px-5 pt-4 pb-3">
          <DialogHeader className="min-w-0 flex-1 gap-0.5 text-left">
            <DialogTitle className="min-w-0 font-display text-lg leading-tight text-foreground wrap-break-word">
              {title}
            </DialogTitle>
            <DialogDescription className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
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
                aria-label={closeAria}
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
        {footer ? (
          <div className="shrink-0 border-t-2 border-foreground/80 bg-paper px-5 py-3">
            {footer}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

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
  const hintId = useId()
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

  const previewName = name.trim().slice(0, NAME_MAX) || text.previewNamePlaceholder
  const iconLabels = copy.notebooks.iconNames as Record<string, string>
  const title = isEdit
    ? text.editTitle
    : parentId && parentName
      ? text.createSubTitle
      : text.createTitle
  const description = isEdit
    ? text.editDescription
    : parentId && parentName
      ? text.createSubDescription.replace('{name}', parentName)
      : text.createDescription
  const preview = (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="font-hand text-xs font-bold text-muted-foreground">
        {text.previewLabel}
      </span>
      <div
        data-slot="studio-folder-preview"
        className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-sidebar/70 p-1.5 text-sidebar-foreground"
        style={{ backgroundColor: notebookTint(colorIndex, 8) }}
      >
        <ChevronRightIcon
          aria-hidden="true"
          className="size-4 shrink-0 text-sidebar-foreground/70"
        />
        <NotebookIcon icon={iconId} emoji={emoji} colorIndex={colorIndex} size="md" />
        <span title={previewName} className="min-w-0 flex-1 truncate text-sm font-medium">
          {previewName}
        </span>
        <span
          className="shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums"
          style={{ backgroundColor: notebookTint(colorIndex, 22) }}
        >
          {common.folderItems.replace('{n}', '0')}
        </span>
      </div>
    </div>
  )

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
    <FolderOverlay
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      closeAria={text.closeAria}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => onOpenChange(false)}
          >
            {common.cancel}
          </Button>
          <Button type="submit" form={formId} className="min-h-11" disabled={saving}>
            {saving ? text.saving : isEdit ? text.submitEdit : text.submitCreate}
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        className="flex min-w-0 flex-col gap-4"
        onSubmit={(event) => void handleSubmit(event)}
      >
        <div className="flex min-w-0 items-end gap-2">
          <div className="min-w-0 flex-1">{preview}</div>
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            className="size-11 shrink-0"
            aria-label={text.shuffleAria}
            title={text.shuffle}
            onClick={shuffleStyle}
          >
            <ShuffleIcon aria-hidden="true" className="size-4" />
          </Button>
        </div>

        <Field data-invalid={Boolean(error)}>
          <div className="flex min-w-0 items-center justify-between gap-2">
            <FieldLabel htmlFor={nameId}>{text.nameLabel}</FieldLabel>
            <span
              className="shrink-0 text-xs tabular-nums text-muted-foreground"
              aria-hidden="true"
            >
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
            aria-describedby={error ? errorId : hintId}
            autoComplete="off"
            className="h-11 text-base"
          />
          {error ? (
            <p
              id={errorId}
              role="alert"
              className="min-w-0 text-xs font-medium text-destructive wrap-break-word"
            >
              {error}
            </p>
          ) : (
            <p id={hintId} className="min-w-0 text-xs text-muted-foreground wrap-break-word">
              {text.nameHint}
            </p>
          )}
        </Field>

        <div className="flex min-w-0 flex-col gap-2">
          <span id={`${nameId}-icon`} className="text-sm font-medium text-foreground">
            {text.iconLegend}
          </span>
          <div
            role="group"
            aria-labelledby={`${nameId}-icon`}
            className="grid grid-cols-5 gap-1.5 min-[360px]:grid-cols-6"
          >
            {NOTEBOOK_ICONS.map(({ id, Icon }) => {
              const selected = iconId === id
              const label = iconLabels[id] ?? id
              return (
                <Button
                  key={id}
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  aria-pressed={selected}
                  aria-label={label}
                  title={label}
                  onClick={() => setIconId(id)}
                  className={cn(
                    'size-11 rounded-xl border p-0 text-foreground',
                    selected
                      ? 'border-transparent ring-2 ring-ring ring-offset-2 ring-offset-paper'
                      : 'border-transparent hover:bg-muted',
                  )}
                  style={
                    selected ? { backgroundColor: notebookTint(colorIndex, 26) } : undefined
                  }
                >
                  <Icon aria-hidden="true" className="size-5 shrink-0" />
                </Button>
              )
            })}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <span id={`${nameId}-color`} className="text-sm font-medium text-foreground">
            {text.colorLegend}
          </span>
          <div
            role="group"
            aria-labelledby={`${nameId}-color`}
            className="flex flex-wrap items-center gap-2"
          >
            {NOTEBOOK_COLORS.map((color) => {
              const selected = colorIndex === color.index
              const label = copy.notebooks.colors[color.index] ?? String(color.index)
              return (
                <button
                  key={color.index}
                  type="button"
                  data-motion-still
                  aria-pressed={selected}
                  aria-label={label}
                  title={label}
                  onClick={() => setColorIndex(color.index)}
                  className={cn(
                    'relative flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-foreground/75 outline-none transition-transform focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-paper active:scale-95 motion-reduce:transition-none',
                    selected && 'ring-2 ring-ring ring-offset-2 ring-offset-paper',
                  )}
                  style={{ backgroundColor: color.cssVar }}
                >
                  {selected ? (
                    <span className="flex size-6 items-center justify-center rounded-full bg-popover text-foreground shadow-soft">
                      <CheckIcon aria-hidden="true" className="size-3.5" />
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </div>
      </form>
    </FolderOverlay>
  )
}
