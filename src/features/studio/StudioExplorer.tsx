// Shared folder-explorer layout for Games, Cheat sheets and Visualisations:
// desktop folder tree + breadcrumb + child folder tiles + item grid, with
// folder create/rename/delete and per-item move/delete dialogs.
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowLeftIcon,
  ChevronRightIcon,
  FolderIcon,
  FolderOpenIcon,
  FolderPlusIcon,
  MoreHorizontalIcon,
  PencilIcon,
  Trash2Icon,
} from 'lucide-react'
import { motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { toast } from 'sonner'
import { cn } from 'cn'
import type { PersonaConfig } from '@shared/types'
import { NotebookIcon } from '@/components/brand/NotebookIcon'
import { ConfirmDialog } from '@/features/settings/ConfirmDialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { copy } from '@/copy'
import type { StudioFolder, StudioKind } from '@/lib/db'
import { duration, ease, useMotionPrefs } from '@/lib/motion'
import { deleteStudioFolder } from '@/lib/repos/studio'
import {
  buildStudioTree,
  descendantStudioFolderIds,
  studioChildren,
  studioPath,
} from '@/lib/studio-tree'
import type { StudioNode } from '@/lib/studio-tree'
import { StudioCardSkeleton, StudioShelfEmpty } from './StudioArtifactShelf'
import { StudioFolderDialog } from './StudioFolderDialog'

export type StudioItemBase = {
  id: string
  folderId: string | null
  title: string
  topic?: string
  updatedAt: number
  createdAt: number
}

export type StudioCardHelpers = {
  folder: StudioFolder | null
  onMove: () => void
  onDelete: () => void
}

export type StudioExplorerProps<T extends StudioItemBase> = {
  kind: StudioKind
  items: readonly T[] | undefined
  folders: readonly StudioFolder[] | undefined
  currentFolderId: string | null
  onFolderChange: (id: string | null) => void
  onCreateItem: () => void
  newItemLabel: string
  emptyTitle: string
  emptyDescription: string
  emptyCta: string
  /** Active character for the library empty state (NiNi fallback). */
  emptyPersona?: PersonaConfig | null
  renderCard: (item: T, helpers: StudioCardHelpers) => ReactNode
  onMoveItem: (item: T, folderId: string | null) => Promise<boolean>
  onDeleteItem: (item: T) => Promise<boolean>
}

function folderItemCount<T extends StudioItemBase>(
  items: readonly T[],
  folders: readonly StudioFolder[],
  folderId: string,
): number {
  const ids = descendantStudioFolderIds(folders, folderId)
  let count = 0
  for (const item of items) {
    if (item.folderId && ids.has(item.folderId)) count += 1
  }
  return count
}

function FolderMenu({
  folder,
  onCreateChild,
  onEdit,
  onDelete,
}: {
  folder: StudioFolder
  onCreateChild: (folder: StudioFolder) => void
  onEdit: (folder: StudioFolder) => void
  onDelete: (folder: StudioFolder) => void
}) {
  const common = copy.studio.common
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="size-11 shrink-0"
            aria-label={common.folderOptionsAria.replace('{name}', folder.name)}
          />
        }
      >
        <MoreHorizontalIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuGroup>
          <DropdownMenuItem
            className="min-h-11 gap-2"
            onClick={() => onCreateChild(folder)}
          >
            <FolderPlusIcon aria-hidden="true" />
            <span className="min-w-0">{common.createSubLabel}</span>
          </DropdownMenuItem>
          <DropdownMenuItem className="min-h-11 gap-2" onClick={() => onEdit(folder)}>
            <PencilIcon aria-hidden="true" />
            <span className="min-w-0">{copy.studio.folderDialog.editTitle}</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            className="min-h-11 gap-2"
            onClick={() => onDelete(folder)}
          >
            <Trash2Icon aria-hidden="true" />
            <span className="min-w-0">{common.delete}</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function StudioMoveDialog({
  open,
  onOpenChange,
  folders,
  itemTitle,
  currentFolderId,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  folders: readonly StudioFolder[]
  itemTitle: string
  currentFolderId: string | null
  onConfirm: (folderId: string | null) => Promise<void>
}) {
  const [selected, setSelected] = useState<string | null>(currentFolderId)
  const [saving, setSaving] = useState(false)
  const common = copy.studio.common

  useEffect(() => {
    if (open) {
      setSelected(currentFolderId)
      setSaving(false)
    }
  }, [open, currentFolderId])

  const tree = useMemo(() => buildStudioTree(folders), [folders])
  const renderNodes = (nodes: readonly StudioNode[], depth = 0) => (
    <ul className={cn('flex min-w-0 flex-col gap-1', depth > 0 && 'ml-3 border-l border-border pl-2')}>
      {nodes.map((node) => {
        const active = selected === node.folder.id
        return (
          <li key={node.folder.id} className="min-w-0">
            <button
              type="button"
              onClick={() => setSelected(node.folder.id)}
              aria-pressed={active}
              className={cn(
                'flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring',
                active ? 'bg-accent font-semibold text-accent-foreground' : 'hover:bg-muted',
              )}
            >
              <NotebookIcon
                icon={node.folder.icon}
                emoji={node.folder.emoji}
                colorIndex={node.folder.colorIndex}
                size="sm"
              />
              <span className="min-w-0 flex-1 truncate">{node.folder.name}</span>
              {active ? (
                <span aria-hidden="true" className="shrink-0 text-primary">
                  ✓
                </span>
              ) : null}
            </button>
            {node.children.length > 0 ? renderNodes(node.children, depth + 1) : null}
          </li>
        )
      })}
    </ul>
  )

  const confirm = () => {
    if (saving) return
    setSaving(true)
    void onConfirm(selected)
      .catch(() => undefined)
      .finally(() => setSaving(false))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="flex max-h-[min(85dvh,40rem)] flex-col gap-3 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="min-w-0 font-display text-lg wrap-break-word">
            {common.moveTitle}
          </DialogTitle>
          <DialogDescription className="min-w-0 wrap-break-word">
            {common.moveDescription} <span className="font-semibold">{itemTitle}</span>
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
          <div className="flex min-w-0 flex-col gap-1">
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-pressed={selected === null}
              className={cn(
                'flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring',
                selected === null ? 'bg-accent font-semibold text-accent-foreground' : 'hover:bg-muted',
              )}
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                <FolderIcon aria-hidden="true" className="size-4" />
              </span>
              <span className="min-w-0 flex-1 truncate">{common.moveRoot}</span>
              {selected === null ? (
                <span aria-hidden="true" className="shrink-0 text-primary">
                  ✓
                </span>
              ) : null}
            </button>
            {tree.length > 0 ? renderNodes(tree) : null}
          </div>
        </div>
        <DialogFooter>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              {common.cancel}
            </Button>
            <Button
              type="button"
              className="min-h-11"
              disabled={saving}
              onClick={confirm}
            >
              {common.moveButton}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const EMPTY_FOLDERS: StudioFolder[] = []
const EMPTY_ITEMS: StudioItemBase[] = []

// Signature moment 40 (artifact shelf): first-screen cards rise in with a
// 30 ms stagger (max 6 items, rest appear together). Reduced motion mounts
// every card static: no lift, no stagger.
const CARD_STAGGER_S = 0.03
const CARD_STAGGER_MAX = 6

function cardEntranceVariants(index: number, reduced: boolean): Variants {
  if (reduced) {
    return {
      hidden: { opacity: 1 },
      visible: { opacity: 1, transition: { duration: 0 } },
    }
  }
  return {
    hidden: { opacity: 0, y: 8 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: duration.base,
        ease: ease.out,
        delay: Math.min(index, CARD_STAGGER_MAX - 1) * CARD_STAGGER_S,
      },
    },
  }
}

export function StudioExplorer<T extends StudioItemBase>({
  kind,
  items,
  folders,
  currentFolderId,
  onFolderChange,
  onCreateItem,
  newItemLabel,
  emptyTitle,
  emptyDescription,
  emptyCta,
  emptyPersona,
  renderCard,
  onMoveItem,
  onDeleteItem,
}: StudioExplorerProps<T>) {
  const common = copy.studio.common
  const { reduced } = useMotionPrefs()
  const [folderDialog, setFolderDialog] = useState<{
    folder: StudioFolder | null
    parentId: string | null
  } | null>(null)
  const [folderToDelete, setFolderToDelete] = useState<StudioFolder | null>(null)
  const [moveTarget, setMoveTarget] = useState<T | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<T | null>(null)

  const loaded = items !== undefined && folders !== undefined
  const safeItems = (items ?? EMPTY_ITEMS) as T[]
  const safeFolders = folders ?? EMPTY_FOLDERS
  const path = useMemo(
    () => studioPath(safeFolders, currentFolderId),
    [safeFolders, currentFolderId],
  )
  const validFolderId = path.length > 0 ? (path[path.length - 1]?.id ?? null) : null

  useEffect(() => {
    if (currentFolderId !== null && loaded && path.length === 0) onFolderChange(null)
  }, [currentFolderId, loaded, path.length, onFolderChange])

  const tree = useMemo(() => buildStudioTree(safeFolders), [safeFolders])
  const knownFolderIds = useMemo(
    () => new Set(safeFolders.map((folder) => folder.id)),
    [safeFolders],
  )
  const folderById = useMemo(
    () => new Map(safeFolders.map((folder) => [folder.id, folder])),
    [safeFolders],
  )
  const childFolders = useMemo(
    () => studioChildren(safeFolders, validFolderId),
    [safeFolders, validFolderId],
  )
  const currentItems = useMemo(
    () =>
      validFolderId === null
        ? safeItems.filter((item) => !item.folderId || !knownFolderIds.has(item.folderId))
        : safeItems.filter((item) => item.folderId === validFolderId),
    [knownFolderIds, safeItems, validFolderId],
  )

  const openCreateFolder = useCallback(
    (parentId: string | null) => setFolderDialog({ folder: null, parentId }),
    [],
  )
  const openEditFolder = useCallback(
    (folder: StudioFolder) => setFolderDialog({ folder, parentId: null }),
    [],
  )

  const confirmDeleteFolder = async () => {
    if (!folderToDelete) return
    const deleted = await deleteStudioFolder(folderToDelete.id)
    if (!deleted) {
      toast.error(common.folderDeleteFailed)
      throw new Error('delete failed')
    }
    toast.success(common.folderDeleted)
    if (folderToDelete.id === validFolderId) onFolderChange(folderToDelete.parentId ?? null)
    setFolderToDelete(null)
  }

  const confirmMove = async (targetFolder: string | null) => {
    if (!moveTarget) return
    const moved = await onMoveItem(moveTarget, targetFolder)
    if (!moved) {
      toast.error(common.moveFailed)
      throw new Error('move failed')
    }
    toast.success(common.moveDone)
    setMoveTarget(null)
  }

  const confirmDeleteItem = async () => {
    if (!deleteTarget) return
    const deleted = await onDeleteItem(deleteTarget)
    if (!deleted) {
      toast.error(common.deleteFailed)
      throw new Error('delete failed')
    }
    toast.success(common.deleted)
    setDeleteTarget(null)
  }

  const folderTree = (nodes: readonly StudioNode[], depth = 0): ReactNode => (
    <ul className={cn('flex min-w-0 flex-col gap-0.5', depth > 0 && 'ml-3 border-l border-border pl-1.5')}>
      {nodes.map((node) => {
        const active = validFolderId === node.folder.id
        const count = folderItemCount(safeItems, safeFolders, node.folder.id)
        return (
          <li key={node.folder.id} className="min-w-0">
            <div
              className={cn(
                'flex min-w-0 items-center gap-0.5 rounded-lg',
                active && 'bg-accent',
              )}
            >
              <button
                type="button"
                onClick={() => onFolderChange(node.folder.id)}
                aria-current={active ? 'page' : undefined}
                aria-label={common.openFolderAria.replace('{name}', node.folder.name)}
                className={cn(
                  'flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring',
                  active
                    ? 'font-semibold text-accent-foreground'
                    : 'text-foreground hover:bg-muted',
                )}
              >
                <NotebookIcon
                  icon={node.folder.icon}
                  emoji={node.folder.emoji}
                  colorIndex={node.folder.colorIndex}
                  size="sm"
                />
                <span className="min-w-0 flex-1 truncate">{node.folder.name}</span>
                <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[0.68rem] font-semibold text-muted-foreground tabular-nums">
                  {count}
                </span>
              </button>
              <FolderMenu
                folder={node.folder}
                onCreateChild={(folder) => openCreateFolder(folder.id)}
                onEdit={openEditFolder}
                onDelete={setFolderToDelete}
              />
            </div>
            {node.children.length > 0 ? folderTree(node.children, depth + 1) : null}
          </li>
        )
      })}
    </ul>
  )

  if (!loaded) {
    return (
      <div
        data-slot="studio-explorer-skeleton"
        aria-busy="true"
        className="grid min-w-0 gap-4 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-6"
      >
        <div className="hidden min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-2 lg:flex">
          <Skeleton className="h-9 w-full rounded-lg" />
          <Skeleton className="h-9 w-full rounded-lg" />
          <Skeleton className="h-9 w-full rounded-lg" />
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <p role="status" className="min-w-0 font-hand text-sm text-muted-foreground">
            {common.loading}
          </p>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <StudioCardSkeleton kind={kind} />
            <StudioCardSkeleton kind={kind} />
            <StudioCardSkeleton kind={kind} />
          </div>
        </div>
      </div>
    )
  }

  const rootEmpty = safeItems.length === 0 && safeFolders.length === 0
  const parentFolderId =
    path.length > 1 ? (path[path.length - 2]?.id ?? null) : null

  return (
    <>
      <div
        data-slot="studio-explorer"
        data-studio-kind={kind}
        className="grid min-w-0 items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-6"
      >
        <aside
          data-slot="studio-folder-tree"
          className="hidden min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-2 lg:flex"
        >
          <div className="flex min-w-0 items-center justify-between gap-1 px-1">
            <h2 className="min-w-0 flex-1 font-hand text-sm font-bold text-muted-foreground">
              {common.foldersTitle}
            </h2>
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              className="size-11 shrink-0"
              aria-label={common.newFolderAria}
              onClick={() => openCreateFolder(validFolderId)}
            >
              <FolderPlusIcon aria-hidden="true" />
            </Button>
          </div>
          <button
            type="button"
            onClick={() => onFolderChange(null)}
            aria-current={validFolderId === null ? 'page' : undefined}
            className={cn(
              'flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 text-left text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring',
              validFolderId === null
                ? 'bg-accent font-semibold text-accent-foreground'
                : 'text-foreground hover:bg-muted',
            )}
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <FolderIcon aria-hidden="true" className="size-4" />
            </span>
            <span className="min-w-0 flex-1 truncate">{common.rootFolder}</span>
            <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[0.68rem] font-semibold text-muted-foreground tabular-nums">
              {safeItems.length}
            </span>
          </button>
          <nav aria-label={common.folderTreeAria} className="min-w-0">
            {tree.length > 0 ? folderTree(tree) : null}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-2 py-1.5">
            <div className="flex min-w-0 flex-wrap items-center gap-1">
              {validFolderId !== null ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="size-11 shrink-0"
                  aria-label={common.backFolderAria}
                  onClick={() => onFolderChange(parentFolderId)}
                >
                  <ArrowLeftIcon aria-hidden="true" />
                </Button>
              ) : null}
              <nav
                aria-label={common.folderBreadcrumbAria}
                className="flex min-w-0 flex-wrap items-center gap-0.5"
              >
                <button
                  type="button"
                  onClick={() => onFolderChange(null)}
                  aria-current={validFolderId === null ? 'page' : undefined}
                  className={cn(
                    'min-h-11 min-w-11 rounded-md px-2 font-hand text-sm font-bold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring',
                    validFolderId === null
                      ? 'text-foreground'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  {common.rootFolder}
                </button>
                {path.map((folder) => {
                  const isCurrent = folder.id === validFolderId
                  return (
                    <span key={folder.id} className="inline-flex min-w-0 items-center gap-0.5">
                      <ChevronRightIcon
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-muted-foreground"
                      />
                      <button
                        type="button"
                        onClick={() => onFolderChange(folder.id)}
                        aria-current={isCurrent ? 'page' : undefined}
                        className={cn(
                          'min-h-11 min-w-11 max-w-48 rounded-md px-2 font-hand text-sm font-bold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring',
                          isCurrent
                            ? 'text-foreground'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        )}
                      >
                        <span className="block truncate">{folder.name}</span>
                      </button>
                    </span>
                  )
                })}
              </nav>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 shrink-0 px-3"
              onClick={() => openCreateFolder(validFolderId)}
            >
              <FolderPlusIcon data-icon="inline-start" aria-hidden="true" />
              {validFolderId === null ? common.newFolder : common.newSubfolder}
            </Button>
          </div>

          {childFolders.length > 0 ? (
            <section className="flex min-w-0 flex-col gap-2">
              <h3 className="min-w-0 font-hand text-sm font-bold text-muted-foreground">
                {common.foldersTitle}
              </h3>
              <ul className="grid min-w-0 gap-2.5 sm:grid-cols-2">
                {childFolders.map((folder) => {
                  const count = folderItemCount(safeItems, safeFolders, folder.id)
                  const subfolders = studioChildren(safeFolders, folder.id).length
                  return (
                    <li
                      key={folder.id}
                      data-slot="studio-folder-tile"
                      className="flex min-w-0 items-center gap-0.5 rounded-xl border border-border bg-card p-1.5 transition-colors hover:border-primary/40"
                    >
                      <button
                        type="button"
                        onClick={() => onFolderChange(folder.id)}
                        aria-label={common.openFolderAria.replace('{name}', folder.name)}
                        className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1.5 py-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
                      >
                        <NotebookIcon
                          icon={folder.icon}
                          emoji={folder.emoji}
                          colorIndex={folder.colorIndex}
                          size="md"
                        />
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="min-w-0 line-clamp-2 text-sm font-semibold leading-snug text-foreground wrap-break-word">
                            {folder.name}
                          </span>
                          <span className="min-w-0 truncate font-hand text-xs text-muted-foreground">
                            {common.folderItems.replace('{n}', String(count))}
                            {subfolders > 0
                              ? ` · ${common.subfolders.replace('{n}', String(subfolders))}`
                              : ''}
                          </span>
                        </span>
                        <ChevronRightIcon
                          aria-hidden="true"
                          className="size-4 shrink-0 text-muted-foreground"
                        />
                      </button>
                      <FolderMenu
                        folder={folder}
                        onCreateChild={(item) => openCreateFolder(item.id)}
                        onEdit={openEditFolder}
                        onDelete={setFolderToDelete}
                      />
                    </li>
                  )
                })}
              </ul>
            </section>
          ) : null}

          {rootEmpty ? (
            <StudioShelfEmpty
              kind={kind}
              title={emptyTitle}
              description={emptyDescription}
              hint={copy.studio.empty.hint[kind]}
              cta={emptyCta}
              onCreate={onCreateItem}
              persona={emptyPersona}
            />
          ) : currentItems.length > 0 ? (
            <ul className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {currentItems.map((item, index) => (
                <motion.li
                  key={item.id}
                  data-slot="studio-card-item"
                  variants={cardEntranceVariants(index, reduced)}
                  initial={reduced ? false : 'hidden'}
                  animate="visible"
                  className="flex min-w-0"
                >
                  {renderCard(item, {
                    folder: item.folderId ? (folderById.get(item.folderId) ?? null) : null,
                    onMove: () => setMoveTarget(item),
                    onDelete: () => setDeleteTarget(item),
                  })}
                </motion.li>
              ))}
            </ul>
          ) : null}

          {!rootEmpty && childFolders.length === 0 && currentItems.length === 0 ? (
            <div
              data-slot="studio-folder-empty"
              className="flex min-w-0 flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card/40 px-4 py-8 text-center"
            >
              <span
                aria-hidden="true"
                className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground"
              >
                <FolderOpenIcon className="size-5" />
              </span>
              <p className="min-w-0 font-display text-lg text-foreground wrap-break-word">
                {common.folderEmptyTitle}
              </p>
              <p className="min-w-0 max-w-sm text-sm text-muted-foreground wrap-break-word">
                {common.folderEmptyDescription}
              </p>
              <Button type="button" className="min-h-11 px-4" onClick={onCreateItem}>
                {newItemLabel}
              </Button>
            </div>
          ) : null}
        </div>
      </div>

      <StudioFolderDialog
        open={folderDialog !== null}
        kind={kind}
        folder={folderDialog?.folder ?? null}
        parentId={folderDialog?.parentId ?? null}
        parentName={
          folderDialog?.parentId
            ? (safeFolders.find((folder) => folder.id === folderDialog.parentId)?.name ??
              null)
            : null
        }
        onOpenChange={(open) => {
          if (!open) setFolderDialog(null)
        }}
      />

      <ConfirmDialog
        open={folderToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setFolderToDelete(null)
        }}
        title={common.folderDeleteTitle}
        description={
          folderToDelete
            ? common.folderDeleteDescription.replace('{name}', folderToDelete.name)
            : ''
        }
        confirmLabel={common.folderDeleteConfirm}
        cancelLabel={common.folderDeleteCancel}
        onConfirm={confirmDeleteFolder}
      />

      <StudioMoveDialog
        open={moveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setMoveTarget(null)
        }}
        folders={safeFolders}
        itemTitle={moveTarget?.title ?? ''}
        currentFolderId={moveTarget?.folderId ?? null}
        onConfirm={confirmMove}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title={common.deleteTitle}
        description={
          deleteTarget
            ? common.deleteDescription.replace('{name}', deleteTarget.title)
            : ''
        }
        confirmLabel={common.deleteConfirm}
        cancelLabel={common.cancel}
        onConfirm={confirmDeleteItem}
      />

    </>
  )
}

export default StudioExplorer
