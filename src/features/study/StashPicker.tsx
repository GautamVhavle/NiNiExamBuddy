// src/features/study/StashPicker.tsx, pick documents from the learner's Stash
// to attach to the current chat (docs/design-system.md §5.9: bottom Drawer on
// phones, Dialog on desktop). Folder hierarchy + multi-select across folders;
// reopening the picker lets the learner add more files to the same message.
import { useEffect, useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { XIcon } from 'lucide-react'
import { cn } from 'cn'
import { toast } from 'sonner'
import { copy } from '@/copy'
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
import { useIsMobile } from '@/hooks/use-mobile'
import type { StudyDoc } from '@/lib/db'
import { listDocs, useDocs } from '@/lib/repos/docs'
import { useNotebooks } from '@/lib/repos/notebooks'
import { FolderBrowser } from './FolderBrowser'

export type StashPickerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * Current chat thread id (kept for call-site compatibility; docs are linked
   * at send time once the thread exists, never when merely picked).
   */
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

  const hasStashContent = available.length > 0 || notebooks.length > 0

  const body =
    !loaded ? (
      <p
        role="status"
        className="shimmer min-w-0 px-1 py-6 text-sm text-muted-foreground"
      >
        {copy.stash.loading}
      </p>
    ) : !hasStashContent ? (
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
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
        <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
          {copy.stash.hierarchyHint}
        </p>
        <span id={listLabelId} className="sr-only">
          {copy.stash.title}
        </span>
        <FolderBrowser
          key={open ? 'open' : 'closed'}
          className="min-h-0 flex-1"
          notebooks={notebooks}
          docs={available}
          selectedDocIds={selectedIds}
          onToggleDoc={toggle}
          listLabel={copy.stash.filesAria}
          emptyTitle={copy.stash.emptyTitle}
          emptyHint={copy.stash.folderEmptyHint}
        />
      </div>
    )

  const selectedChips =
    selectedDocs.length > 0 ? (
      <div
        aria-label={copy.stash.selectedChipsAria}
        className="flex min-w-0 flex-wrap items-center gap-1.5"
      >
        {selectedDocs.map((doc) => (
          <button
            key={doc.id}
            type="button"
            onClick={() => toggle(doc)}
            aria-label={copy.stash.removeChipAria.replace('{name}', doc.name)}
            title={copy.stash.selectedMoreHint}
            className="inline-flex min-h-11 max-w-full min-w-0 items-center gap-1.5 rounded-full border border-primary/40 bg-accent px-3 text-xs font-medium text-accent-foreground outline-none transition-colors hover:bg-accent/80 focus-visible:ring-3 focus-visible:ring-ring"
          >
            <span className="min-w-0 max-w-52 truncate">{doc.name}</span>
            <XIcon aria-hidden="true" className="size-3.5 shrink-0" />
          </button>
        ))}
      </div>
    ) : null

  const footer = (
    <div className="flex shrink-0 flex-col gap-2 border-t border-border px-4 py-3">
      {selectedChips}
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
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
    </div>
  )

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent className={className}>
          <div className="flex min-w-0 shrink-0 items-start justify-between gap-2 px-4 pt-2">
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
      <DialogContent className={cn('sm:max-w-xl', className)} showCloseButton={false}>
        <div className="flex min-w-0 shrink-0 items-start justify-between gap-2">
          <DialogHeader className="min-w-0 flex-1 gap-1">
            <DialogTitle className="font-display text-lg">{copy.stash.title}</DialogTitle>
            <DialogDescription className="min-w-0 wrap-break-word">
              {copy.stash.description}
            </DialogDescription>
          </DialogHeader>
          {closeButton}
        </div>
        <div className="flex max-h-[55dvh] min-h-0 min-w-0 flex-1 flex-col gap-2">{body}</div>
        {footer}
      </DialogContent>
    </Dialog>
  )
}
