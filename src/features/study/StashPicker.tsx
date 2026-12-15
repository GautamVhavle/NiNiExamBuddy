// src/features/study/StashPicker.tsx — pick documents from the learner's Stash
// to attach to the current chat (docs/design-system.md §5.9: bottom Drawer on
// phones, Dialog on desktop). Picked docs are linked to the thread when they
// have no thread link yet (so retrieval includes them) and handed to the
// Composer as attachment chips (`AttachmentRef`s on the next message).
import { useEffect, useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { XIcon } from 'lucide-react'
import { cn } from 'cn'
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
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import { ItemGroup } from '@/components/ui/item'
import { copy } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'
import type { StudyDoc } from '@/lib/db'
import { linkLooseDocToThread, listDocs, useDocs } from '@/lib/repos/docs'
import { useNotebooks } from '@/lib/repos/notebooks'
import { DocCard } from './DocCard'

export type StashPickerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Current chat thread id (a draft id is fine — the thread is created with the same id). */
  threadId: string | null
  /** Docs already attached to the composer chips (hidden from the list). */
  excludeDocIds?: readonly string[]
  onPicked: (docs: StudyDoc[]) => void | Promise<void>
  /** Kitchen-sink override; defaults to the live `useDocs()` list. */
  docs?: readonly StudyDoc[]
  className?: string
}

export function StashPicker({
  open,
  onOpenChange,
  threadId,
  excludeDocIds,
  onPicked,
  docs,
  className,
}: StashPickerProps) {
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const liveDocs = useDocs()
  const notebooks = useNotebooks()
  const listLabelId = useId()
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [loaded, setLoaded] = useState(false)
  const [picking, setPicking] = useState(false)

  const sourceDocs = docs ?? liveDocs
  const excluded = new Set(excludeDocIds ?? [])
  const available = sourceDocs.filter((doc) => !excluded.has(doc.id))
  const notebookById = new Map(notebooks.map((notebook) => [notebook.id, notebook.name]))

  useEffect(() => {
    if (!open) return
    setSelectedIds(new Set())
    if (docs !== undefined) {
      setLoaded(true)
      return
    }
    let active = true
    setLoaded(false)
    void listDocs().then(() => {
      if (active) setLoaded(true)
    })
    return () => {
      active = false
    }
  }, [open, docs])

  const toggle = (doc: StudyDoc) => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(doc.id)) next.delete(doc.id)
      else next.add(doc.id)
      return next
    })
  }

  const selectedDocs = available.filter((doc) => selectedIds.has(doc.id))

  const confirm = async () => {
    if (picking || selectedDocs.length === 0) return
    setPicking(true)
    try {
      if (threadId) {
        for (const doc of selectedDocs) {
          await linkLooseDocToThread(doc.id, threadId)
        }
      }
      await onPicked(selectedDocs)
      toast(copy.stash.picked.replace('{n}', String(selectedDocs.length)))
      onOpenChange(false)
    } finally {
      setPicking(false)
    }
  }

  const closeButton = isMobile ? (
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
  ) : (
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
  )

  const body =
    !loaded ? (
      <p
        role="status"
        className="shimmer min-w-0 px-1 py-6 text-sm text-muted-foreground"
      >
        {copy.stash.loading}
      </p>
    ) : available.length === 0 ? (
      <Empty className="min-w-0 border border-dashed border-border px-4 py-6">
        <EmptyHeader className="max-w-sm min-w-0">
          <EmptyTitle className="min-w-0 font-display text-lg wrap-break-word">
            {copy.stash.emptyTitle}
          </EmptyTitle>
          <EmptyDescription className="min-w-0 wrap-break-word">
            {copy.stash.emptyDescription}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 px-4"
            onClick={() => {
              onOpenChange(false)
              navigate('/library')
            }}
          >
            {copy.stash.openLibrary}
          </Button>
        </EmptyContent>
      </Empty>
    ) : (
      <div
        role="group"
        aria-labelledby={listLabelId}
        className="min-h-0 min-w-0 overflow-y-auto overscroll-contain pr-1"
      >
        <span id={listLabelId} className="sr-only">
          {copy.stash.title}
        </span>
        <ItemGroup className="min-w-0 gap-2">
          {available.map((doc) => (
            <DocCard
              key={doc.id}
              doc={doc}
              notebookName={doc.notebookId ? notebookById.get(doc.notebookId) : undefined}
              selectable
              selected={selectedIds.has(doc.id)}
              onToggleSelect={toggle}
            />
          ))}
        </ItemGroup>
      </div>
    )

  const footer = (
    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border px-4 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 px-4"
        onClick={() => onOpenChange(false)}
        disabled={picking}
      >
        {copy.stash.cancel}
      </Button>
      <Button
        type="button"
        className="min-h-11 px-4"
        onClick={() => void confirm()}
        disabled={picking || selectedDocs.length === 0}
      >
        {selectedDocs.length > 0
          ? copy.stash.selectCount.replace('{n}', String(selectedDocs.length))
          : copy.stash.select}
      </Button>
    </div>
  )

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent className={className}>
          <div className="flex min-w-0 items-start justify-between gap-2 px-4 pt-2">
            <DrawerHeader className="min-w-0 flex-1 p-0 pb-2 text-left">
              <DrawerTitle className="font-display text-lg">{copy.stash.title}</DrawerTitle>
              <DrawerDescription className="min-w-0 wrap-break-word">
                {copy.stash.description}
              </DrawerDescription>
            </DrawerHeader>
            {closeButton}
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-2 px-4 pb-1">{body}</div>
          {footer}
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn('sm:max-w-lg', className)} showCloseButton={false}>
        <div className="flex min-w-0 items-start justify-between gap-2">
          <DialogHeader className="min-w-0 flex-1 gap-1">
            <DialogTitle className="font-display text-lg">{copy.stash.title}</DialogTitle>
            <DialogDescription className="min-w-0 wrap-break-word">
              {copy.stash.description}
            </DialogDescription>
          </DialogHeader>
          {closeButton}
        </div>
        <div className="flex max-h-[55dvh] min-h-0 min-w-0 flex-col gap-2">{body}</div>
        {footer}
      </DialogContent>
    </Dialog>
  )
}
