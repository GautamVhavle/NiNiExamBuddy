// MemoryManager.tsx, transparent long-term memory editor (Task 8.3, Settings ›
// Yaadein, docs/ai-engineering §6.2/§6.6): memories grouped by kind with inline
// text edit (≤ 120), pin, delete, "Naya add kar" (source `user`) and "Sab bhula
// de" behind a confirm. Live via `useMemories()`.
import { useId, useState } from 'react'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { PencilIcon, PinIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { stripEmDashes } from '@shared/text'
import { LIMITS } from '@shared/limits'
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
import { useSavedFlash } from '@/features/settings/SavedNotice'
import { presets } from '@/lib/motion'
import {
  addMemory,
  deleteAllMemories,
  removeMemory,
  updateMemory,
  useMemories,
} from '@/lib/repos/memories'

export const MEMORY_KIND_ORDER: readonly MemoryKind[] = [
  'preference',
  'struggle',
  'strength',
  'goal',
  'interest',
  'fact',
]

export type MemoryManagerProps = {
  className?: string
}

type MemoryRowProps = {
  item: MemoryItem
  kindLabel: string
  editing: boolean
  editText: string
  editError: string | null
  onEditTextChange: (value: string) => void
  onStartEdit: () => void
  onCancelEdit: () => void
  onSaveEdit: () => void
  onTogglePin: () => void
  onDelete: () => void
}

function MemoryRow({
  item,
  kindLabel,
  editing,
  editText,
  editError,
  onEditTextChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onTogglePin,
  onDelete,
}: MemoryRowProps) {
  const editId = useId()
  const manager = copy.settings.memory.manager
  const labelText = stripEmDashes(item.text)
  const label = labelText.length > 48 ? `${labelText.slice(0, 48)}…` : labelText

  return (
    <Item
      data-slot="memory-row"
      variant="outline"
      className="min-h-11 min-w-0 flex-wrap items-start gap-2 rounded-xl bg-card p-3"
    >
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
              <span className="font-mono text-xs text-muted-foreground">
                {editText.length} / {LIMITS.memory.text}
              </span>
              {editError ? <FieldError>{editError}</FieldError> : null}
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
                className="min-h-11"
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
              <Badge variant="secondary" className="shrink-0">
                {kindLabel}
              </Badge>
              {item.pinned ? (
                <Badge variant="hand" className="shrink-0 gap-1">
                  <PinIcon aria-hidden="true" />
                  {manager.pinnedBadge}
                </Badge>
              ) : null}
              <span className="font-hand text-xs text-muted-foreground">{manager.sourceLabel[item.source]}</span>
            </div>
            <p className="min-w-0 text-sm leading-relaxed wrap-break-word text-foreground [overflow-wrap:anywhere]">
              {stripEmDashes(item.text)}
            </p>
          </ItemContent>
          <ItemActions className="w-full shrink-0 flex-wrap justify-start gap-1 sm:w-auto sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              className={cn(
                'size-11 shrink-0',
                item.pinned ? 'text-primary' : 'text-muted-foreground',
              )}
              aria-pressed={item.pinned}
              aria-label={(item.pinned ? manager.unpinAria : manager.pinAria).replace(
                '{text}',
                label,
              )}
              onClick={onTogglePin}
            >
              <PinIcon aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              className="size-11 shrink-0 text-muted-foreground"
              aria-label={manager.editAria.replace('{text}', label)}
              onClick={onStartEdit}
            >
              <PencilIcon aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              className="size-11 shrink-0 text-destructive hover:bg-destructive/10"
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

export function MemoryManager({ className }: MemoryManagerProps) {
  const memories = useMemories()
  const flash = useSavedFlash()
  const manager = copy.settings.memory.manager
  const textId = useId()

  const [adding, setAdding] = useState(false)
  const [newText, setNewText] = useState('')
  const [newKind, setNewKind] = useState<MemoryKind>('fact')
  const [addError, setAddError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const [editError, setEditError] = useState<string | null>(null)
  const [wipeOpen, setWipeOpen] = useState(false)

  const count = memories.length
  const max = LIMITS.memory.maxItems
  const maxed = count >= max

  const kindOptions = MEMORY_KIND_ORDER.map((kind) => ({
    value: kind,
    label: manager.kindLabels[kind],
  }))

  const resetAddForm = () => {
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
    void (async () => {
      try {
        await addMemory({ text, kind: newKind, source: 'user' })
        resetAddForm()
        flash()
        toast.success(manager.addDone)
      } catch {
        setAddError(manager.addFailed)
      }
    })()
  }

  const startEdit = (item: MemoryItem) => {
    setEditingId(item.id)
    setEditText(item.text)
    setEditError(null)
  }

  const cancelEdit = () => {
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
      const next = await updateMemory(item.id, { text })
      if (!next) {
        toast.error(manager.updateFailed)
        return
      }
      cancelEdit()
      flash()
    })()
  }

  const togglePin = (item: MemoryItem) => {
    void (async () => {
      const next = await updateMemory(item.id, { pinned: !item.pinned })
      if (!next) {
        toast.error(manager.pinFailed)
        return
      }
      flash()
    })()
  }

  const deleteOne = (item: MemoryItem) => {
    void (async () => {
      const ok = await removeMemory(item.id)
      if (!ok) {
        toast.error(manager.deleteFailed)
        return
      }
      if (editingId === item.id) cancelEdit()
      toast.success(manager.deleted)
    })()
  }

  const wipeAllMemories = async () => {
    try {
      const count = await deleteAllMemories()
      if (count === null) {
        toast.error(manager.wipeFailed)
        return
      }
      setWipeOpen(false)
      cancelEdit()
      flash()
      toast.success(manager.wiped)
    } catch {
      toast.error(manager.wipeFailed)
    }
  }

  const addForm = (
    <div className="min-w-0 rounded-xl border border-border bg-muted/40 p-3">
      <FieldGroup className="gap-3">
        <Field data-invalid={addError && !newText.trim() ? true : undefined}>
          <FieldLabel htmlFor={textId}>{manager.addTextLabel}</FieldLabel>
          <Input
            id={textId}
            value={newText}
            maxLength={LIMITS.memory.text}
            placeholder={manager.addTextPlaceholder}
            aria-invalid={addError && !newText.trim() ? true : undefined}
            onChange={(event) => {
              setNewText(event.target.value)
              setAddError(null)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                handleAdd()
              }
            }}
          />
          <div className="flex min-w-0 items-center justify-between gap-2">
            <FieldDescription>{manager.addDescription}</FieldDescription>
            <span className="shrink-0 font-mono text-xs text-muted-foreground">
              {newText.length} / {LIMITS.memory.text}
            </span>
          </div>
        </Field>
        <Field>
          <FieldLabel>{manager.addKindLabel}</FieldLabel>
          <ChoiceGroup
            value={newKind}
            onChange={(value) => setNewKind(value)}
            options={kindOptions}
            ariaLabel={manager.addKindAria}
          />
        </Field>
        {addError ? <FieldError>{addError}</FieldError> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="button" className="min-h-11" onClick={handleAdd}>
            {manager.addSubmit}
          </Button>
          <Button type="button" variant="ghost" className="min-h-11" onClick={resetAddForm}>
            {manager.addCancel}
          </Button>
        </div>
      </FieldGroup>
    </div>
  )

  const grouped = MEMORY_KIND_ORDER.map((kind) => ({
    kind,
    items: memories.filter((item) => item.kind === kind),
  })).filter((group) => group.items.length > 0)

  return (
    <div data-slot="memory-manager" className={cn('flex min-w-0 flex-col gap-4', className)}>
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
              type="button"
              variant="outline"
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
        <p className="min-w-0 rounded-lg border border-warning/60 bg-warning/10 px-3 py-2 text-sm text-foreground wrap-break-word">
          {manager.addFull}
        </p>
      ) : null}

      {adding ? addForm : null}

      {count === 0 ? (
        !adding ? (
          <EmptyState
            mood="thinking"
            title={manager.emptyTitle}
            description={manager.emptyDescription}
            actions={
              <Button
                type="button"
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
          />
        ) : null
      ) : (
        <LayoutGroup>
          <div className="flex min-w-0 flex-col gap-5">
            {grouped.map((group) => (
              <section
                key={group.kind}
                aria-label={manager.groupAria.replace(
                  '{kind}',
                  manager.kindLabels[group.kind],
                )}
                className="flex min-w-0 flex-col gap-2"
              >
                <h3 className="flex min-w-0 items-center gap-2 font-hand text-sm font-bold text-muted-foreground">
                  <span className="min-w-0">{manager.kindLabels[group.kind]}</span>
                  <Badge variant="secondary" className="shrink-0">
                    {group.items.length}
                  </Badge>
                </h3>
                <ul className="flex min-w-0 flex-col gap-2">
                  <AnimatePresence initial={false}>
                    {group.items.map((item) => (
                      <motion.li
                        key={item.id}
                        layout
                        variants={presets.listItem}
                        initial="hidden"
                        animate="visible"
                        exit="exit"
                        className="min-w-0"
                      >
                        <MemoryRow
                          item={item}
                          kindLabel={manager.kindLabels[item.kind]}
                          editing={editingId === item.id}
                          editText={editText}
                          editError={editingId === item.id ? editError : null}
                          onEditTextChange={(value) => {
                            setEditText(value)
                            setEditError(null)
                          }}
                          onStartEdit={() => startEdit(item)}
                          onCancelEdit={cancelEdit}
                          onSaveEdit={() => saveEdit(item)}
                          onTogglePin={() => togglePin(item)}
                          onDelete={() => deleteOne(item)}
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

      <ConfirmDialog
        open={wipeOpen}
        onOpenChange={setWipeOpen}
        title={manager.wipeTitle}
        description={manager.wipeDescription.replace('{count}', String(count))}
        confirmLabel={manager.wipeConfirm}
        cancelLabel={manager.wipeCancel}
        onConfirm={wipeAllMemories}
      />
    </div>
  )
}
