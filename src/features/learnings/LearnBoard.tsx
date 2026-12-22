// src/features/learnings/LearnBoard.tsx, presentational sticky-note board for
// Settings › Self-learning (docs/design-system.md §7): scope filter, scoped
// groups, inline edit, pin, delete, manual global note and wipe confirm.
// Persistence, toasts and saved ticks live in LearnManager.tsx.
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import type { Variants } from 'motion/react'
import {
  CheckIcon,
  FolderIcon,
  Globe2Icon,
  MessageSquareIcon,
  PencilIcon,
  PinIcon,
  PlusIcon,
  SparklesIcon,
  Trash2Icon,
} from 'lucide-react'
import { cn } from 'cn'
import { LIMITS } from '@shared/limits'
import { stripEmDashes } from '@shared/text'
import type { LearnNote, LearnScope, MemoryKind } from '@shared/types'
import { EmptyState } from '@/components/layout/EmptyState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Item, ItemActions, ItemContent } from '@/components/ui/item'
import { copy } from '@/copy'
import { ConfirmDialog } from '@/features/settings/ConfirmDialog'
import { ChoiceGroup } from '@/features/settings/ChoiceGroup'
import { duration, ease, presets, spring, useMotionPrefs } from '@/lib/motion'
import { MEMORY_KIND_ORDER } from '@/features/memory/kinds'

export type LearnBoardProps = {
  notes: readonly LearnNote[]
  folderNames: Record<string, string>
  threadTitles: Record<string, string>
  onAdd: (input: { text: string; kind: MemoryKind }) => Promise<LearnNote | null>
  onUpdateText: (id: string, text: string) => Promise<LearnNote | null>
  onTogglePin: (note: LearnNote) => Promise<LearnNote | null>
  onDelete: (note: LearnNote) => Promise<boolean>
  onWipe: () => Promise<number | null>
  className?: string
}

const SCOPE_ORDER: readonly LearnScope[] = ['global', 'folder', 'thread']
const FILTERS = ['all', 'global', 'folder', 'thread'] as const
type LearnFilter = (typeof FILTERS)[number]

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

function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, LIMITS.learn.text)
}

function scopeLabel(
  note: LearnNote,
  folderNames: Record<string, string>,
  threadTitles: Record<string, string>,
): string {
  const manager = copy.settings.learnings.manager
  if (note.scope === 'global') return manager.scopeGlobal
  if (note.scope === 'folder') {
    const name = note.scopeId ? folderNames[note.scopeId] : ''
    return name
      ? manager.scopeFolder.replace('{folder}', name)
      : manager.scopeFolderMissing
  }
  const title = note.scopeId ? threadTitles[note.scopeId] : ''
  return title ? manager.scopeThread.replace('{title}', title) : manager.scopeThreadMissing
}

function ScopeIcon({ scope }: { scope: LearnScope }) {
  if (scope === 'global') return <Globe2Icon aria-hidden="true" className="size-3.5 shrink-0" />
  if (scope === 'folder') return <FolderIcon aria-hidden="true" className="size-3.5 shrink-0" />
  return <MessageSquareIcon aria-hidden="true" className="size-3.5 shrink-0" />
}

export type LearnPausedNoteProps = {
  className?: string
}

/** Calm paper slip shown under the switch when self-learning is paused. */
export function LearnPausedNote({ className }: LearnPausedNoteProps) {
  return (
    <div
      data-slot="learn-paused-note"
      className={cn(
        'relative flex min-w-0 items-start gap-2.5 rounded-[6px] border-2 border-foreground/60 bg-paper px-3 py-2.5 text-foreground shadow-ink',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-md border border-foreground/40 bg-muted text-muted-foreground"
      >
        <SparklesIcon className="size-4" />
      </span>
      <p className="min-w-0 flex-1 pt-0.5 font-hand text-sm leading-snug font-bold text-foreground wrap-break-word [overflow-wrap:anywhere]">
        {copy.settings.learnings.pausedNote}
      </p>
    </div>
  )
}

type LearnNoteCardProps = {
  note: LearnNote
  scopeText: string
  tapeSide: 'left' | 'right'
  editing: boolean
  editText: string
  editError: string | null
  fresh: boolean
  onEditTextChange: (value: string) => void
  onStartEdit: () => void
  onCancelEdit: () => void
  onSaveEdit: () => void
  onTogglePin: () => void
  onDelete: () => void
}

function LearnNoteCard({
  note,
  scopeText,
  tapeSide,
  editing,
  editText,
  editError,
  fresh,
  onEditTextChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onTogglePin,
  onDelete,
}: LearnNoteCardProps) {
  const editId = useId()
  const manager = copy.settings.learnings.manager
  const text = stripEmDashes(note.text)
  const label = text.length > 48 ? `${text.slice(0, 48)}…` : text

  return (
    <Item
      data-slot="learn-row"
      data-learn-id={note.id}
      data-scope={note.scope}
      data-kind={note.kind}
      data-pinned={note.pinned ? 'true' : undefined}
      data-fresh={fresh ? 'true' : undefined}
      variant="outline"
      className="relative min-w-0 flex-col items-stretch gap-2 rounded-[6px] border-2 border-foreground/80 bg-sticky p-3 text-foreground shadow-ink"
    >
      <span
        aria-hidden="true"
        data-slot="learn-row-tape"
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
              maxLength={LIMITS.learn.text}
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
                {editText.length} / {LIMITS.learn.text}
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
              {note.pinned ? (
                <Badge variant="hand" className="shrink-0 gap-1">
                  <PinIcon aria-hidden="true" />
                  {manager.pinnedBadge}
                </Badge>
              ) : null}
              <Badge variant="secondary" className="min-w-0 max-w-full shrink gap-1 whitespace-normal">
                <ScopeIcon scope={note.scope} />
                <span className="min-w-0 wrap-break-word">{scopeText}</span>
              </Badge>
              <span className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
                {manager.sourceLabel[note.source]} · {manager.kindLabels[note.kind]}
              </span>
            </div>
            <p className="min-w-0 text-sm leading-relaxed text-foreground wrap-break-word [overflow-wrap:anywhere]">
              {text}
            </p>
          </ItemContent>
          <ItemActions className="mt-auto w-full flex-wrap justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              data-slot="learn-pin-button"
              className={cn(
                'size-11 shrink-0',
                note.pinned
                  ? 'bg-hl-1 text-hl-ink hover:bg-hl-1/80 hover:text-hl-ink'
                  : 'text-foreground/80 hover:bg-foreground/10 hover:text-foreground',
              )}
              aria-pressed={note.pinned}
              aria-label={(note.pinned ? manager.unpinAria : manager.pinAria).replace('{text}', label)}
              onClick={onTogglePin}
            >
              <PinIcon aria-hidden="true" className={note.pinned ? 'fill-current' : undefined} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              data-slot="learn-edit-button"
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
              data-slot="learn-delete-button"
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

type LearnAddNoteFormProps = {
  text: string
  kind: MemoryKind
  error: string | null
  onTextChange: (value: string) => void
  onKindChange: (value: MemoryKind) => void
  onSubmit: () => void
  onCancel: () => void
}

function LearnAddNoteForm({
  text,
  kind,
  error,
  onTextChange,
  onKindChange,
  onSubmit,
  onCancel,
}: LearnAddNoteFormProps) {
  const textId = useId()
  const manager = copy.settings.learnings.manager
  const kindOptions = MEMORY_KIND_ORDER.map((value) => ({
    value,
    label: manager.kindLabels[value],
  }))
  const invalidText = Boolean(error && !text.trim())

  return (
    <div
      data-slot="learn-add-note"
      className="relative min-w-0 rounded-[6px] border-2 border-dashed border-foreground/60 bg-paper p-3 text-foreground shadow-ink"
    >
      <span
        aria-hidden="true"
        data-slot="learn-add-note-tape"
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
            maxLength={LIMITS.learn.text}
            placeholder={manager.addTextPlaceholder}
            autoFocus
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
              {text.length} / {LIMITS.learn.text}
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

/**
 * Paper board for scoped self-learning notes. Local state handles filters,
 * the add form, inline edit, focus returns and the wipe confirm; persistence
 * callbacks live in LearnManager.
 */
export function LearnBoard({
  notes,
  folderNames,
  threadTitles,
  onAdd,
  onUpdateText,
  onTogglePin,
  onDelete,
  onWipe,
  className,
}: LearnBoardProps) {
  const manager = copy.settings.learnings.manager
  const { reduced } = useMotionPrefs()
  const boardRef = useRef<HTMLDivElement>(null)
  const addTriggerRef = useRef<HTMLButtonElement>(null)

  const [filter, setFilter] = useState<LearnFilter>('all')
  const [adding, setAdding] = useState(false)
  const [newText, setNewText] = useState('')
  const [newKind, setNewKind] = useState<MemoryKind>('preference')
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

  const count = notes.length
  const max = LIMITS.learn.maxItems
  const maxed = count >= max
  const visibleEditingId =
    editingId && notes.some((note) => note.id === editingId) ? editingId : null

  const visibleNotes = useMemo(
    () => notes.filter((note) => filter === 'all' || note.scope === filter),
    [notes, filter],
  )

  const grouped = useMemo(
    () =>
      SCOPE_ORDER.map((scope) => ({
        scope,
        items: visibleNotes.filter((note) => note.scope === scope),
      })).filter((group) => group.items.length > 0),
    [visibleNotes],
  )

  const pendingFreshId =
    pendingAddIds && !savedFreshId
      ? (notes.find((note) => !pendingAddIds.has(note.id))?.id ?? null)
      : null
  const freshNoteId = savedFreshId ?? pendingFreshId

  useEffect(() => {
    if (adding || !restoreAddFocusRef.current) return
    restoreAddFocusRef.current = false
    const trigger = addTriggerRef.current
    if (trigger && !trigger.disabled) trigger.focus()
    else boardRef.current?.focus()
  }, [adding])

  useEffect(() => {
    if (editingId !== null) return
    const id = editFocusIdRef.current
    if (!id) return
    editFocusIdRef.current = null
    const button = boardRef.current?.querySelector<HTMLButtonElement>(
      `[data-learn-id="${CSS.escape(id)}"] [data-slot="learn-edit-button"]`,
    )
    button?.focus()
  }, [editingId])

  useEffect(() => {
    const pending = deleteFocusRef.current
    if (!pending) return
    if (notes.some((note) => note.id === pending.deletedId)) return
    deleteFocusRef.current = null
    if (pending.nextId) {
      const nextButton = boardRef.current?.querySelector<HTMLButtonElement>(
        `[data-learn-id="${CSS.escape(pending.nextId)}"] [data-slot="learn-pin-button"]`,
      )
      if (nextButton) {
        nextButton.focus()
        return
      }
    }
    const trigger = addTriggerRef.current
    if (trigger && !trigger.disabled) trigger.focus()
    else boardRef.current?.focus()
  }, [notes])

  useEffect(() => {
    if (!wipeFocusRef.current || notes.length > 0) return
    wipeFocusRef.current = false
    const trigger = addTriggerRef.current
    if (trigger && !trigger.disabled) trigger.focus()
    else boardRef.current?.focus()
  }, [notes, wipeOpen])

  const resetAddForm = (restoreFocus: boolean) => {
    if (restoreFocus) restoreAddFocusRef.current = true
    setAdding(false)
    setNewText('')
    setNewKind('preference')
    setAddError(null)
  }

  const handleAdd = () => {
    const text = normalizeText(newText)
    if (!text) {
      setAddError(manager.addEmpty)
      return
    }
    if (count >= max) {
      setAddError(manager.addFull)
      return
    }
    if (
      notes.some(
        (note) =>
          note.scope === 'global' && note.text.trim().toLowerCase() === text.toLowerCase(),
      )
    ) {
      setAddError(manager.addDuplicate)
      return
    }
    setPendingAddIds(new Set(notes.map((note) => note.id)))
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

  const startEdit = (note: LearnNote) => {
    setEditingId(note.id)
    setEditText(note.text)
    setEditError(null)
  }

  const cancelEdit = (restoreFocus: boolean) => {
    if (restoreFocus && editingId) editFocusIdRef.current = editingId
    setEditingId(null)
    setEditText('')
    setEditError(null)
  }

  const saveEdit = (note: LearnNote) => {
    const text = normalizeText(editText)
    if (!text) {
      setEditError(manager.editEmpty)
      return
    }
    void (async () => {
      try {
        const next = await onUpdateText(note.id, text)
        if (!next) {
          setEditError(manager.updateFailed)
          return
        }
        editFocusIdRef.current = note.id
        setEditingId(null)
        setEditText('')
        setEditError(null)
      } catch {
        setEditError(manager.updateFailed)
      }
    })()
  }

  const handleDelete = (note: LearnNote) => {
    const visible = visibleNotes
    const index = visible.findIndex((entry) => entry.id === note.id)
    const next = visible[index + 1] ?? visible[index - 1]
    deleteFocusRef.current = { deletedId: note.id, nextId: next?.id ?? null }
    void (async () => {
      try {
        const ok = await onDelete(note)
        if (!ok) {
          deleteFocusRef.current = null
          return
        }
        if (visibleEditingId === note.id) cancelEdit(false)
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
      setFilter('all')
    } catch {
      // The owner toasts repo failures; keep the confirm open to retry.
    }
  }

  const filterLabel = manager.filters[filter]

  return (
    <div
      ref={boardRef}
      role="group"
      aria-label={manager.boardAria}
      tabIndex={-1}
      data-slot="learn-manager"
      className={cn('@container min-w-0 outline-none', className)}
    >
      <div
        data-slot="learn-board"
        className="flex min-w-0 flex-col gap-3 rounded-2xl border-2 border-foreground/80 bg-paper p-3 shadow-ink sm:p-4"
      >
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
              data-slot="learn-add-button"
              className="min-h-11"
              disabled={maxed || adding}
              onClick={() => {
                setAdding(true)
                setAddError(null)
              }}
            >
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              {manager.addButton}
            </Button>
            {count > 0 ? (
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 text-destructive hover:bg-destructive/10"
                onClick={() => setWipeOpen(true)}
              >
                <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                {manager.wipeButton}
              </Button>
            ) : null}
          </div>
        </div>

        <div
          role="group"
          aria-label={manager.filterAria}
          className="flex min-w-0 flex-wrap items-center gap-1.5"
        >
          {FILTERS.map((value) => {
            const active = filter === value
            const label = manager.filters[value]
            return (
              <Button
                key={value}
                type="button"
                variant="outline"
                size="sm"
                aria-pressed={active}
                data-slot="learn-filter"
                data-filter={value}
                className={cn(
                  'min-h-11 shrink-0 px-3 font-hand text-sm font-bold',
                  active &&
                    'border-foreground/70 bg-hl-1 text-hl-ink hover:bg-hl-1/80 hover:text-hl-ink',
                )}
                onClick={() => setFilter(value)}
              >
                {active ? <CheckIcon aria-hidden="true" className="size-3.5" /> : null}
                {label}
              </Button>
            )
          })}
        </div>

        {maxed && !adding ? (
          <p className="min-w-0 rounded-md border-2 border-warning/60 bg-warning/10 px-3 py-2 font-hand text-sm font-bold text-foreground wrap-break-word">
            {manager.addFull}
          </p>
        ) : null}

        {adding ? (
          <LearnAddNoteForm
            text={newText}
            kind={newKind}
            error={addError}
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
            <div data-slot="learn-empty-note" className="relative mx-auto w-full max-w-md min-w-0">
              <span
                aria-hidden="true"
                data-slot="learn-empty-note-tape"
                className="pointer-events-none absolute -top-2 left-6 h-3.5 w-10 -rotate-2 rounded-[2px] border border-foreground/25 bg-hl-3/80"
              />
              <EmptyState
                mood="curious"
                title={manager.emptyTitle}
                description={manager.emptyDescription}
                actions={
                  <Button
                    type="button"
                    variant="tab"
                    className="min-h-11"
                    onClick={() => {
                      setAdding(true)
                      setAddError(null)
                    }}
                  >
                    <PlusIcon data-icon="inline-start" aria-hidden="true" />
                    {manager.addButton}
                  </Button>
                }
                className="rounded-[6px] border-2 border-solid border-foreground/80 bg-sticky px-4 py-6 shadow-ink"
              />
            </div>
          ) : null
        ) : visibleNotes.length === 0 ? (
          <p
            data-slot="learn-filter-empty"
            className="min-w-0 rounded-[6px] border-2 border-dashed border-foreground/40 bg-sticky/60 px-3 py-4 text-center font-hand text-sm font-bold text-muted-foreground wrap-break-word"
          >
            {filterLabel}: {manager.filterEmpty}
          </p>
        ) : (
          <LayoutGroup>
            <div className="flex min-w-0 flex-col gap-5">
              {grouped.map((group) => (
                <section
                  key={group.scope}
                  data-slot="learn-group"
                  data-scope={group.scope}
                  aria-label={manager.groupAria.replace('{label}', manager.groupLabels[group.scope])}
                  className="flex min-w-0 flex-col gap-2"
                >
                  <h3 className="flex min-w-0 items-center gap-2 font-hand text-sm font-bold text-muted-foreground">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'inline-block h-2 w-5 shrink-0 -rotate-1 rounded-[1px]',
                        group.scope === 'global'
                          ? 'bg-hl-1'
                          : group.scope === 'folder'
                            ? 'bg-hl-3'
                            : 'bg-hl-2',
                      )}
                    />
                    <span className="min-w-0 wrap-break-word">
                      {manager.groupLabels[group.scope]}
                    </span>
                    <Badge variant="secondary" className="shrink-0">
                      {group.items.length}
                    </Badge>
                  </h3>
                  <ul className="grid min-w-0 grid-cols-1 gap-3 @md:grid-cols-2">
                    <AnimatePresence initial={false}>
                      {group.items.map((note, index) => (
                        <motion.li
                          key={note.id}
                          layout={!reduced}
                          variants={
                            reduced
                              ? fadeVariants
                              : note.id === freshNoteId
                                ? freshVariants
                                : presets.listItem
                          }
                          initial="hidden"
                          animate="visible"
                          exit="exit"
                          data-slot="learn-note-item"
                          className="min-w-0"
                        >
                          <LearnNoteCard
                            note={note}
                            scopeText={scopeLabel(note, folderNames, threadTitles)}
                            tapeSide={index % 2 === 0 ? 'left' : 'right'}
                            editing={visibleEditingId === note.id}
                            editText={editText}
                            editError={visibleEditingId === note.id ? editError : null}
                            fresh={note.id === freshNoteId}
                            onEditTextChange={(value) => {
                              setEditText(value)
                              setEditError(null)
                            }}
                            onStartEdit={() => startEdit(note)}
                            onCancelEdit={() => cancelEdit(true)}
                            onSaveEdit={() => saveEdit(note)}
                            onTogglePin={() => {
                              void onTogglePin(note).catch(() => undefined)
                            }}
                            onDelete={() => handleDelete(note)}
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
