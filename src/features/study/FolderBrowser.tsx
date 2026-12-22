// src/features/study/FolderBrowser.tsx, shared desktop-style folder browser
// used by the chat StashPicker and the quiz setup dialog. Shows a breadcrumb,
// nested paper folder cards to drill into, and selectable docs with clear
// checkboxes.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeftIcon, ChevronRightIcon, FolderOpenIcon } from 'lucide-react'
import { cn } from 'cn'
import { NotebookIcon } from '@/components/brand/NotebookIcon'
import { Button } from '@/components/ui/button'
import { ItemGroup } from '@/components/ui/item'
import { copy } from '@/copy'
import type { Notebook, StudyDoc } from '@/lib/db'
import { notebookTint } from '@/lib/notebook-style'
import {
  folderDocCount,
  notebookChildren,
  notebookPath,
} from '@/lib/notebook-tree'
import { DocCard } from './DocCard'

export type FolderBrowserProps = {
  notebooks: readonly Notebook[]
  docs: readonly StudyDoc[]
  selectedDocIds: ReadonlySet<string>
  onToggleDoc: (doc: StudyDoc) => void
  /** Optional folder to start in (null/undefined = Stash root). */
  initialFolderId?: string | null
  listLabel?: string
  emptyTitle?: string
  emptyHint?: string
  className?: string
}

function docsInFolder(
  docs: readonly StudyDoc[],
  notebooks: readonly Notebook[],
  folderId: string | null,
): StudyDoc[] {
  if (folderId === null) {
    const known = new Set(notebooks.map((notebook) => notebook.id))
    return docs.filter((doc) => !doc.notebookId || !known.has(doc.notebookId))
  }
  return docs.filter((doc) => doc.notebookId === folderId)
}

export function FolderBrowser({
  notebooks,
  docs,
  selectedDocIds,
  onToggleDoc,
  initialFolderId = null,
  listLabel,
  emptyTitle,
  emptyHint,
  className,
}: FolderBrowserProps) {
  const [folderId, setFolderId] = useState<string | null>(initialFolderId ?? null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const path = useMemo(() => notebookPath(notebooks, folderId), [notebooks, folderId])
  const validFolderId = path.length > 0 ? (path[path.length - 1]?.id ?? null) : null

  // Folder deleted while open: fall back to the nearest live ancestor / root.
  useEffect(() => {
    if (folderId !== null && path.length === 0) setFolderId(null)
  }, [folderId, path.length])

  const childFolders = useMemo(
    () => notebookChildren(notebooks, validFolderId),
    [notebooks, validFolderId],
  )
  const currentDocs = useMemo(
    () => docsInFolder(docs, notebooks, validFolderId),
    [docs, notebooks, validFolderId],
  )

  const enterFolder = (id: string | null) => {
    setFolderId(id)
    const scroller = scrollRef.current
    if (scroller) scroller.scrollTop = 0
  }

  const parentId =
    path.length > 1 ? (path[path.length - 2]?.id ?? null) : null

  const label = listLabel ?? copy.stash.filesAria
  const empty =
    childFolders.length === 0 && currentDocs.length === 0 ? (
      <div
        data-slot="folder-browser-empty"
        className="flex min-w-0 flex-col items-center gap-1.5 rounded-xl border border-dashed border-foreground/25 bg-paper/60 px-4 py-6 text-center"
      >
        <span
          aria-hidden="true"
          className="flex size-10 items-center justify-center rounded-xl border-2 border-foreground/70 bg-paper text-muted-foreground shadow-ink"
        >
          <FolderOpenIcon className="size-5" />
        </span>
        <p className="min-w-0 font-display text-base text-foreground wrap-break-word">
          {emptyTitle ?? copy.library.folderEmptyTitle}
        </p>
        <p className="min-w-0 max-w-sm text-xs leading-relaxed text-muted-foreground wrap-break-word">
          {emptyHint ?? copy.library.folderEmptyDescription}
        </p>
      </div>
    ) : null

  return (
    <div className={cn('flex min-h-0 min-w-0 flex-col gap-2', className)}>
      <div
        data-slot="folder-browser-breadcrumb"
        aria-label={copy.library.folderBreadcrumbAria}
        className="flex min-w-0 flex-wrap items-center gap-1"
      >
        {validFolderId !== null ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="size-11 shrink-0"
            aria-label={copy.stash.backFolder}
            onClick={() => enterFolder(parentId)}
          >
            <ArrowLeftIcon aria-hidden="true" />
          </Button>
        ) : null}
        <nav className="flex min-w-0 flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => enterFolder(null)}
            aria-current={validFolderId === null ? 'page' : undefined}
            className={cn(
              'min-h-11 min-w-11 rounded-md px-2 font-hand text-sm font-bold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring',
              validFolderId === null
                ? 'text-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            {copy.stash.rootFolder}
          </button>
          {path.map((folder) => {
            const isCurrent = folder.id === validFolderId
            return (
              <span key={folder.id} className="inline-flex min-w-0 items-center gap-1">
                <ChevronRightIcon
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-muted-foreground"
                />
                <button
                  type="button"
                  onClick={() => enterFolder(folder.id)}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={cn(
                    'min-h-11 min-w-11 max-w-44 rounded-md px-2 font-hand text-sm font-bold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring',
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

      <div
        ref={scrollRef}
        role="group"
        aria-label={label}
        className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain pr-1"
      >
        <div className="flex min-w-0 flex-col gap-3">
          {childFolders.length > 0 ? (
            <ul aria-label={copy.stash.foldersAria} className="flex min-w-0 flex-col gap-1.5">
              {childFolders.map((folder) => {
                const count = folderDocCount(docs, notebooks, folder.id)
                const subfolders = notebookChildren(notebooks, folder.id).length
                return (
                  <li key={folder.id} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => enterFolder(folder.id)}
                      aria-label={copy.library.openFolderAria.replace('{name}', folder.name)}
                      data-slot="folder-browser-folder"
                      data-motion-still="true"
                      className="relative flex min-h-12 w-full min-w-0 items-center gap-2.5 overflow-hidden rounded-xl border-2 border-foreground/70 bg-paper py-2 pr-2.5 pl-4 text-left text-foreground shadow-ink outline-none transition-[translate,border-color,background-color] duration-150 ease-out pointer-fine:hover:border-primary/70 pointer-fine:hover:bg-card focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring motion-safe:active:translate-y-px motion-safe:active:shadow-none motion-safe:pointer-fine:hover:-translate-y-0.5 motion-reduce:transition-none"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 w-1.5"
                        style={{ backgroundColor: notebookTint(folder.colorIndex, 38) }}
                      />
                      <NotebookIcon
                        icon={folder.icon}
                        emoji={folder.emoji}
                        colorIndex={folder.colorIndex}
                        size="sm"
                      />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span
                          title={folder.name}
                          className="min-w-0 line-clamp-2 text-sm leading-snug font-semibold text-foreground wrap-break-word [overflow-wrap:anywhere]"
                        >
                          {folder.name}
                        </span>
                        <span className="min-w-0 truncate font-hand text-xs font-bold text-muted-foreground">
                          {copy.library.folderFiles.replace('{n}', String(count))}
                          {subfolders > 0
                            ? ` · ${copy.library.subfolders.replace('{n}', String(subfolders))}`
                            : ''}
                        </span>
                      </span>
                      <ChevronRightIcon
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground"
                      />
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : null}

          {currentDocs.length > 0 ? (
            <ItemGroup className="min-w-0 gap-2">
              {currentDocs.map((doc) => (
                <DocCard
                  key={doc.id}
                  doc={doc}
                  selectable
                  selected={selectedDocIds.has(doc.id)}
                  onToggleSelect={onToggleDoc}
                />
              ))}
            </ItemGroup>
          ) : null}

          {empty}
        </div>
      </div>
    </div>
  )
}
