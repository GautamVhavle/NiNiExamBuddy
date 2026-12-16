// src/features/study/LibraryRoute.tsx, "Mera Stash" (`/library`,
// docs/design-system.md §7): PageShell + drop zone / upload + docs grouped by
// notebook as shadcn `Item` rows (DocCard). Tap a doc name for the preview
// Sheet with *Is pe chat kar*, *Iska quiz bana* (Task 9.2 seam) and delete
// (confirm, cascades chunks). Loading skeleton, empty and storage-error states.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent, ReactNode } from 'react'
import { useNavigate } from 'react-router'
import {
  ArrowLeftIcon,
  ChevronRightIcon,
  FolderIcon,
  FolderOpenIcon,
  FolderPlusIcon,
  LoaderCircleIcon,
  MoreHorizontalIcon,
  PencilIcon,
  Trash2Icon,
  UploadIcon,
  XIcon,
} from 'lucide-react'
import { nanoid } from 'nanoid'
import { cn } from 'cn'
import { toast } from 'sonner'
import { LIMITS } from '@shared/limits'
import type { AttachmentRef, NiniUIMessage } from '@shared/types'
import { NotebookIcon } from '@/components/brand/NotebookIcon'
import { EmptyState } from '@/components/layout/EmptyState'
import { PageSection } from '@/components/layout/PageSection'
import { PageShell } from '@/components/layout/PageShell'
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
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ItemGroup } from '@/components/ui/item'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { SidebarTrigger } from '@/components/ui/sidebar-core'
import { copy } from '@/copy'
import { QuizLauncher } from '@/features/quiz/QuizLauncher'
import type { QuizLauncherHandle } from '@/features/quiz/QuizLauncher'
import { useIsMobile } from '@/hooks/use-mobile'
import {
  getStorageHealth,
  initStorageHealth,
  subscribeStorage,
  type StorageHealth,
} from '@/lib/db'
import type { Notebook, StudyDoc } from '@/lib/db'
import {
  deleteDoc,
  getDoc,
  linkDocToThread,
  listDocs,
  saveDoc,
  useDocs,
} from '@/lib/repos/docs'
import { loadMessages, upsertMessage } from '@/lib/repos/messages'
import { useNotebooks } from '@/lib/repos/notebooks'
import {
  buildNotebookTree,
  folderDocCount,
  notebookChildren,
  notebookPath,
} from '@/lib/notebook-tree'
import type { NotebookNode } from '@/lib/notebook-tree'
import { DeleteNotebookDialog, NotebookDialog } from '@/features/shell/NotebookDialog'
import { createThread, getThread, updateThread } from '@/lib/repos/threads'
import { useSettings } from '@/stores/settings'
import { chunkDocument } from './chunk'
import { DocCard, DocCardSkeleton } from './DocCard'
import {
  DocExtractError,
  docMaxMb,
  documentKindOf,
  extractDocument,
  yieldToMain,
} from './extract'

const DOC_ACCEPT =
  '.pdf,.docx,.txt,.md,application/pdf,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const PREVIEW_CHARS = 5_000

type DocQuizListener = (doc: StudyDoc) => void
let docQuizListener: DocQuizListener | null = null

/**
 * Task 9.2 seam, *Iska quiz bana* calls this with the doc to open the quiz
 * launcher; the Launcher uses the doc's chunks as `context` (mounted inside
 * LibraryRoute via the registered listener).
 */
export function startDocQuiz(doc: StudyDoc): void {
  docQuizListener?.(doc)
}

function useStorageHealth(): StorageHealth | null {
  const [health, setHealth] = useState<StorageHealth | null>(() => getStorageHealth())
  useEffect(() => {
    let active = true
    const unsubscribe = subscribeStorage((event) => {
      if (active) setHealth(event.health)
    })
    initStorageHealth()
      .then((next) => {
        if (active) setHealth(next)
      })
      .catch(() => {
        if (active) setHealth('unavailable')
      })
    return () => {
      active = false
      unsubscribe()
    }
  }, [])
  return health
}

type UploadProgress = { name: string; page?: number; total?: number }

function UploadStatus({ progress }: { progress: UploadProgress }) {
  const label =
    progress.page !== undefined && progress.total !== undefined
      ? copy.library.processingPages
          .replace('{n}', String(progress.page))
          .replace('{total}', String(progress.total))
      : copy.library.processing
  return (
    <p
      role="status"
      className="flex min-w-0 items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm text-muted-foreground"
    >
      <LoaderCircleIcon
        aria-hidden="true"
        className="size-4 shrink-0 animate-spin motion-reduce:animate-none"
      />
      <span className="shimmer min-w-0 truncate">
        {progress.name}, {label}
      </span>
    </p>
  )
}

function PreviewSheet({
  doc,
  onOpenChange,
  onChat,
  onQuiz,
  onDelete,
}: {
  doc: StudyDoc | null
  onOpenChange: (open: boolean) => void
  onChat: (doc: StudyDoc) => void
  onQuiz: (doc: StudyDoc) => void
  onDelete: (doc: StudyDoc) => void
}) {
  const isMobile = useIsMobile()
  const preview = doc ? doc.text.slice(0, PREVIEW_CHARS) : ''
  const truncated = doc ? doc.text.length > PREVIEW_CHARS : false
  const unreadable = doc ? doc.needsOcr || doc.text.trim().length === 0 : false

  return (
    <Sheet open={doc !== null} onOpenChange={onOpenChange}>
      <SheetContent
        side={isMobile ? 'bottom' : 'right'}
        showCloseButton={false}
        className={
          isMobile
            ? 'max-h-[85dvh] pb-[max(env(safe-area-inset-bottom),1rem)]'
            : 'data-[side=right]:w-full data-[side=right]:sm:max-w-lg'
        }
      >
        {doc ? (
          <>
            <div className="flex min-w-0 shrink-0 items-start justify-between gap-2 px-4 pt-4">
              <SheetHeader className="min-w-0 flex-1 gap-0.5 p-0 text-left">
                <SheetTitle className="min-w-0 font-display text-lg wrap-break-word [overflow-wrap:anywhere]">
                  {doc.name}
                </SheetTitle>
                <SheetDescription className="min-w-0 wrap-break-word">
                  {copy.library.sheetDescription}
                </SheetDescription>
              </SheetHeader>
              <SheetClose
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
              </SheetClose>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-2">
              {doc.needsOcr ? (
                <p className="mb-3 min-w-0 rounded-md border border-warning/60 bg-warning/10 px-3 py-2 font-hand text-sm text-foreground wrap-break-word">
                  {copy.library.needsOcr}
                </p>
              ) : null}
              <p className="min-w-0 rounded-md border border-border bg-muted/30 px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap wrap-break-word [overflow-wrap:anywhere]">
                {preview || copy.library.previewEmpty}
              </p>
              {truncated ? (
                <p className="mt-2 min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
                  {copy.library.previewTruncated}
                </p>
              ) : null}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-border px-4 py-3">
              <Button
                type="button"
                className="min-h-11 px-3 sm:px-4"
                disabled={unreadable}
                onClick={() => onChat(doc)}
              >
                {copy.library.chatWithDoc}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 px-3 sm:px-4"
                disabled={unreadable}
                onClick={() => onQuiz(doc)}
              >
                {copy.library.quizDoc}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 px-3 text-destructive hover:text-destructive"
                onClick={() => onDelete(doc)}
              >
                {copy.library.delete}
              </Button>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}

function DeleteConfirm({
  doc,
  onOpenChange,
  onConfirm,
  deleting,
}: {
  doc: StudyDoc | null
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  deleting: boolean
}) {
  const isMobile = useIsMobile()
  const title = copy.library.deleteTitle
  const description = doc ? copy.library.deleteDescription.replace('{name}', doc.name) : ''

  const actions = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 px-4"
        disabled={deleting}
        onClick={() => onOpenChange(false)}
      >
        {copy.library.deleteCancel}
      </Button>
      <Button
        type="button"
        variant="destructive"
        className="min-h-11 px-4"
        disabled={deleting}
        onClick={onConfirm}
      >
        {copy.library.deleteConfirm}
      </Button>
    </div>
  )

  if (isMobile) {
    return (
      <Drawer open={doc !== null} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent>
          <DrawerHeader className="min-w-0 text-left">
            <DrawerTitle className="font-display text-lg">{title}</DrawerTitle>
            <DrawerDescription className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">
              {description}
            </DrawerDescription>
          </DrawerHeader>
          <div className="px-4 pb-4">{actions}</div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={doc !== null} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <div className="flex min-w-0 items-start justify-between gap-2">
          <DialogHeader className="min-w-0 flex-1 gap-1">
            <DialogTitle className="font-display text-lg">{title}</DialogTitle>
            <DialogDescription className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">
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
        {actions}
      </DialogContent>
    </Dialog>
  )
}

type FolderMenuProps = {
  folder: Notebook
  onCreateChild: (folder: Notebook) => void
  onEdit: (folder: Notebook) => void
  onDelete: (folder: Notebook) => void
}

function FolderMenu({ folder, onCreateChild, onEdit, onDelete }: FolderMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="size-11 shrink-0 text-muted-foreground"
            aria-label={copy.library.folderOptionsAria.replace('{name}', folder.name)}
          />
        }
      >
        <MoreHorizontalIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuGroup>
          <DropdownMenuItem className="min-h-11 gap-2" onClick={() => onCreateChild(folder)}>
            <FolderPlusIcon aria-hidden="true" />
            {copy.library.newSubfolder}
          </DropdownMenuItem>
          <DropdownMenuItem className="min-h-11 gap-2" onClick={() => onEdit(folder)}>
            <PencilIcon aria-hidden="true" />
            {copy.library.renameFolder}
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            className="min-h-11 gap-2"
            onClick={() => onDelete(folder)}
          >
            <Trash2Icon aria-hidden="true" />
            {copy.library.deleteFolder}
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

type FolderTreeProps = {
  nodes: readonly NotebookNode[]
  notebooks: readonly Notebook[]
  docs: readonly StudyDoc[]
  activeFolderId: string | null
  onOpen: (folderId: string | null) => void
  onCreateChild: (folder: Notebook) => void
  onEdit: (folder: Notebook) => void
  onDelete: (folder: Notebook) => void
}

function FolderTree({
  nodes,
  notebooks,
  docs,
  activeFolderId,
  onOpen,
  onCreateChild,
  onEdit,
  onDelete,
}: FolderTreeProps) {
  const renderNodes = (items: readonly NotebookNode[]): ReactNode => (
    <ul className="flex min-w-0 flex-col gap-0.5">
      {items.map((node) => {
        const folder = node.notebook
        const active = folder.id === activeFolderId
        const count = folderDocCount(docs, notebooks, folder.id)
        const indent = 0.5 + Math.min(node.depth, 6) * 0.7
        return (
          <li key={folder.id} className="min-w-0">
            <div className="flex min-w-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => onOpen(folder.id)}
                aria-current={active ? 'page' : undefined}
                title={folder.name}
                style={{ paddingLeft: `${indent}rem` }}
                className={cn(
                  'flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg pr-1 text-left text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring',
                  active
                    ? 'bg-accent font-semibold text-accent-foreground'
                    : 'text-foreground hover:bg-muted',
                )}
              >
                <NotebookIcon
                  icon={folder.icon}
                  emoji={folder.emoji}
                  colorIndex={folder.colorIndex}
                  size="sm"
                />
                <span className="min-w-0 flex-1 line-clamp-2 text-left leading-snug wrap-break-word">
                  {folder.name}
                </span>
                <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[0.68rem] font-semibold text-muted-foreground tabular-nums">
                  {count}
                </span>
              </button>
              <FolderMenu
                folder={folder}
                onCreateChild={onCreateChild}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            </div>
            {node.children.length > 0 ? renderNodes(node.children) : null}
          </li>
        )
      })}
    </ul>
  )
  return renderNodes(nodes)
}

export default function LibraryRoute() {
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const docs = useDocs()
  const notebooks = useNotebooks()
  const health = useStorageHealth()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [loaded, setLoaded] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<StudyDoc | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [reloadNonce, setReloadNonce] = useState(0)
  const [quizDocId, setQuizDocId] = useState<string | null>(null)
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null)
  const [folderDialog, setFolderDialog] = useState<{
    notebook: Notebook | null
    parentId: string | null
  } | null>(null)
  const [folderToDelete, setFolderToDelete] = useState<Notebook | null>(null)
  const quizLauncherRef = useRef<QuizLauncherHandle>(null)

  useEffect(() => {
    const listener: DocQuizListener = (doc) => setQuizDocId(doc.id)
    docQuizListener = listener
    return () => {
      if (docQuizListener === listener) docQuizListener = null
    }
  }, [])

  const quizDoc = quizDocId ? (docs.find((doc) => doc.id === quizDocId) ?? null) : null

  useEffect(() => {
    if (quizDocId !== null) quizLauncherRef.current?.openConfig()
  }, [quizDocId])

  const path = useMemo(
    () => notebookPath(notebooks, currentFolderId),
    [notebooks, currentFolderId],
  )
  const validFolderId = path.length > 0 ? (path[path.length - 1]?.id ?? null) : null
  const currentFolder = validFolderId
    ? (notebooks.find((notebook) => notebook.id === validFolderId) ?? null)
    : null
  const folderTree = useMemo(() => buildNotebookTree(notebooks), [notebooks])

  // A deleted current folder falls back to Stash root.
  useEffect(() => {
    if (currentFolderId !== null && path.length === 0) setCurrentFolderId(null)
  }, [currentFolderId, path.length])

  const ensureDocThread = useCallback(async (docId: string): Promise<string | null> => {
    const doc = await getDoc(docId)
    if (!doc) return null
    if (doc.threadId) {
      const existing = await getThread(doc.threadId)
      if (existing && existing.deletedAt === undefined) return existing.id
    }
    const settings = useSettings.getState()
    const thread = await createThread({
      notebookId: doc.notebookId,
      title: doc.name,
      titleStatus: 'manual',
      personaId: settings.defaultPersonaId,
      tier: settings.defaultTier,
    })
    await linkDocToThread(doc.id, thread.id)
    return thread.id
  }, [])

  const handleDocQuizReExplain = useCallback(
    async (docId: string, text: string) => {
      const threadId = await ensureDocThread(docId)
      if (!threadId) {
        toast.error(copy.errors.generic)
        return
      }
      const message: NiniUIMessage = {
        id: nanoid(),
        role: 'user',
        parts: [{ type: 'text', text }],
        metadata: { createdAt: Date.now(), intent: 're-explain' },
      }
      await upsertMessage(threadId, message)
      await updateThread(threadId, { updatedAt: Date.now() })
      navigate(`/c/${threadId}`)
    },
    [ensureDocThread, navigate],
  )

  useEffect(() => {
    let active = true
    setLoaded(false)
    // Settle on failure too: the live query still renders whatever storage returns.
    void listDocs()
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoaded(true)
      })
    return () => {
      active = false
    }
  }, [reloadNonce])

  const previewDoc = previewId ? (docs.find((doc) => doc.id === previewId) ?? null) : null
  const uploading = uploadProgress !== null

  const openPicker = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const importDocs = useCallback(
    async (files: File[]) => {
      if (files.length === 0 || uploading) return
      setUploadError(null)
      const maxMb = docMaxMb()
      for (const file of files) {
        const kind = documentKindOf(file)
        if (!kind) {
          setUploadError(copy.library.unsupported)
          continue
        }
        if (file.size > LIMITS.docMaxBytes) {
          setUploadError(copy.errors.tooBig.replace('{mb}', maxMb))
          continue
        }
        const name = file.name.trim() || copy.attachments.fileFallback
        setUploadProgress({ name })
        try {
          const extracted = await extractDocument(file, {
            onProgress: ({ page, total }) => setUploadProgress({ name, page, total }),
          })
          if (extracted.needsOcr || extracted.text.trim().length === 0) {
            setUploadError(copy.library.scanned)
            continue
          }
          const docId = nanoid()
          const doc: StudyDoc = {
            id: docId,
            notebookId: validFolderId,
            threadId: null,
            name,
            kind: extracted.kind,
            bytes: file.size,
            text: extracted.text,
            needsOcr: extracted.needsOcr,
            createdAt: Date.now(),
          }
          if (extracted.pages !== undefined) doc.pages = extracted.pages
          const chunks = chunkDocument(doc, extracted.pageTexts)
          const saved = await saveDoc(doc, chunks)
          if (!saved) setUploadError(copy.library.readFailed)
        } catch (error) {
          setUploadError(
            error instanceof DocExtractError
              ? error.code === 'empty'
                ? copy.library.emptyDoc
                : error.message
              : copy.library.readFailed,
          )
        } finally {
          setUploadProgress(null)
        }
        await yieldToMain()
      }
    },
    [uploading, validFolderId],
  )

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files
    if (selected && selected.length > 0) void importDocs(Array.from(selected))
    event.target.value = ''
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer?.types?.includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setDragActive(true)
  }

  const handleDragLeave = (_event: DragEvent<HTMLDivElement>) => {
    setDragActive(false)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragActive(false)
    const files = event.dataTransfer?.files ? Array.from(event.dataTransfer.files) : []
    if (files.length > 0) void importDocs(files)
  }

  const handleChat = useCallback(
    async (doc: StudyDoc) => {
      setPreviewId(null)
      try {
        let threadId = doc.threadId
        if (threadId) {
          const existing = await getThread(threadId)
          if (!existing || existing.deletedAt !== undefined) threadId = null
        }
        if (!threadId) {
          const settings = useSettings.getState()
          const thread = await createThread({
            notebookId: doc.notebookId,
            title: doc.name,
            titleStatus: 'manual',
            personaId: settings.defaultPersonaId,
            tier: settings.defaultTier,
          })
          threadId = thread.id
          await linkDocToThread(doc.id, threadId)
        }
        const stored = await loadMessages(threadId)
        if (stored.length === 0) {
          // Start a doc-grounded chat instead of dropping the learner on a
          // generic empty screen: the opening turn carries the doc attachment
          // so the very first reply seeds from this file and shows its sources.
          const attachment: AttachmentRef = {
            docId: doc.id,
            name: doc.name,
            kind: doc.kind,
            ...(typeof doc.pages === 'number' ? { pages: doc.pages } : {}),
          }
          const opening: NiniUIMessage = {
            id: nanoid(),
            role: 'user',
            parts: [{ type: 'text', text: copy.attachments.docOnlyPrompt }],
            metadata: {
              createdAt: Date.now(),
              intent: 'chat',
              attachments: [attachment],
            },
          }
          await upsertMessage(threadId, opening)
          await updateThread(threadId, { updatedAt: Date.now() })
        }
        navigate(`/c/${threadId}`)
      } catch {
        toast.error(copy.library.startChatFailed)
      }
    },
    [navigate],
  )

  const handleQuiz = useCallback((doc: StudyDoc) => {
    setPreviewId(null)
    startDocQuiz(doc)
  }, [])

  const requestDelete = useCallback((doc: StudyDoc) => {
    setPreviewId(null)
    setDeleteTarget(doc)
  }, [])

  const confirmDelete = useCallback(async () => {
    const target = deleteTarget
    if (!target || deleting) return
    setDeleting(true)
    try {
      const deleted = await deleteDoc(target.id)
      if (deleted) toast(copy.library.deleted)
      else toast.error(copy.library.deleteFailed)
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }, [deleteTarget, deleting])

  const openCreateFolder = useCallback(
    (parentId: string | null) => setFolderDialog({ notebook: null, parentId }),
    [],
  )
  const openEditFolder = useCallback(
    (folder: Notebook) => setFolderDialog({ notebook: folder, parentId: null }),
    [],
  )

  const knownFolderIds = useMemo(
    () => new Set(notebooks.map((notebook) => notebook.id)),
    [notebooks],
  )
  const childFolders = useMemo(
    () => notebookChildren(notebooks, validFolderId),
    [notebooks, validFolderId],
  )
  const currentDocs = useMemo(
    () =>
      validFolderId === null
        ? docs.filter((doc) => !doc.notebookId || !knownFolderIds.has(doc.notebookId))
        : docs.filter((doc) => doc.notebookId === validFolderId),
    [docs, knownFolderIds, validFolderId],
  )

  const openFolder = useCallback((folderId: string | null) => {
    setCurrentFolderId(folderId)
  }, [])

  const renderDocGroup = (list: readonly StudyDoc[]) => (
    <ItemGroup className="min-w-0 gap-2.5">
      {list.map((doc) => {
        // Legacy scanned/empty docs saved before uploads rejected them stay
        // visible in Stash but cannot seed a chat or quiz.
        const unreadable = doc.needsOcr || doc.text.trim().length === 0
        return (
          <DocCard
            key={doc.id}
            doc={doc}
            linkedToChat={doc.threadId !== null}
            onOpen={(item) => setPreviewId(item.id)}
            onChat={unreadable ? undefined : (item) => void handleChat(item)}
            onStartQuiz={unreadable ? undefined : handleQuiz}
            onDelete={requestDelete}
          />
        )
      })}
    </ItemGroup>
  )

  const storageBlocked = health === 'unavailable' && docs.length === 0
  const showEmpty =
    loaded && !storageBlocked && docs.length === 0 && notebooks.length === 0

  const uploadButton = (
    <Button
      type="button"
      size="sm"
      className="min-h-11 px-3"
      aria-label={copy.library.uploadAria}
      disabled={uploading}
      onClick={openPicker}
    >
      <UploadIcon data-icon="inline-start" />
      {copy.library.upload}
    </Button>
  )

  const uploadNotes = uploadProgress !== null ? (
    <UploadStatus progress={uploadProgress} />
  ) : uploadError ? (
    <p
      role="alert"
      className="min-w-0 text-sm font-medium text-destructive wrap-break-word [overflow-wrap:anywhere]"
    >
      {uploadError}
    </p>
  ) : null

  const dropZone = (
    <div
      data-slot="library-dropzone"
      data-active={dragActive ? 'true' : undefined}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        'hidden min-w-0 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card/40 px-4 py-6 text-center transition-colors sm:flex',
        dragActive && 'border-primary bg-accent/50',
      )}
    >
      <p className="min-w-0 font-hand text-base text-muted-foreground wrap-break-word">
        {dragActive ? copy.library.dropActive : copy.library.dropHint}
      </p>
      <Button
        type="button"
        variant="outline"
        className="min-h-11 px-4"
        disabled={uploading}
        onClick={openPicker}
      >
        <UploadIcon data-icon="inline-start" />
        {copy.library.upload}
      </Button>
    </div>
  )

  const breadcrumb = (
    <div className="flex min-w-0 flex-wrap items-center gap-1">
      {validFolderId !== null ? (
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          className="size-11 shrink-0"
          aria-label={copy.library.rootFolder}
          onClick={() => openFolder(path.length > 1 ? (path[path.length - 2]?.id ?? null) : null)}
        >
          <ArrowLeftIcon aria-hidden="true" />
        </Button>
      ) : null}
      <nav
        aria-label={copy.library.folderBreadcrumbAria}
        className="flex min-w-0 flex-wrap items-center gap-0.5"
      >
        <button
          type="button"
          onClick={() => openFolder(null)}
          aria-current={validFolderId === null ? 'page' : undefined}
          className={cn(
            'min-h-11 min-w-0 rounded-md px-2 font-hand text-sm font-bold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring',
            validFolderId === null
              ? 'text-foreground'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
        >
          {copy.library.rootFolder}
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
                onClick={() => openFolder(folder.id)}
                aria-current={isCurrent ? 'page' : undefined}
                className={cn(
                  'min-h-11 min-w-0 max-w-48 rounded-md px-2 font-hand text-sm font-bold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring',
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
  )

  const folderDialogParent =
    folderDialog?.parentId !== null && folderDialog?.parentId !== undefined
      ? (notebooks.find((notebook) => notebook.id === folderDialog.parentId) ?? null)
      : null

  return (
    <PageShell
      title={copy.nav.library}
      back={<SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />}
      contentClassName="max-w-5xl"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={DOC_ACCEPT}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-slot="library-input"
        onChange={handleFileInput}
      />

      <PageSection
        eyebrow={copy.library.eyebrow}
        title={copy.library.sectionTitle}
        description={copy.library.description}
      >
        {!isMobile ? dropZone : null}
        {isMobile ? uploadButton : null}
        {currentFolder ? (
          <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
            {copy.library.uploadInto.replace('{name}', currentFolder.name)}
          </p>
        ) : null}
        {uploadNotes}
      </PageSection>

      {!loaded ? (
        <PageSection title={copy.library.loading}>
          <div
            role="status"
            aria-busy="true"
            aria-label={copy.empty.loading.skeletonAria}
            className="flex min-w-0 flex-col gap-2.5"
          >
            <DocCardSkeleton />
            <DocCardSkeleton />
            <DocCardSkeleton />
          </div>
        </PageSection>
      ) : storageBlocked ? (
        <EmptyState
          mood="shocked"
          title={copy.library.storageErrorTitle}
          description={copy.library.storageErrorDescription}
          actions={
            <Button
              type="button"
              variant="outline"
              className="min-h-11 px-4"
              onClick={() => setReloadNonce((value) => value + 1)}
            >
              {copy.library.retry}
            </Button>
          }
        />
      ) : showEmpty ? (
        <EmptyState
          art="/assets/empty/library.svg"
          title={copy.empty.library}
          description={copy.library.emptyDescription}
          actions={
            <Button
              type="button"
              className="min-h-11 px-4"
              disabled={uploading}
              onClick={openPicker}
            >
              {copy.library.upload}
            </Button>
          }
        />
      ) : (
        <div
          data-slot="library-explorer"
          className="grid min-w-0 items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-6"
        >
          <aside
            data-slot="library-folder-tree"
            className="hidden min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-2 lg:flex"
          >
            <div className="flex min-w-0 items-center justify-between gap-1 px-1">
              <h2 className="min-w-0 flex-1 font-hand text-sm font-bold text-muted-foreground">
                {copy.library.foldersTitle}
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="size-11 shrink-0"
                aria-label={copy.library.newFolderAria}
                onClick={() => openCreateFolder(validFolderId)}
              >
                <FolderPlusIcon aria-hidden="true" />
              </Button>
            </div>
            <button
              type="button"
              onClick={() => openFolder(null)}
              aria-current={validFolderId === null ? 'page' : undefined}
              className={cn(
                'flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 text-left text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring',
                validFolderId === null
                  ? 'bg-accent font-semibold text-accent-foreground'
                  : 'text-foreground hover:bg-muted',
              )}
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-[0.6rem] bg-muted text-muted-foreground">
                <FolderIcon aria-hidden="true" className="size-4" />
              </span>
              <span className="min-w-0 flex-1 truncate">{copy.library.rootFolder}</span>
              <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[0.68rem] font-semibold text-muted-foreground tabular-nums">
                {docs.length}
              </span>
            </button>
            <nav aria-label={copy.library.folderTreeAria} className="min-w-0">
              <FolderTree
                nodes={folderTree}
                notebooks={notebooks}
                docs={docs}
                activeFolderId={validFolderId}
                onOpen={openFolder}
                onCreateChild={(folder) => openCreateFolder(folder.id)}
                onEdit={openEditFolder}
                onDelete={setFolderToDelete}
              />
            </nav>
          </aside>

          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-2 py-1.5">
              {breadcrumb}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11 shrink-0 px-3"
                onClick={() => openCreateFolder(validFolderId)}
              >
                <FolderPlusIcon data-icon="inline-start" aria-hidden="true" />
                {validFolderId === null
                  ? copy.library.newFolder
                  : copy.library.newSubfolder}
              </Button>
            </div>

            {childFolders.length > 0 ? (
              <section className="flex min-w-0 flex-col gap-2">
                <h3 className="min-w-0 font-hand text-sm font-bold text-muted-foreground">
                  {copy.library.foldersTitle}
                </h3>
                <ul className="grid min-w-0 gap-2.5 sm:grid-cols-2">
                  {childFolders.map((folder) => {
                    const count = folderDocCount(docs, notebooks, folder.id)
                    const subfolders = notebookChildren(notebooks, folder.id).length
                    return (
                      <li
                        key={folder.id}
                        data-slot="stash-folder-tile"
                        className="flex min-w-0 items-center gap-0.5 rounded-xl border border-border bg-card p-1.5 transition-colors hover:border-primary/40"
                      >
                        <button
                          type="button"
                          onClick={() => openFolder(folder.id)}
                          aria-label={copy.library.openFolderAria.replace('{name}', folder.name)}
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

            {currentDocs.length > 0 ? (
              <section className="flex min-w-0 flex-col gap-2">
                {validFolderId === null && childFolders.length > 0 ? (
                  <h3 className="min-w-0 font-hand text-sm font-bold text-muted-foreground">
                    {copy.library.looseInRoot}
                  </h3>
                ) : null}
                {renderDocGroup(currentDocs)}
              </section>
            ) : null}

            {childFolders.length === 0 && currentDocs.length === 0 ? (
              <div
                data-slot="library-folder-empty"
                className="flex min-w-0 flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card/40 px-4 py-8 text-center"
              >
                <span
                  aria-hidden="true"
                  className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground"
                >
                  <FolderOpenIcon className="size-5" />
                </span>
                <p className="min-w-0 font-display text-lg text-foreground wrap-break-word">
                  {copy.library.folderEmptyTitle}
                </p>
                <p className="min-w-0 max-w-sm text-sm text-muted-foreground wrap-break-word">
                  {copy.library.folderEmptyDescription}
                </p>
                <Button
                  type="button"
                  className="min-h-11 px-4"
                  disabled={uploading}
                  onClick={openPicker}
                >
                  <UploadIcon data-icon="inline-start" aria-hidden="true" />
                  {copy.library.upload}
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      )}

      <PreviewSheet
        doc={previewDoc}
        onOpenChange={(open) => {
          if (!open) setPreviewId(null)
        }}
        onChat={(doc) => void handleChat(doc)}
        onQuiz={handleQuiz}
        onDelete={requestDelete}
      />

      <DeleteConfirm
        doc={deleteTarget}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null)
        }}
        onConfirm={() => void confirmDelete()}
        deleting={deleting}
      />

      <NotebookDialog
        open={folderDialog !== null}
        notebook={folderDialog?.notebook ?? null}
        parentId={folderDialog?.parentId ?? null}
        parentName={folderDialogParent?.name ?? null}
        onOpenChange={(open) => {
          if (!open) setFolderDialog(null)
        }}
      />

      <DeleteNotebookDialog
        open={folderToDelete !== null}
        notebook={folderToDelete}
        onOpenChange={(open) => {
          if (!open) setFolderToDelete(null)
        }}
      />

      <QuizLauncher
        ref={quizLauncherRef}
        showTrigger={false}
        threadId={quizDoc?.threadId ?? quizDoc?.id ?? 'library'}
        doc={quizDoc}
        ensureThread={quizDoc ? () => ensureDocThread(quizDoc.id) : undefined}
        onReExplain={
          quizDoc
            ? (text) => {
                void handleDocQuizReExplain(quizDoc.id, text)
              }
            : undefined
        }
        onOpenChange={(open) => {
          if (!open) setQuizDocId(null)
        }}
      />
    </PageShell>
  )
}
