import { useEffect, useId, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { cn } from 'cn'
import { LIMITS } from '@shared/limits'
import { CheckIcon, ChevronRightIcon, ShuffleIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'
import {
  DEFAULT_NOTEBOOK_ICON_ID,
  NOTEBOOK_ICONS,
  NotebookIcon,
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
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { copy } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'
import type { Notebook } from '@/lib/db'
import {
  NOTEBOOK_COLORS,
  normalizeNotebookColor,
  notebookTint,
  type NotebookColorIndex,
} from '@/lib/notebook-style'
import {
  createNotebook,
  deleteNotebook,
  setNotebookBrief,
  updateNotebook,
} from '@/lib/repos/notebooks'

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

type ResponsiveOverlayProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  children?: ReactNode
  footer?: ReactNode
}

/** Phones get a bottom Drawer; tablet/desktop get a centred Dialog (design-system §5.9). */
function ResponsiveOverlay({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
}: ResponsiveOverlayProps) {
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent>
          <div className="flex min-w-0 shrink-0 items-start justify-between gap-2 px-4 pt-2">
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
          {children ? (
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
              {children}
            </div>
          ) : null}
          {footer ? (
            <div
              className="shrink-0 border-t border-border/70 bg-popover px-4 pt-3"
              style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
            >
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
        className="flex max-h-[min(90dvh,44rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
        showCloseButton={false}
      >
        <div className="flex min-w-0 shrink-0 items-start justify-between gap-2 px-4 pt-4">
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
        {children ? (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
            {children}
          </div>
        ) : null}
        {footer ? (
          <div className="shrink-0 border-t border-border/70 bg-muted/30 px-4 py-3">{footer}</div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

export type NotebookDialogProps = {
  open: boolean
  /** Present in edit mode; `null`/undefined creates a new notebook. */
  notebook?: Notebook | null
  /** Create a nested folder inside this parent folder. */
  parentId?: string | null
  parentName?: string | null
  onOpenChange: (open: boolean) => void
  /** Called with the freshly created folder (e.g. to move chats into it right away). */
  onCreated?: (notebook: Notebook) => void
}

/** Create/edit folder: name ≤ 30, react-icons icon or emoji, 7 theme colours. */
export function NotebookDialog({
  open,
  notebook,
  parentId = null,
  parentName = null,
  onOpenChange,
  onCreated,
}: NotebookDialogProps) {
  const isEdit = Boolean(notebook)
  const [name, setName] = useState('')
  const [brief, setBrief] = useState('')
  const [emoji, setEmoji] = useState<string>(DEFAULT_EMOJI)
  const [iconId, setIconId] = useState<string | null>(DEFAULT_NOTEBOOK_ICON_ID)
  const [pickerTab, setPickerTab] = useState<'icons' | 'emoji'>('icons')
  const [colorIndex, setColorIndex] = useState<NotebookColorIndex>(0)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const nameId = useId()
  const briefId = useId()
  const formId = useId()
  const errorId = useId()

  useEffect(() => {
    if (!open) return
    const hasIcon = isKnownNotebookIconId(notebook?.icon)
    setName(notebook?.name ?? '')
    setBrief(notebook?.brief ?? '')
    setEmoji(notebook?.emoji ?? DEFAULT_EMOJI)
    setIconId(hasIcon ? notebook!.icon! : notebook ? null : DEFAULT_NOTEBOOK_ICON_ID)
    setPickerTab(hasIcon || !notebook ? 'icons' : 'emoji')
    setColorIndex(normalizeNotebookColor(notebook?.colorIndex ?? 0))
    setError(null)
  }, [open, notebook])

  const previewIcon = pickerTab === 'icons' ? iconId : null
  const previewEmoji = emoji
  const previewName = name.trim().slice(0, NAME_MAX) || copy.notebooks.previewNamePlaceholder

  const colorLabels = copy.notebooks.colors
  const iconLabels = copy.notebooks.iconNames as Record<string, string>

  const preview = useMemo(
    () => (
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.notebooks.previewLabel}
        </span>
        <div
          data-slot="notebook-preview"
          className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-sidebar/70 p-1.5 text-sidebar-foreground"
          style={{ backgroundColor: notebookTint(colorIndex, 8) }}
        >
          <ChevronRightIcon
            aria-hidden="true"
            className="size-4 shrink-0 text-sidebar-foreground/70"
          />
          <NotebookIcon
            icon={previewIcon}
            emoji={previewEmoji}
            colorIndex={colorIndex}
            size="md"
          />
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{previewName}</span>
          <span
            className="shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums"
            style={{ backgroundColor: notebookTint(colorIndex, 22) }}
          >
            {copy.notebooks.previewCount.replace('{count}', '0')}
          </span>
        </div>
      </div>
    ),
    [colorIndex, previewEmoji, previewIcon, previewName],
  )

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const trimmed = name.trim().slice(0, NAME_MAX)
    if (!trimmed) {
      setError(copy.notebooks.nameRequired)
      return
    }
    const icon = pickerTab === 'icons' ? (iconId ?? DEFAULT_NOTEBOOK_ICON_ID) : undefined
    setSaving(true)
    try {
      if (notebook) {
        await updateNotebook(notebook.id, {
          name: trimmed,
          emoji,
          colorIndex,
          icon,
        })
        await setNotebookBrief(notebook.id, brief.trim() || null)
        toast(copy.notebooks.updated)
      } else {
        const created = await createNotebook({
          name: trimmed,
          emoji,
          colorIndex,
          ...(icon ? { icon } : {}),
          ...(parentId ? { parentId } : {}),
        })
        toast(copy.notebooks.created)
        onCreated?.(created)
      }
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  const shuffleStyle = () => {
    const nextIcon = NOTEBOOK_ICONS[Math.floor(Math.random() * NOTEBOOK_ICONS.length)]
    const nextColor = NOTEBOOK_COLORS[Math.floor(Math.random() * NOTEBOOK_COLORS.length)]
    if (nextIcon) setIconId(nextIcon.id)
    if (nextColor) setColorIndex(nextColor.index)
    setPickerTab('icons')
  }

  return (
    <ResponsiveOverlay
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? copy.notebooks.editTitle : copy.notebooks.createTitle}
      description={
        isEdit
          ? copy.notebooks.editDescription
          : parentId && parentName
            ? copy.notebooks.createInside.replace('{name}', parentName)
            : copy.notebooks.createDescription
      }
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => onOpenChange(false)}
          >
            {copy.notebooks.cancel}
          </Button>
          <Button type="submit" form={formId} className="min-h-11" disabled={saving}>
            {isEdit ? copy.notebooks.save : copy.notebooks.createSubmit}
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        className="flex min-w-0 flex-col gap-4 pt-2"
        onSubmit={(event) => void handleSubmit(event)}
      >
        <div className="flex min-w-0 items-end gap-2">
          <div className="min-w-0 flex-1">{preview}</div>
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            className="size-11 shrink-0"
            aria-label={copy.notebooks.shuffleAria}
            title={copy.notebooks.shuffle}
            onClick={shuffleStyle}
          >
            <ShuffleIcon aria-hidden="true" className="size-4" />
          </Button>
        </div>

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

        {isEdit ? (
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex min-w-0 items-center justify-between gap-2">
              <label htmlFor={briefId} className="text-sm font-medium text-foreground">
                {copy.folders.briefLabel}
              </label>
              <span
                className="shrink-0 text-xs tabular-nums text-muted-foreground"
                aria-hidden="true"
              >
                {brief.length}/{LIMITS.folderBriefChars}
              </span>
            </div>
            <Textarea
              id={briefId}
              value={brief}
              onChange={(event) => setBrief(event.target.value)}
              maxLength={LIMITS.folderBriefChars}
              placeholder={copy.folders.briefPlaceholder}
              rows={3}
              aria-describedby={`${briefId}-help`}
              className="min-h-20 text-base md:text-sm"
            />
            <p
              id={`${briefId}-help`}
              className="min-w-0 text-xs text-muted-foreground wrap-break-word"
            >
              {copy.folders.briefHelp}
            </p>
          </div>
        ) : null}

        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <span id={`${nameId}-icon`} className="text-sm font-medium text-foreground">
              {copy.notebooks.iconLabel}
            </span>
            <div
              role="tablist"
              aria-label={copy.notebooks.iconLabel}
              className="flex rounded-lg border border-border bg-muted/50 p-0.5"
            >
              {(['icons', 'emoji'] as const).map((tab) => {
                const selected = pickerTab === tab
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className={cn(
                      'min-h-11 rounded-lg px-3 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                      selected
                        ? 'bg-background text-foreground shadow-soft'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                    onClick={() => setPickerTab(tab)}
                  >
                    {tab === 'icons' ? copy.notebooks.iconTab : copy.notebooks.emojiTab}
                  </button>
                )
              })}
            </div>
          </div>

          {pickerTab === 'icons' ? (
            <div
              role="group"
              aria-labelledby={`${nameId}-icon`}
              className="grid grid-cols-6 gap-1.5"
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
                        ? 'border-transparent ring-2 ring-ring ring-offset-2 ring-offset-popover'
                        : 'border-transparent hover:bg-muted',
                    )}
                    style={
                      selected
                        ? { backgroundColor: notebookTint(colorIndex, 26) }
                        : undefined
                    }
                  >
                    <Icon aria-hidden="true" className="size-5 shrink-0" />
                  </Button>
                )
              })}
            </div>
          ) : (
            <div
              role="group"
              aria-labelledby={`${nameId}-icon`}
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
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <span id={`${nameId}-color`} className="text-sm font-medium text-foreground">
            {copy.notebooks.colorLabel}
          </span>
          <div
            role="group"
            aria-labelledby={`${nameId}-color`}
            className="flex flex-wrap items-center gap-2"
          >
            {NOTEBOOK_COLORS.map((option) => {
              const selected = colorIndex === option.index
              const label = colorLabels[option.index] ?? String(option.index)
              return (
                <button
                  key={option.index}
                  type="button"
                  aria-pressed={selected}
                  aria-label={label}
                  title={label}
                  onClick={() => setColorIndex(option.index)}
                  className={cn(
                    'relative flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-foreground/75 outline-none transition-transform focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover active:scale-95',
                    selected && 'ring-2 ring-ring ring-offset-2 ring-offset-popover',
                  )}
                  style={{ backgroundColor: option.cssVar }}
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
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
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
      }
    />
  )
}
