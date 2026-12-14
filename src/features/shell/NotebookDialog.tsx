import { useEffect, useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { cn } from 'cn'
import { CheckIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'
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
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { copy } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'
import type { Notebook } from '@/lib/db'
import { createNotebook, deleteNotebook, updateNotebook } from '@/lib/repos/notebooks'

const NAME_MAX = 30

const NOTEBOOK_EMOJIS = [
  '📗',
  '📘',
  '📕',
  '📙',
  '📓',
  '📔',
  '🧪',
  '🧬',
  '🔬',
  '📐',
  '📏',
  '🧮',
  '🗺️',
  '🌍',
  '🧠',
  '💡',
  '✏️',
  '📝',
  '🖊️',
  '🔥',
  '⚗️',
  '🪐',
  '🧫',
  '📊',
] as const

const DEFAULT_EMOJI = NOTEBOOK_EMOJIS[0]

const NOTEBOOK_COLORS = [
  { index: 0 as const, className: 'bg-hl-1' },
  { index: 1 as const, className: 'bg-hl-2' },
  { index: 2 as const, className: 'bg-hl-3' },
] as const

type ResponsiveOverlayProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  children: ReactNode
}

/** Phones get a bottom Drawer; tablet/desktop get a centred Dialog (design-system §5.9). */
function ResponsiveOverlay({
  open,
  onOpenChange,
  title,
  description,
  children,
}: ResponsiveOverlayProps) {
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent>
          <div className="flex min-w-0 items-start justify-between gap-2 px-4 pt-2">
            <DrawerHeader className="min-w-0 flex-1 p-0 pb-2 text-left">
              <DrawerTitle>{title}</DrawerTitle>
              <DrawerDescription>{description}</DrawerDescription>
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
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
            {children}
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" showCloseButton={false}>
        <div className="flex min-w-0 items-start justify-between gap-2">
          <DialogHeader className="min-w-0 flex-1 gap-1">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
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
        {children}
      </DialogContent>
    </Dialog>
  )
}

export type NotebookDialogProps = {
  open: boolean
  /** Present in edit mode; `null`/undefined creates a new notebook. */
  notebook?: Notebook | null
  onOpenChange: (open: boolean) => void
}

/** Create/edit notebook: name ≤ 30, 24-emoji picker, colour 0–2. */
export function NotebookDialog({ open, notebook, onOpenChange }: NotebookDialogProps) {
  const isEdit = Boolean(notebook)
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState<string>(DEFAULT_EMOJI)
  const [colorIndex, setColorIndex] = useState<0 | 1 | 2>(0)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const nameId = useId()
  const errorId = useId()

  useEffect(() => {
    if (!open) return
    setName(notebook?.name ?? '')
    setEmoji(notebook?.emoji ?? DEFAULT_EMOJI)
    setColorIndex(notebook?.colorIndex ?? 0)
    setError(null)
  }, [open, notebook])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const trimmed = name.trim().slice(0, NAME_MAX)
    if (!trimmed) {
      setError(copy.notebooks.nameRequired)
      return
    }
    setSaving(true)
    try {
      if (notebook) {
        await updateNotebook(notebook.id, { name: trimmed, emoji, colorIndex })
        toast(copy.notebooks.updated)
      } else {
        await createNotebook({ name: trimmed, emoji, colorIndex })
        toast(copy.notebooks.created)
      }
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <ResponsiveOverlay
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? copy.notebooks.editTitle : copy.notebooks.createTitle}
      description={isEdit ? copy.notebooks.editDescription : copy.notebooks.createDescription}
    >
      <form
        className="flex min-w-0 flex-col gap-4 pt-2"
        onSubmit={(event) => void handleSubmit(event)}
      >
        <Field data-invalid={Boolean(error)}>
          <div className="flex min-w-0 items-center justify-between gap-2">
            <FieldLabel htmlFor={nameId}>{copy.notebooks.nameLabel}</FieldLabel>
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
            placeholder={copy.notebooks.namePlaceholder}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            autoComplete="off"
            className="h-11 text-base"
          />
          {error ? (
            <p id={errorId} className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
        </Field>

        <div className="flex min-w-0 flex-col gap-1.5">
          <span id={`${nameId}-emoji`} className="text-sm font-medium text-foreground">
            {copy.notebooks.emojiLabel}
          </span>
          <div
            role="group"
            aria-labelledby={`${nameId}-emoji`}
            className="grid grid-cols-6 gap-1"
          >
            {NOTEBOOK_EMOJIS.map((option) => {
              const selected = emoji === option
              return (
                <Button
                  key={option}
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  aria-pressed={selected}
                  onClick={() => setEmoji(option)}
                  className={cn(
                    'size-11 text-lg',
                    selected && 'bg-accent ring-2 ring-ring',
                  )}
                >
                  {option}
                </Button>
              )
            })}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5">
          <span id={`${nameId}-color`} className="text-sm font-medium text-foreground">
            {copy.notebooks.colorLabel}
          </span>
          <div
            role="group"
            aria-labelledby={`${nameId}-color`}
            className="flex items-center gap-2"
          >
            {NOTEBOOK_COLORS.map((option) => {
              const selected = colorIndex === option.index
              return (
                <Button
                  key={option.index}
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  aria-pressed={selected}
                  aria-label={copy.notebooks.colors[option.index]}
                  onClick={() => setColorIndex(option.index)}
                  className={cn(
                    'size-11 rounded-full border-2 border-foreground/80 p-0',
                    option.className,
                    selected && 'ring-2 ring-ring ring-offset-2 ring-offset-popover',
                  )}
                >
                  {selected ? (
                    <CheckIcon aria-hidden="true" className="size-5 text-hl-ink" />
                  ) : null}
                </Button>
              )
            })}
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => onOpenChange(false)}
          >
            {copy.notebooks.cancel}
          </Button>
          <Button type="submit" className="min-h-11" disabled={saving}>
            {isEdit ? copy.notebooks.save : copy.notebooks.createSubmit}
          </Button>
        </div>
      </form>
    </ResponsiveOverlay>
  )
}

export type DeleteNotebookDialogProps = {
  open: boolean
  notebook?: Notebook | null
  onOpenChange: (open: boolean) => void
}

/** Confirmation for notebook deletion; the repo moves its threads back to loose chats. */
export function DeleteNotebookDialog({
  open,
  notebook,
  onOpenChange,
}: DeleteNotebookDialogProps) {
  const [deleting, setDeleting] = useState(false)

  const handleDelete = async () => {
    if (!notebook || deleting) return
    setDeleting(true)
    try {
      const deleted = await deleteNotebook(notebook.id)
      if (deleted) toast(copy.notebooks.deleted)
      onOpenChange(false)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <ResponsiveOverlay
      open={open}
      onOpenChange={onOpenChange}
      title={copy.notebooks.deleteTitle}
      description={copy.notebooks.deleteDescription.replace('{name}', notebook?.name ?? '')}
    >
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => onOpenChange(false)}
        >
          {copy.notebooks.deleteConfirmNo}
        </Button>
        <Button
          type="button"
          variant="destructive"
          className="min-h-11"
          disabled={deleting || !notebook}
          onClick={() => void handleDelete()}
        >
          {copy.notebooks.deleteConfirmYes}
        </Button>
      </div>
    </ResponsiveOverlay>
  )
}
