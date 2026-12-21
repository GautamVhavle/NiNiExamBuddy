// memory-board.tsx, presentational sticky-note board for Settings › Yaadein
// (Task 10.3): kind-grouped sticky notes, inline edit, the "Naya note" paper
// form, the empty desk note and the paused slip. Persistence, toasts, saved
// tick and haptic live in `MemoryManager.tsx`; the kitchen sink renders this
// same board with local state.
import { useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { FishIcon, PencilIcon, PinIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { cn } from 'cn'
import { LIMITS } from '@shared/limits'
import { stripEmDashes } from '@shared/text'
import type { MemoryItem, MemoryKind } from '@shared/types'
import { EmptyState } from '@/components/layout/EmptyState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Item, ItemActions, ItemContent } from '@/components/ui/item'
import { copy } from '@/copy'
import { ChoiceGroup } from '@/features/settings/ChoiceGroup'
import { ConfirmDialog } from '@/features/settings/ConfirmDialog'
import { duration, ease, presets, spring, useMotionPrefs } from '@/lib/motion'
import { MEMORY_KIND_ORDER } from './kinds'

/** Light pin/slap for a freshly saved note (reduced motion: fade only). */
const freshVariants: Variants = {
  hidden: { opacity: 0, y: -6, scale: 1.04, rotate: -1.5 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    rotate: 0,
    transition: spring.bouncy,
  },
  exit: {
    opacity: 0,
    scale: 1.02,
    transition: { duration: duration.fast, ease: ease.out },
  },
}

/** Reduced motion: opacity only, no slide or slap. */
const fadeVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: duration.base, ease: ease.out },
  },
  exit: {
    opacity: 0,
    transition: { duration: duration.fast, ease: ease.out },
  },
}

export type MemoryPausedNoteProps = {
  className?: string
}

/** Calm paper slip shown under the switch when memory is paused. */
export function MemoryPausedNote({ className }: MemoryPausedNoteProps) {
  return (
    <div
      data-slot="memory-paused-note"
      className={cn(
        'relative flex min-w-0 items-start gap-2.5 rounded-[6px] border-2 border-foreground/60 bg-paper px-3 py-2.5 text-foreground shadow-ink',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-md border border-foreground/40 bg-muted text-muted-foreground"
      >
        <FishIcon className="size-4" />
      </span>
      <p className="min-w-0 flex-1 pt-0.5 font-hand text-sm leading-snug font-bold text-foreground wrap-break-word [overflow-wrap:anywhere]">
        {copy.settings.memory.pausedNote}
      </p>
    </div>
  )
}

export type MemoryNoteCardProps = {
  item: MemoryItem
  kindLabel: string
  tapeSide?: 'left' | 'right'
  editing: boolean
  editText: string
  editError: string | null
  fresh?: boolean
  onEditTextChange: (value: string) => void
  onStartEdit: () => void
  onCancelEdit: () => void
  onSaveEdit: () => void
  onTogglePin: () => void
  onDelete: () => void
}

/** One sticky note on the board: meta tags, text, 44 px pin/edit/delete. */
export function MemoryNoteCard({
  item,
  kindLabel,
  tapeSide = 'left',
  editing,
  editText,
  editError,
  fresh = false,
  onEditTextChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onTogglePin,
  onDelete,
}: MemoryNoteCardProps) {
  const editId = useId()
  const manager = copy.settings.memory.manager
  const labelText = stripEmDashes(item.text)
  const label = labelText.length > 48 ? `${labelText.slice(0, 48)}…` : labelText

  return (
    <Item
      data-slot="memory-row"
      data-memory-id={item.id}
      data-kind={item.kind}
      data-pinned={item.pinned ? 'true' : undefined}
      data-fresh={fresh ? 'true' : undefined}
      variant="outline"
      className="relative min-w-0 flex-col items-stretch gap-2 rounded-[6px] border-2 border-foreground/80 bg-sticky p-3 text-foreground shadow-ink"
    >
      <span
        aria-hidden="true"
        data-slot="memory-row-tape"
        className={cn(
          'pointer-events-none absolute -top-2 h-3.5 w-10 max-w-[45%] rounded-[2px] border border-foreground/25 bg-hl-3/80',
          tapeSide === 'right' ? 'right-4 rotate-2' : 'left-4 -rotate-2',
        )}
      />
      {editing ? (
        <ItemContent className="min-w-0">
          <Field data-invalid={editError ? true : undefined} className="min-w-0 gap-1.5">
            <FieldLabel htmlFor={editId} className="sr-only">
              {manager.editLabel}
            </FieldLabel>
            <Input
              id={editId}
              value={editText}
              maxLength={LIMITS.memory.text}
              autoFocus
              aria-invalid={editError ? true : undefined}
              className="h-11 min-w-0 bg-paper text-base md:text-base"
              onChange={(event) => onEditTextChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  onSaveEdit()
                }
                if (event.key === 'Escape') {
                  event.preventDefault()
                  onCancelEdit()
                }
              }}
            />
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <span className="shrink-0 font-mono text-xs text-muted-foreground">
                {editText.length} / {LIMITS.memory.text}
              </span>
              {editError ? (
                <FieldError className="rounded-md border border-destructive/40 bg-paper px-2 py-1">
                  {editError}
                </FieldError>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                className="min-h-11"
                onClick={onSaveEdit}
                aria-label={manager.saveAria}
              >
                {manager.save}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="min-h-11 text-foreground hover:bg-foreground/10"
                onClick={onCancelEdit}
                aria-label={manager.cancelAria}
              >
                {manager.cancel}
              </Button>
            </div>
          </Field>
        </ItemContent>
      ) : (
        <>
          <ItemContent className="min-w-0 gap-1.5">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <Badge
                variant="outline"
                className="shrink-0 border-foreground/40 bg-paper text-foreground"
              >
                {kindLabel}
              </Badge>
              {item.pinned ? (
                <Badge variant="hand" className="shrink-0 gap-1">
                  <PinIcon aria-hidden="true" />
                  {manager.pinnedBadge}
                </Badge>
              ) : null}
              <span className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
                {manager.sourceLabel[item.source]}
              </span>
            </div>
            <p className="min-w-0 text-sm leading-relaxed wrap-break-word text-foreground [overflow-wrap:anywhere]">
              {labelText}
            </p>
          </ItemContent>
          <ItemActions className="mt-auto w-full flex-wrap justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              data-slot="memory-pin-button"
              className={cn(
                'size-11 shrink-0',
                item.pinned
                  ? 'bg-hl-1 text-hl-ink hover:bg-hl-1/80 hover:text-hl-ink'
                  : 'text-foreground/80 hover:bg-foreground/10 hover:text-foreground',
              )}
              aria-pressed={item.pinned}
              aria-label={(item.pinned ? manager.unpinAria : manager.pinAria).replace(
                '{text}',
                label,
              )}
              onClick={onTogglePin}
            >
              <PinIcon aria-hidden="true" className={item.pinned ? 'fill-current' : undefined} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              data-slot="memory-edit-button"
              className="size-11 shrink-0 text-foreground/80 hover:bg-foreground/10 hover:text-foreground"
              aria-label={manager.editAria.replace('{text}', label)}
              onClick={onStartEdit}
            >
              <PencilIcon aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              data-slot="memory-delete-button"
              className="size-11 shrink-0 text-foreground/80 hover:bg-paper hover:text-destructive dark:hover:bg-paper dark:hover:text-destructive"
              aria-label={manager.deleteAria.replace('{text}', label)}
              onClick={onDelete}
            >
              <Trash2Icon aria-hidden="true" />
            </Button>
          </ItemActions>
        </>
      )}
    </Item>
  )
}

export type MemoryAddNoteFormProps = {
  text: string
  kind: MemoryKind
  error: string | null
  autoFocus?: boolean
  onTextChange: (value: string) => void
  onKindChange: (value: MemoryKind) => void
  onSubmit: () => void
  onCancel: () => void
  className?: string
}

/** Dashed paper "Naya note" form with the existing validation, cap and counter. */
export function MemoryAddNoteForm({
  text,
  kind,
  error,
  autoFocus = true,
  onTextChange,
  onKindChange,
  onSubmit,
  onCancel,
  className,
}: MemoryAddNoteFormProps) {
  const textId = useId()
  const manager = copy.settings.memory.manager
  const kindOptions = MEMORY_KIND_ORDER.map((value) => ({
    value,
    label: manager.kindLabels[value],
  }))
  const invalidText = Boolean(error && !text.trim())

  return (
    <div
      data-slot="memory-add-note"
      className={cn(
        'relative min-w-0 rounded-[6px] border-2 border-dashed border-foreground/60 bg-paper p-3 text-foreground shadow-ink',
        className,
      )}
    >
      <span
        aria-hidden="true"
        data-slot="memory-add-note-tape"
        className="pointer-events-none absolute -top-2 left-5 h-3.5 w-10 -rotate-2 rounded-[2px] border border-foreground/25 bg-hl-2/80"
      />
      <div className="mb-2 flex min-w-0 items-center gap-2">
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-md border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink"
        >
          <PlusIcon className="size-4" />
        </span>
        <p className="min-w-0 font-hand text-base leading-snug font-bold text-foreground wrap-break-word">
          {manager.addPaperTitle}
        </p>
      </div>
      <FieldGroup className="gap-3">
        <Field data-invalid={invalidText ? true : undefined}>
          <FieldLabel htmlFor={textId}>{manager.addTextLabel}</FieldLabel>
          <Input
            id={textId}
            value={text}
            maxLength={LIMITS.memory.text}
            placeholder={manager.addTextPlaceholder}
            autoFocus={autoFocus}
            aria-invalid={invalidText ? true : undefined}
            className="h-11 min-w-0 bg-paper text-base md:text-base"
            onChange={(event) => onTextChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                onSubmit()
              }
            }}
          />
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <FieldDescription className="min-w-0">{manager.addDescription}</FieldDescription>
            <span className="shrink-0 font-mono text-xs text-muted-foreground">
              {text.length} / {LIMITS.memory.text}
            </span>
          </div>
        </Field>
        <Field>
          <FieldLabel>{manager.addKindLabel}</FieldLabel>
          <ChoiceGroup
            value={kind}
            onChange={onKindChange}
            options={kindOptions}
            ariaLabel={manager.addKindAria}
          />
        </Field>
        {error ? <FieldError>{error}</FieldError> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="button" className="min-h-11" onClick={onSubmit}>
            {manager.addSubmit}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 text-foreground hover:bg-foreground/10"
            onClick={onCancel}
          >
            {manager.addCancel}
          </Button>
        </div>
      </FieldGroup>
    </div>
  )
}

export type MemoryBoardProps = {
  memories: readonly MemoryItem[]
  onAdd: (input: { text: string; kind: MemoryKind }) => Promise<MemoryItem | null>
  onUpdateText: (id: string, text: string) => Promise<MemoryItem | null>
  onTogglePin: (item: MemoryItem) => Promise<MemoryItem | null>
  onDelete: (item: MemoryItem) => Promise<boolean>
  onWipe: () => Promise<number | null>
  className?: string
}

/**
 * Paper board with kind-grouped sticky notes. Handles the UI state (add form,
 * inline edit, focus return) and calls the persistence callbacks; `null` /
 * `false` results mean failure and keep the form open.
 */
export function MemoryBoard({
  memories,
  onAdd,
  onUpdateText,
  onTogglePin,
  onDelete,
  onWipe,
  className,
}: MemoryBoardProps) {
  const manager = copy.settings.memory.manager
  const { reduced } = useMotionPrefs()
  const boardRef = useRef<HTMLDivElement>(null)
  const addTriggerRef = useRef<HTMLButtonElement>(null)

  const [adding, setAdding] = useState(false)
  const [newText, setNewText] = useState('')
  const [newKind, setNewKind] = useState<MemoryKind>('fact')
  const [addError, setAddError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const [editError, setEditError] = useState<string | null>(null)
  const [savedFreshId, setSavedFreshId] = useState<string | null>(null)
  const [pendingAddIds, setPendingAddIds] = useState<Set<string> | null>(null)
  const [wipeOpen, setWipeOpen] = useState(false)

  const restoreAddFocusRef = useRef(false)
  const editFocusIdRef = useRef<string | null>(null)
  const deleteFocusRef = useRef<{ deletedId: string; nextId: string | null } | null>(null)
  const wipeFocusRef = useRef(false)

  const count = memories.length
  const max = LIMITS.memory.maxItems
  const maxed = count >= max
  const visibleEditingId =
    editingId && memories.some((item) => item.id === editingId) ? editingId : null

  // A note saved from the add form gets the light pin/slap; historical notes
  // mount static. The id snapshot also covers a live update that lands before
  // `onAdd` resolves with the new id.
  const pendingFreshId =
    pendingAddIds && !savedFreshId
      ? (memories.find((item) => !pendingAddIds.has(item.id))?.id ?? null)
      : null
  const freshNoteId = savedFreshId ?? pendingFreshId

  const grouped = MEMORY_KIND_ORDER.map((kind) => ({
    kind,
    items: memories.filter((item) => item.kind === kind),
  })).filter((group) => group.items.length > 0)

  // Return focus to the "Naya add kar" trigger after the add form closes.
  useEffect(() => {
    if (adding || !restoreAddFocusRef.current) return
    restoreAddFocusRef.current = false
    const trigger = addTriggerRef.current
    if (trigger && !trigger.disabled) trigger.focus()
    else boardRef.current?.focus()
  }, [adding])

  // Return focus to a note's edit button after inline edit closes.
  useEffect(() => {
    if (editingId !== null) return
    const id = editFocusIdRef.current
    if (!id) return
    editFocusIdRef.current = null
    const button = boardRef.current?.querySelector<HTMLButtonElement>(
      `[data-memory-id="${CSS.escape(id)}"] [data-slot="memory-edit-button"]`,
    )
    button?.focus()
  }, [editingId])

  // After a delete, move focus to the next note (or the add trigger / board).
  useEffect(() => {
    const pending = deleteFocusRef.current
    if (!pending) return
    if (memories.some((item) => item.id === pending.deletedId)) return
    deleteFocusRef.current = null
    if (pending.nextId) {
      const nextButton = boardRef.current?.querySelector<HTMLButtonElement>(
        `[data-memory-id="${CSS.escape(pending.nextId)}"] [data-slot="memory-pin-button"]`,
      )
      if (nextButton) {
        nextButton.focus()
        return
      }
    }
    const trigger = addTriggerRef.current
    if (trigger && !trigger.disabled) trigger.focus()
    else boardRef.current?.focus()
  }, [memories])

  // After wiping every note, put focus on the empty desk note's add trigger.
  useEffect(() => {
    if (!wipeFocusRef.current || memories.length > 0) return
    wipeFocusRef.current = false
    const trigger = addTriggerRef.current
    if (trigger && !trigger.disabled) trigger.focus()
    else boardRef.current?.focus()
  }, [memories, wipeOpen])

  const startAdding = () => {
    setAdding(true)
    setAddError(null)
  }

  const resetAddForm = (restoreFocus: boolean) => {
    if (restoreFocus) restoreAddFocusRef.current = true
    setAdding(false)
    setNewText('')
    setNewKind('fact')
    setAddError(null)
  }

  const handleAdd = () => {
    const text = newText.replace(/\s+/g, ' ').trim().slice(0, LIMITS.memory.text)
    if (!text) {
      setAddError(manager.addEmpty)
      return
    }
    if (count >= max) {
      setAddError(manager.addFull)
      return
    }
    if (memories.some((item) => item.text.trim().toLowerCase() === text.toLowerCase())) {
      setAddError(manager.addDuplicate)
      return
    }
    setPendingAddIds(new Set(memories.map((item) => item.id)))
    void (async () => {
      try {
        const saved = await onAdd({ text, kind: newKind })
        setPendingAddIds(null)
        if (!saved) {
          setAddError(manager.addFailed)
          return
        }
        setSavedFreshId(saved.id)
        resetAddForm(true)
      } catch {
        setPendingAddIds(null)
        setAddError(manager.addFailed)
      }
    })()
  }

  const startEdit = (item: MemoryItem) => {
    setEditingId(item.id)
    setEditText(item.text)
    setEditError(null)
  }

  const cancelEdit = (restoreFocus: boolean) => {
    if (restoreFocus && editingId) editFocusIdRef.current = editingId
    setEditingId(null)
    setEditText('')
    setEditError(null)
  }

  const saveEdit = (item: MemoryItem) => {
    const text = editText.replace(/\s+/g, ' ').trim().slice(0, LIMITS.memory.text)
    if (!text) {
      setEditError(manager.editEmpty)
      return
    }
    void (async () => {
      try {
        const next = await onUpdateText(item.id, text)
        if (!next) return
        editFocusIdRef.current = item.id
        setEditingId(null)
        setEditText('')
        setEditError(null)
      } catch {
        // The owner toasts repo failures; keep the editor open to retry.
      }
    })()
  }

  const handleTogglePin = (item: MemoryItem) => {
    void (async () => {
      try {
        await onTogglePin(item)
      } catch {
        // The owner toasts repo failures; the note state stays unchanged.
      }
    })()
  }

  const handleDelete = (item: MemoryItem) => {
    const index = memories.findIndex((entry) => entry.id === item.id)
    const next = memories[index + 1] ?? memories[index - 1]
    deleteFocusRef.current = { deletedId: item.id, nextId: next?.id ?? null }
    void (async () => {
      try {
        const ok = await onDelete(item)
        if (!ok) {
          deleteFocusRef.current = null
          return
        }
        if (visibleEditingId === item.id) cancelEdit(false)
      } catch {
        deleteFocusRef.current = null
      }
    })()
  }

  const handleWipe = async () => {
    try {
      const deleted = await onWipe()
      if (deleted === null) return
      wipeFocusRef.current = true
      setWipeOpen(false)
      cancelEdit(false)
      setSavedFreshId(null)
      setPendingAddIds(null)
    } catch {
      // The owner toasts repo failures; keep the confirm open to retry.
    }
  }

  return (
    <div
      ref={boardRef}
      role="group"
      aria-label={manager.boardAria}
      tabIndex={-1}
      data-slot="memory-manager"
      className={cn('@container min-w-0 outline-none', className)}
    >
      <div
        data-slot="memory-board"
        className="flex min-w-0 flex-col gap-3 rounded-2xl border-2 border-foreground/80 bg-paper p-3 shadow-ink sm:p-4"
      >
        {count > 0 ? (
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <p
              className="min-w-0 font-mono text-xs text-muted-foreground"
              aria-label={manager.countAria
                .replace('{count}', String(count))
                .replace('{max}', String(max))}
            >
              {manager.countLabel.replace('{count}', String(count)).replace('{max}', String(max))}
            </p>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Button
                ref={addTriggerRef}
                type="button"
                variant="tab"
                data-slot="memory-add-button"
                className="min-h-11"
                disabled={maxed || adding}
                onClick={startAdding}
              >
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                {manager.addButton}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 text-destructive hover:bg-destructive/10"
                onClick={() => setWipeOpen(true)}
              >
                <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                {manager.wipeButton}
              </Button>
            </div>
          </div>
        ) : null}

        {maxed && !adding ? (
          <p className="min-w-0 rounded-md border-2 border-warning/60 bg-warning/10 px-3 py-2 font-hand text-sm font-bold text-foreground wrap-break-word">
            {manager.addFull}
          </p>
        ) : null}

        {adding ? (
          <MemoryAddNoteForm
            text={newText}
            kind={newKind}
            error={addError}
            autoFocus
            onTextChange={(value) => {
              setNewText(value)
              setAddError(null)
            }}
            onKindChange={(value) => {
              setNewKind(value)
              setAddError(null)
            }}
            onSubmit={handleAdd}
            onCancel={() => resetAddForm(true)}
          />
        ) : null}

        {count === 0 ? (
          !adding ? (
            <div
              data-slot="memory-empty-note"
              className="relative mx-auto w-full max-w-md min-w-0"
            >
              <span
                aria-hidden="true"
                data-slot="memory-empty-note-tape"
                className="pointer-events-none absolute -top-2 left-6 h-3.5 w-10 -rotate-2 rounded-[2px] border border-foreground/25 bg-hl-3/80"
              />
              <EmptyState
                mood="thinking"
                title={manager.emptyTitle}
                description={
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="min-w-0 wrap-break-word">{manager.emptyDescription}</span>
                    <span className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
                      {manager.emptyHint}
                    </span>
                  </span>
                }
                actions={
                  <Button
                    ref={addTriggerRef}
                    type="button"
                    variant="tab"
                    data-slot="memory-add-button"
                    className="min-h-11"
                    onClick={startAdding}
                  >
                    <PlusIcon data-icon="inline-start" aria-hidden="true" />
                    {manager.addButton}
                  </Button>
                }
                className="rounded-[6px] border-2 border-solid border-foreground/80 bg-sticky px-4 py-6 shadow-ink"
              />
            </div>
          ) : null
        ) : (
          <LayoutGroup>
            <div className="flex min-w-0 flex-col gap-5">
              {grouped.map((group) => (
                <section
                  key={group.kind}
                  data-slot="memory-group"
                  data-kind={group.kind}
                  aria-label={manager.groupAria.replace(
                    '{kind}',
                    manager.kindLabels[group.kind],
                  )}
                  className="flex min-w-0 flex-col gap-2"
                >
                  <h3 className="flex min-w-0 items-center gap-2 font-hand text-sm font-bold text-muted-foreground">
                    <span
                      aria-hidden="true"
                      className="inline-block h-2 w-5 shrink-0 -rotate-1 rounded-[1px] bg-hl-1"
                    />
                    <span className="min-w-0 wrap-break-word">
                      {manager.kindLabels[group.kind]}
                    </span>
                    <Badge variant="secondary" className="shrink-0">
                      {group.items.length}
                    </Badge>
                  </h3>
                  <ul className="grid min-w-0 grid-cols-1 gap-3 @md:grid-cols-2">
                    <AnimatePresence initial={false}>
                      {group.items.map((item, index) => (
                        <motion.li
                          key={item.id}
                          layout={!reduced}
                          variants={
                            reduced
                              ? fadeVariants
                              : item.id === freshNoteId
                                ? freshVariants
                                : presets.listItem
                          }
                          initial="hidden"
                          animate="visible"
                          exit="exit"
                          data-slot="memory-note-item"
                          className="min-w-0"
                        >
                          <MemoryNoteCard
                            item={item}
                            kindLabel={manager.kindLabels[item.kind]}
                            tapeSide={index % 2 === 0 ? 'left' : 'right'}
                            editing={visibleEditingId === item.id}
                            editText={editText}
                            editError={visibleEditingId === item.id ? editError : null}
                            fresh={item.id === freshNoteId}
                            onEditTextChange={(value) => {
                              setEditText(value)
                              setEditError(null)
                            }}
                            onStartEdit={() => startEdit(item)}
                            onCancelEdit={() => cancelEdit(true)}
                            onSaveEdit={() => saveEdit(item)}
                            onTogglePin={() => handleTogglePin(item)}
                            onDelete={() => handleDelete(item)}
                          />
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>
                </section>
              ))}
            </div>
          </LayoutGroup>
        )}
      </div>

      <ConfirmDialog
        open={wipeOpen}
        onOpenChange={setWipeOpen}
        title={manager.wipeTitle}
        description={manager.wipeDescription.replace('{count}', String(count))}
        confirmLabel={manager.wipeConfirm}
        cancelLabel={manager.wipeCancel}
        onConfirm={handleWipe}
      />
    </div>
  )
}
