// src/features/study/use-doc-upload.ts, shared Stash document import: pick
// or drop files, extract/chunk/save into the target folder (or loose).
import { useCallback, useState } from 'react'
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

export function useDocUpload(notebookId: string | null) {
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const uploading = uploadProgress !== null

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
            notebookId,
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
    [uploading, notebookId],
  )

  return { uploadProgress, uploadError, uploading, importDocs }
}
