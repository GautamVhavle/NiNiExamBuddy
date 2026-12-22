// src/features/study/use-doc-upload.ts, shared Stash document import: pick
// or drop files, extract/chunk/save into the target folder (or loose).
// The upload chit list (queued/extracting/saving/saved/failed) is presentation
// state over the existing extraction status; limits, validation and save logic
// stay exactly as before, and the original fields stay exported for FolderFiles.
import { useCallback, useEffect, useRef, useState } from 'react'
import { nanoid } from 'nanoid'
import { LIMITS } from '@shared/limits'
import { copy } from '@/copy'
import type { StudyDoc } from '@/lib/db'
import { saveDoc } from '@/lib/repos/docs'
import { chunkDocument } from './chunk'
import {
  DocExtractError,
  docMaxMb,
  documentKindOf,
  extractDocument,
  yieldToMain,
} from './extract'

export type UploadProgress = { name: string; page?: number; total?: number }

export type UploadItemStatus = 'queued' | 'extracting' | 'saving' | 'saved' | 'failed'

/** One paper chit in the Stash upload list. Presentation over existing status. */
export type UploadItem = {
  id: string
  name: string
  size: number
  status: UploadItemStatus
  page?: number
  total?: number
  error?: string
  /** Saved `StudyDoc` id once the file lands in Stash. */
  docId?: string
}

/** How long a saved chit stays visible before it exits into its group. */
const SAVED_CHIT_MS = 1200

export function useDocUpload(notebookId: string | null) {
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [uploads, setUploads] = useState<UploadItem[]>([])
  const uploading = uploadProgress !== null
  const filesRef = useRef(new Map<string, File>())
  const timersRef = useRef(new Set<number>())

  useEffect(() => {
    const timers = timersRef.current
    const files = filesRef.current
    return () => {
      for (const timer of timers) window.clearTimeout(timer)
      timers.clear()
      files.clear()
    }
  }, [])

  const updateItem = useCallback((id: string, patch: Partial<UploadItem>) => {
    setUploads((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }, [])

  const scheduleRemove = useCallback((id: string) => {
    const timer = window.setTimeout(() => {
      timersRef.current.delete(timer)
      filesRef.current.delete(id)
      setUploads((current) => current.filter((item) => item.id !== id))
    }, SAVED_CHIT_MS)
    timersRef.current.add(timer)
  }, [])

  const processFile = useCallback(
    async (file: File, itemId: string) => {
      const kind = documentKindOf(file)
      if (!kind) {
        const message = copy.library.unsupported
        setUploadError(message)
        updateItem(itemId, { status: 'failed', error: message })
        return
      }
      const maxMb = docMaxMb()
      if (file.size > LIMITS.docMaxBytes) {
        const message = copy.errors.tooBig.replace('{mb}', maxMb)
        setUploadError(message)
        updateItem(itemId, { status: 'failed', error: message })
        return
      }
      const name = file.name.trim() || copy.attachments.fileFallback
      setUploadProgress({ name })
      updateItem(itemId, { name, status: 'extracting' })
      try {
        const extracted = await extractDocument(file, {
          onProgress: ({ page, total }) => {
            setUploadProgress({ name, page, total })
            updateItem(itemId, { status: 'extracting', page, total })
          },
        })
        if (extracted.needsOcr || extracted.text.trim().length === 0) {
          const message = copy.library.scanned
          setUploadError(message)
          updateItem(itemId, {
            status: 'failed',
            error: message,
            page: undefined,
            total: undefined,
          })
          return
        }
        const docId = nanoid()
        const doc: StudyDoc = {
          id: docId,
          notebookId,
          threadId: null,
          origin: 'folder',
          name,
          kind: extracted.kind,
          bytes: file.size,
          text: extracted.text,
          needsOcr: extracted.needsOcr,
          createdAt: Date.now(),
        }
        if (extracted.pages !== undefined) doc.pages = extracted.pages
        const chunks = chunkDocument(doc, extracted.pageTexts)
        updateItem(itemId, { status: 'saving', docId, page: undefined, total: undefined })
        const saved = await saveDoc(doc, chunks)
        if (!saved) {
          const message = copy.library.readFailed
          setUploadError(message)
          updateItem(itemId, { status: 'failed', error: message, docId: undefined })
        } else {
          updateItem(itemId, { status: 'saved', docId })
          filesRef.current.delete(itemId)
          scheduleRemove(itemId)
        }
      } catch (error) {
        const message =
          error instanceof DocExtractError
            ? error.code === 'empty'
              ? copy.library.emptyDoc
              : error.message
            : copy.library.readFailed
        setUploadError(message)
        updateItem(itemId, { status: 'failed', error: message, docId: undefined })
      } finally {
        setUploadProgress(null)
      }
      await yieldToMain()
    },
    [notebookId, scheduleRemove, updateItem],
  )

  const importDocs = useCallback(
    async (files: File[]) => {
      if (files.length === 0 || uploading) return
      setUploadError(null)
      const batch = files.map((file) => {
        const id = nanoid()
        filesRef.current.set(id, file)
        return {
          id,
          name: file.name.trim() || copy.attachments.fileFallback,
          size: file.size,
          status: 'queued' as const,
        }
      })
      setUploads((current) => [...batch, ...current])
      for (let index = 0; index < files.length; index += 1) {
        const file = files[index]
        const item = batch[index]
        if (!file || !item) continue
        await processFile(file, item.id)
      }
    },
    [uploading, processFile],
  )

  /** Re-runs the same import path for a failed chit (limits still apply). */
  const retryUpload = useCallback(
    (id: string) => {
      if (uploading) return
      const file = filesRef.current.get(id)
      if (!file) return
      setUploadError(null)
      updateItem(id, { status: 'queued', error: undefined, page: undefined, total: undefined })
      void processFile(file, id)
    },
    [processFile, updateItem, uploading],
  )

  /** Removes a failed chit from the list (the legacy error string clears too). */
  const dismissUpload = useCallback((id: string) => {
    filesRef.current.delete(id)
    setUploads((current) => current.filter((item) => item.id !== id))
    setUploadError(null)
  }, [])

  return {
    uploadProgress,
    uploadError,
    uploading,
    importDocs,
    uploads,
    retryUpload,
    dismissUpload,
  }
}
