import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { ComponentProps, FormEvent, ReactNode } from 'react'
import { cn } from 'cn'
import { LIMITS } from '@shared/limits'
import {
  CheckIcon,
  LoaderCircleIcon,
  ShuffleIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react'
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
  DrawerTitle,
} from '@/components/ui/drawer'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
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

const PICKER_TAB_CLASS = cn(
  'h-auto min-h-11 flex-none gap-1 rounded-md border border-transparent px-3 font-hand text-xs font-bold whitespace-nowrap text-muted-foreground',
  'transition-[color,background-color,border-color] duration-150 ease-out hover:bg-paper/70 hover:text-foreground',
  'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring',
  'data-active:border-foreground/60 data-active:bg-paper data-active:text-foreground data-active:shadow-none',
  'motion-reduce:transition-none after:hidden',
)

const PAPER_INPUT_CLASS =
  'h-11 min-w-0 rounded-xl border-2 border-foreground/40 bg-background/70 px-3 text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring md:text-base'

type NotebookOverlayProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  icon: ReactNode
  dataSlot?: string
  initialFocus?: ComponentProps<typeof DialogContent>['initialFocus']
  children?: ReactNode
  footer?: ReactNode
}

/**
 * Paper folder-form shell: phones get a bottom Drawer, tablet/desktop the
 * centred Dialog (design-system §7 folder dialog). Both share the ink header,
 * scrollable body and safe-area footer.
 */
function NotebookOverlay({
  open,
  onOpenChange,
  title,
  description,
  icon,
  dataSlot,
  initialFocus,
  children,
  footer,
}: NotebookOverlayProps) {
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent
          initialFocus={initialFocus}
          className="max-h-[calc(100dvh-1.5rem)] rounded-t-2xl! border-t-2! border-foreground/80 bg-paper text-foreground [--drawer-bleed-background:var(--color-paper)]"
        >
          <div data-slot={dataSlot} className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="flex min-w-0 shrink-0 items-start gap-3 border-b-2 border-foreground/80 bg-paper px-4 pt-2 pb-3">
              {icon}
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
                    aria-label={copy.common.close}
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
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        initialFocus={initialFocus}
        className="flex max-h-[calc(100dvh-1.25rem)] w-full max-w-[calc(100%-1.25rem)] flex-col gap-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper p-0 text-foreground shadow-ink ring-0 sm:max-w-md"
      >
        <div data-slot={dataSlot} className="flex min-h-0 min-w-0 flex-col">
          <div className="flex min-w-0 shrink-0 items-start gap-3 border-b-2 border-foreground/80 bg-paper px-5 pt-4 pb-3">
            {icon}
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
                  aria-label={copy.common.close}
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
        </div>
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
          className="relative flex min-w-0 items-center gap-2 overflow-hidden rounded-xl border-2 p-2 pr-2.5 text-foreground shadow-ink"
          style={{
            backgroundColor: notebookTint(colorIndex, 10),
            borderColor: notebookTint(colorIndex, 40),
          }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1.5"
            style={{ backgroundColor: notebookTint(colorIndex, 38) }}
          />
          <NotebookIcon
            icon={previewIcon}
            emoji={previewEmoji}
            colorIndex={colorIndex}
            size="md"
            className="ml-1 border-2"
          />
          <span
            title={previewName}
            className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground"
          >
            {previewName}
          </span>
          <span className="shrink-0 rounded-full border border-foreground/20 bg-paper px-2 py-0.5 font-hand text-xs leading-none font-bold text-foreground tabular-nums">
            {copy.notebooks.previewCount.replace('{count}', '0')}
          </span>
        </div>
      </div>
    ),
    [colorIndex, previewEmoji, previewIcon, previewName],
  )

  const headerIcon = (
    <NotebookIcon
      icon={previewIcon}
      emoji={previewEmoji}
      colorIndex={colorIndex}
      size="lg"
      className="mt-0.5 size-11 rounded-xl border-2 text-lg"
    />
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
    <NotebookOverlay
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
      icon={headerIcon}
      dataSlot="notebook-dialog"
      footer={
        <div className="flex min-w-0 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 px-4 whitespace-normal"
            onClick={() => onOpenChange(false)}
          >
            {copy.notebooks.cancel}
          </Button>
          <Button
            type="submit"
            form={formId}
            className="min-h-11 gap-1.5 px-4 whitespace-normal"
            disabled={saving}
            aria-busy={saving || undefined}
          >
            {saving ? (
              <LoaderCircleIcon
                data-icon="inline-start"
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
              />
            ) : null}
            {saving
              ? copy.notebooks.saving
              : isEdit
                ? copy.notebooks.save
                : copy.notebooks.createSubmit}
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
              className="shrink-0 rounded-full border border-foreground/20 bg-background px-2 py-0.5 font-hand text-xs leading-none font-bold text-muted-foreground tabular-nums"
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
            className={PAPER_INPUT_CLASS}
          />
          {error ? (
            <p
              id={errorId}
              role="alert"
              className="min-w-0 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-xs leading-snug font-medium text-destructive wrap-break-word [overflow-wrap:anywhere]"
            >
              {error}
            </p>
          ) : null}
        </Field>

        {isEdit ? (
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex min-w-0 items-center justify-between gap-2">
              <label htmlFor={briefId} className="text-sm font-semibold text-foreground">
                {copy.folders.briefLabel}
              </label>
              <span
                className="shrink-0 rounded-full border border-foreground/20 bg-background px-2 py-0.5 font-hand text-xs leading-none font-bold text-muted-foreground tabular-nums"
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
              className="min-h-20 rounded-xl border-2 border-foreground/40 bg-background/70 px-3 py-2.5 text-base leading-relaxed text-foreground shadow-none md:text-base"
            />
            <p
              id={`${briefId}-help`}
              className="min-w-0 rounded-lg border border-dashed border-foreground/20 bg-card/50 px-2.5 py-1.5 text-xs leading-snug text-muted-foreground wrap-break-word"
            >
              {copy.folders.briefHelp}
            </p>
          </div>
        ) : null}

        <Tabs
          value={pickerTab}
          onValueChange={(value) => {
            if (value === 'icons' || value === 'emoji') setPickerTab(value)
          }}
          className="min-w-0 gap-2"
        >
          <div className="flex min-w-0 items-center justify-between gap-2">
            <span id={`${nameId}-icon`} className="text-sm font-semibold text-foreground">
              {copy.notebooks.iconLabel}
            </span>
            <TabsList
              activateOnFocus
              aria-label={copy.notebooks.iconLabel}
              className="h-auto! w-fit min-w-0 gap-0.5 rounded-lg border border-foreground/25 bg-background/60 p-0.5"
            >
              <TabsTrigger value="icons" type="button" className={PICKER_TAB_CLASS}>
                {copy.notebooks.iconTab}
              </TabsTrigger>
              <TabsTrigger value="emoji" type="button" className={PICKER_TAB_CLASS}>
                {copy.notebooks.emojiTab}
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="icons" className="min-w-0">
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
                      'relative size-11 justify-self-start rounded-xl border p-0 text-foreground',
                      selected
                        ? 'border-transparent ring-2 ring-ring ring-offset-2 ring-offset-paper'
                        : 'border-transparent hover:bg-muted',
                    )}
                    style={
                      selected ? { backgroundColor: notebookTint(colorIndex, 26) } : undefined
                    }
                  >
                    <Icon aria-hidden="true" className="size-5 shrink-0" />
                    {selected ? (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full border border-foreground/20 bg-paper text-primary shadow-soft"
                      >
                        <CheckIcon className="size-2.5" />
                      </span>
                    ) : null}
                  </Button>
                )
              })}
            </div>
          </TabsContent>

          <TabsContent value="emoji" className="min-w-0">
            <div
              role="group"
              aria-labelledby={`${nameId}-icon`}
              className="grid grid-cols-5 gap-1.5 min-[360px]:grid-cols-6"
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
                    title={option}
                    onClick={() => setEmoji(option)}
                    className={cn(
                      'size-11 justify-self-start rounded-xl border p-0 text-lg',
                      selected
                        ? 'border-foreground/40 bg-accent ring-2 ring-ring ring-offset-2 ring-offset-paper'
                        : 'border-transparent hover:bg-muted',
                    )}
                  >
                    <span aria-hidden="true">{option}</span>
                  </Button>
                )
              })}
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex min-w-0 flex-col gap-2">
          <span id={`${nameId}-color`} className="text-sm font-semibold text-foreground">
            {copy.notebooks.colorLabel}
          </span>
          <div
            role="group"
            aria-labelledby={`${nameId}-color`}
            className="grid grid-cols-4 gap-2 min-[380px]:grid-cols-7 min-[380px]:gap-1.5"
          >
            {NOTEBOOK_COLORS.map((option) => {
              const selected = colorIndex === option.index
              const label = colorLabels[option.index] ?? String(option.index)
              return (
                <button
                  key={option.index}
                  type="button"
                  data-motion-still
                  aria-pressed={selected}
                  aria-label={label}
                  title={label}
                  onClick={() => setColorIndex(option.index)}
                  className={cn(
                    'relative flex size-11 shrink-0 items-center justify-center justify-self-start rounded-full border-2 border-foreground/75 outline-none transition-transform duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-paper active:scale-95 motion-reduce:transition-none',
                    selected && 'ring-2 ring-ring ring-offset-2 ring-offset-paper',
                  )}
                  style={{ backgroundColor: option.cssVar }}
                >
                  {selected ? (
                    <span className="flex size-6 items-center justify-center rounded-full border border-foreground/20 bg-paper text-foreground shadow-soft">
                      <CheckIcon aria-hidden="true" className="size-3.5" />
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </div>
      </form>
    </NotebookOverlay>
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
  const cancelRef = useRef<HTMLButtonElement>(null)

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

  const icon = (
    <span
      aria-hidden="true"
      className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-xl border-2 border-foreground/80 bg-destructive/10 text-destructive shadow-ink"
    >
      <Trash2Icon className="size-5 shrink-0" />
    </span>
  )

  return (
    <NotebookOverlay
      open={open}
      onOpenChange={onOpenChange}
      title={copy.notebooks.deleteTitle}
      description={copy.notebooks.deleteDescription.replace('{name}', notebook?.name ?? '')}
      icon={icon}
      dataSlot="notebook-delete-confirm"
      initialFocus={cancelRef}
      footer={
        <div className="flex min-w-0 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            ref={cancelRef}
            type="button"
            variant="outline"
            className="min-h-11 px-4 whitespace-normal"
            disabled={deleting}
            onClick={() => onOpenChange(false)}
          >
            {copy.notebooks.deleteConfirmNo}
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="min-h-11 gap-1.5 border-2 border-destructive/50 px-4 py-2 font-semibold whitespace-normal"
            disabled={deleting || !notebook}
            aria-busy={deleting || undefined}
            onClick={() => void handleDelete()}
          >
            {deleting ? (
              <LoaderCircleIcon
                data-icon="inline-start"
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
              />
            ) : (
              <Trash2Icon data-icon="inline-start" aria-hidden="true" />
            )}
            {deleting ? copy.notebooks.deleteBusy : copy.notebooks.deleteConfirmYes}
          </Button>
        </div>
      }
    />
  )
}
