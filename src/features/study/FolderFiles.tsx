// src/features/study/FolderFiles.tsx, Files tab of a folder workspace
// (`/f/:id`): that folder's Stash docs with the shared Stash paper inbox,
// upload chits, preview, chat-about-it, quiz-from-it and delete. Reuses
// StashInbox, DocCard, DocSheets and useDocUpload.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import { nanoid } from 'nanoid'
import { FolderOpenIcon, TriangleAlertIcon } from 'lucide-react'
import { toast } from 'sonner'
import type { AttachmentRef, NiniUIMessage } from '@shared/types'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from '@/components/ui/empty'
import { ItemGroup } from '@/components/ui/item'
import { copy } from '@/copy'
import { db, useLive } from '@/lib/db'
import type { StudyDoc } from '@/lib/db'
import { deleteDoc, getDoc, linkDocToThread } from '@/lib/repos/docs'
import { loadMessages, upsertMessage } from '@/lib/repos/messages'
import { createThread, getThread, updateThread } from '@/lib/repos/threads'
import { useNavigate } from 'react-router'
import { QuizLauncher } from '@/features/quiz/QuizLauncher'
import type { QuizLauncherHandle } from '@/features/quiz/QuizLauncher'
import { useSettings } from '@/stores/settings'
import { DocCard, DocCardSkeleton } from './DocCard'
import { DeleteDocConfirm, DocPreviewSheet } from './DocSheets'
import { StashPaperInbox, StashUploadList } from './StashInbox'
import { useDocUpload } from './use-doc-upload'

const DOC_ACCEPT =
  '.pdf,.docx,.txt,.md,application/pdf,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export type FolderFilesProps = {
  notebookId: string
}

export function FolderFiles({ notebookId }: FolderFilesProps) {
  const navigate = useNavigate()
  const docs = useLive<StudyDoc[] | undefined>(
    async () =>
      (await db.docs.toArray())
        .filter((doc) => doc.notebookId === notebookId)
        .sort((a, b) => b.createdAt - a.createdAt),
    [notebookId],
    undefined,
  )
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [dragActive, setDragActive] = useState(false)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<StudyDoc | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [quizDocId, setQuizDocId] = useState<string | null>(null)
  const quizLauncherRef = useRef<QuizLauncherHandle>(null)
  const { uploadError, uploading, importDocs, uploads, retryUpload, dismissUpload } =
    useDocUpload(notebookId)

  const loading = docs === undefined
  const currentDocs = docs ?? []
  const previewDoc = previewId
    ? (currentDocs.find((doc) => doc.id === previewId) ?? null)
    : null
  const quizDoc = quizDocId
    ? (currentDocs.find((doc) => doc.id === quizDocId) ?? null)
    : null

  useEffect(() => {
    if (quizDocId !== null) quizLauncherRef.current?.openConfig()
  }, [quizDocId])

  const openPicker = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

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

  const handleDragLeave = () => {
    setDragActive(false)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragActive(false)
    const files = event.dataTransfer?.files ? Array.from(event.dataTransfer.files) : []
    if (files.length > 0) void importDocs(files)
  }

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
    setQuizDocId(doc.id)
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

  return (
    <div data-slot="folder-files" className="flex min-w-0 flex-col gap-3">
      <input
        ref={fileInputRef}
        type="file"
        accept={DOC_ACCEPT}
        multiple
        data-slot="folder-files-input"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={handleFileInput}
      />
      <StashPaperInbox
        dragging={dragActive}
        uploading={uploading}
        onPick={openPicker}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      />
      <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
        {copy.folders.filesHint}
      </p>
      <StashUploadList
        items={uploads}
        uploading={uploading}
        onRetry={retryUpload}
        onRemove={dismissUpload}
      />
      {uploadError && uploads.length === 0 ? (
        <p
          role="alert"
          className="flex min-w-0 items-start gap-2 rounded-lg border-2 border-destructive/50 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive wrap-break-word [overflow-wrap:anywhere]"
        >
          <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0">{uploadError}</span>
        </p>
      ) : null}

      {loading ? (
        <div role="status" aria-busy="true" className="flex min-w-0 flex-col gap-2.5">
          <p className="min-w-0 font-hand text-xs leading-snug font-bold text-muted-foreground wrap-break-word">
            {copy.library.folderFilesLoading}
          </p>
          <DocCardSkeleton />
          <DocCardSkeleton />
          <DocCardSkeleton />
        </div>
      ) : currentDocs.length === 0 ? (
        <Empty
          data-slot="folder-files-empty"
          className="border-2 border-dashed border-foreground/25 bg-paper/60 px-4 py-8"
        >
          <EmptyHeader className="max-w-sm min-w-0 gap-2">
            <EmptyMedia
              variant="icon"
              className="size-11 rounded-xl border-2 border-foreground/70 bg-paper text-muted-foreground shadow-ink [&_svg:not([class*='size-'])]:size-5"
            >
              <FolderOpenIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyDescription className="min-w-0 font-hand text-sm leading-relaxed font-bold text-muted-foreground wrap-break-word">
              {copy.folders.noFiles}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <section data-slot="folder-files-group" className="flex min-w-0 flex-col gap-2">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <h2 className="min-w-0 font-hand text-sm font-bold text-muted-foreground">
              {copy.folders.filesGroupTitle}
            </h2>
            <span
              data-slot="folder-files-count"
              className="shrink-0 rounded-full border border-foreground/20 bg-background px-2 py-0.5 font-hand text-xs leading-none font-bold text-muted-foreground tabular-nums"
            >
              {copy.library.docCount.replace('{n}', String(currentDocs.length))}
            </span>
          </div>
          <ItemGroup className="min-w-0 gap-2.5">
            {currentDocs.map((doc) => {
              const unreadable = doc.needsOcr || doc.text.trim().length === 0
              return (
                <DocCard
                  key={doc.id}
                  doc={doc}
                  linkedToChat={doc.threadId !== null}
                  onOpen={(item) => setPreviewId(item.id)}
                  onChat={unreadable ? undefined : (item) => void handleChat(item)}
                  onStartQuiz={unreadable ? undefined : handleQuiz}
                  onDelete={setDeleteTarget}
                />
              )
            })}
          </ItemGroup>
        </section>
      )}

      <DocPreviewSheet
        doc={previewDoc}
        onOpenChange={(open) => {
          if (!open) setPreviewId(null)
        }}
        onChat={(doc) => void handleChat(doc)}
        onQuiz={handleQuiz}
        onDelete={(doc) => {
          setPreviewId(null)
          setDeleteTarget(doc)
        }}
      />
      <DeleteDocConfirm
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
        threadId={quizDoc?.threadId ?? quizDoc?.id ?? 'folder'}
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
    </div>
  )
}
