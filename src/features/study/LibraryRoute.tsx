// src/features/study/LibraryRoute.tsx, "Mera Stash" (`/library`,
// docs/design-system.md §7): PageShell + drop zone / upload + docs grouped by
// notebook as shadcn `Item` rows (DocCard). Tap a doc name for the preview
// Sheet with *Is pe chat kar*, *Iska quiz bana* (Task 9.2 seam) and delete
// (confirm, cascades chunks). Loading skeleton, empty and storage-error states.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import { useNavigate } from 'react-router'
import { LoaderCircleIcon, UploadIcon, XIcon } from 'lucide-react'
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
                onClick={() => onChat(doc)}
              >
                {copy.library.chatWithDoc}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 px-3 sm:px-4"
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

type DocGroup = { key: string; notebook: Notebook | null; docs: StudyDoc[] }

function groupDocs(docs: readonly StudyDoc[], notebooks: readonly Notebook[]): DocGroup[] {
  const byNotebook = new Map<string, StudyDoc[]>()
  const loose: StudyDoc[] = []
  const known = new Set(notebooks.map((notebook) => notebook.id))
  for (const doc of docs) {
    if (doc.notebookId && known.has(doc.notebookId)) {
      const list = byNotebook.get(doc.notebookId)
      if (list) list.push(doc)
      else byNotebook.set(doc.notebookId, [doc])
    } else {
      loose.push(doc)
    }
  }
  const groups: DocGroup[] = []
  for (const notebook of notebooks) {
    const list = byNotebook.get(notebook.id)
    if (list && list.length > 0) groups.push({ key: notebook.id, notebook, docs: list })
  }
  if (loose.length > 0) groups.push({ key: 'loose', notebook: null, docs: loose })
  return groups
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
    void listDocs().then(() => {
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
          const docId = nanoid()
          const doc: StudyDoc = {
            id: docId,
            notebookId: null,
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
            error instanceof DocExtractError ? error.message : copy.library.readFailed,
          )
        } finally {
          setUploadProgress(null)
        }
        await yieldToMain()
      }
    },
    [uploading],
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

  const notebookById = new Map(notebooks.map((notebook) => [notebook.id, notebook]))
  const groups = groupDocs(docs, notebooks)
  const notebookGroups = groups.filter(
    (group): group is DocGroup & { notebook: Notebook } => group.notebook !== null,
  )
  const looseGroup = groups.find((group) => group.notebook === null) ?? null
  const renderDocGroup = (list: readonly StudyDoc[]) => (
    <ItemGroup className="min-w-0 gap-2.5">
      {list.map((doc) => (
        <DocCard
          key={doc.id}
          doc={doc}
          notebook={doc.notebookId ? (notebookById.get(doc.notebookId) ?? null) : null}
          linkedToChat={doc.threadId !== null}
          onOpen={(item) => setPreviewId(item.id)}
          onChat={(item) => void handleChat(item)}
          onStartQuiz={handleQuiz}
          onDelete={requestDelete}
        />
      ))}
    </ItemGroup>
  )
  const storageBlocked = health === 'unavailable' && docs.length === 0
  const showEmpty = loaded && !storageBlocked && docs.length === 0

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

  return (
    <PageShell
      title={copy.nav.library}
      back={<SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />}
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
        <div className="flex min-w-0 flex-col gap-6">
          {notebookGroups.length > 0 ? (
            <section data-slot="library-folders" className="flex min-w-0 flex-col gap-3">
              <p className="font-hand text-sm font-bold text-muted-foreground">
                {copy.library.groupEyebrow}
              </p>
              <div className="flex min-w-0 flex-col gap-5">
                {notebookGroups.map((group) => (
                  <section
                    key={group.key}
                    data-slot="library-group"
                    className="flex min-w-0 flex-col gap-2.5"
                  >
                    <h2 className="flex min-w-0 items-center gap-2 font-sans text-lg font-semibold tracking-tight text-foreground">
                      <NotebookIcon
                        icon={group.notebook.icon}
                        emoji={group.notebook.emoji}
                        colorIndex={group.notebook.colorIndex}
                        size="md"
                      />
                      <span className="min-w-0 truncate">{group.notebook.name}</span>
                    </h2>
                    {renderDocGroup(group.docs)}
                  </section>
                ))}
              </div>
            </section>
          ) : null}
          {looseGroup ? (
            <section
              data-slot="library-loose"
              className="flex min-w-0 flex-col gap-2.5"
            >
              <h2 className="min-w-0 font-sans text-lg font-semibold tracking-tight text-foreground wrap-break-word">
                {copy.library.looseGroup}
              </h2>
              {renderDocGroup(looseGroup.docs)}
            </section>
          ) : null}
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
