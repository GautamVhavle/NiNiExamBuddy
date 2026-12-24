// src/features/chat/Composer.tsx, Prompt Input + Model Selector slots
// (docs/ai-elements.md §4.5): InputGroup with a PromptInputTextarea that
// autosizes up to 40dvh, attach DropdownMenu (Photo khinch / Gallery se,
// Document, Stash se), real PersonaPicker + TierPicker slots on desktop and
// the combined character/level chip on phones via `mobilePickerSlot`, rotating
// placeholder and a send ↔ stop primary button. Pending photos compress client-side;
// documents extract in the browser (progress + scanned → photos CTA) and save
// as StudyDoc + DocChunk rows scoped to the thread/notebook.
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type {
  ChangeEvent,
  FormEvent,
  KeyboardEvent as ReactKeyboardEvent,
  ReactNode,
  Ref,
} from 'react'
import type { ChatStatus, FileUIPart } from 'ai'
import { nanoid } from 'nanoid'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpIcon, FolderIcon, PlusIcon, SquareIcon, WrenchIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import { LIMITS } from '@shared/limits'
import type { AttachmentRef } from '@shared/types'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { copy } from '@/copy'
import { useAfterPaint } from '@/hooks/use-after-paint'
import { MicButton } from '@/features/mic/MicButton'
import { useMic } from '@/features/mic/micStore'
import { chunkDocument } from '@/features/study/chunk'
import {
  DocExtractError,
  docMaxMb,
  extractDocument,
  isDocumentFile,
  renderPdfPagesAsImages,
} from '@/features/study/extract'
import { compressImage, ImageAttachError, isImageFile } from '@/features/study/image'
import { duration, ease, presets, useMotionPrefs } from '@/lib/motion'
import { notebookAccent, notebookTint } from '@/lib/notebook-style'
import type { NotebookColorIndex } from '@/lib/notebook-style'

// "Stash se" picker pulls DocCard/DocPreview + Markdown, load it on first open.
const StashPicker = lazy(() =>
  import('@/features/study/StashPicker').then((module) => ({ default: module.StashPicker })),
)
// Attach menu (Base UI menu) and the disabled-send hint tooltip load after the
// first chat paint so neither sits on the critical path.
const AttachMenu = lazy(() =>
  import('./AttachMenu').then((module) => ({ default: module.AttachMenu })),
)
const ToolsMenu = lazy(() =>
  import('./ToolsMenu').then((module) => ({ default: module.ToolsMenu })),
)
const HintTooltip = lazy(() =>
  import('@/components/ui/hint-tooltip').then((module) => ({
    default: module.HintTooltip,
  })),
)
import type { AttachKey } from './AttachMenu'
import { deleteDoc, saveDoc } from '@/lib/repos/docs'
import type { StudyDoc } from '@/lib/repos/docs'
import { useSettings } from '@/stores/settings'
import {
  AttachmentChips,
  attachmentsToDocRefs,
  attachmentsToFileParts,
  countActiveAttachments,
} from './AttachmentChips'
import type {
  AttachmentDraft,
  DocumentAttachmentDraft,
  ImageAttachmentDraft,
} from './AttachmentChips'

const MAX_TEXTAREA_VH = 0.4
const COUNTER_THRESHOLD = Math.ceil(LIMITS.userTextChars * 0.8)
const NUMBER_FORMAT = new Intl.NumberFormat('en-IN')
const DOC_ACCEPT =
  '.pdf,.docx,.txt,.md,application/pdf,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const SCAN_RENDER_PAGES = LIMITS.imagesPerMessage

// The stock InputGroup washes the whole card out whenever any descendant is
// disabled (e.g. the empty send button); the composer keeps its paper surface
// and lets only the disabled textarea and controls dim.
const COMPOSER_CARD_SURFACE =
  'bg-card dark:bg-card has-disabled:[&:not(:has([popover]_:disabled))]:bg-card has-disabled:[&:not(:has([popover]_:disabled))]:opacity-100 dark:has-disabled:[&:not(:has([popover]_:disabled))]:bg-card'
// Focus ring + soft lift share the motion tokens (duration.fast, ease.out);
// reduced motion keeps the ring and drops the translate transition.
const COMPOSER_CARD_FOCUS =
  'duration-150 ease-out focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/45 focus-within:shadow-soft'
const COMPOSER_CARD_TRANSITION =
  'transition-[border-color,box-shadow]'
const COMPOSER_CARD_LIFT =
  'transition-[border-color,box-shadow,translate] focus-within:-translate-y-0.5'

const COARSE_POINTER_QUERY = '(pointer: coarse), (hover: none)'

function subscribeTouchPrimary(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {}
  }
  const media = window.matchMedia(COARSE_POINTER_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

function getTouchPrimarySnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia(COARSE_POINTER_QUERY).matches
}

/** `(pointer: coarse)` / `(hover: none)`, Enter adds a newline on touch, never sends. */
function useTouchPrimary(): boolean {
  return useSyncExternalStore(subscribeTouchPrimary, getTouchPrimarySnapshot, () => false)
}

function resizeTextarea(element: HTMLTextAreaElement | null): void {
  if (!element || typeof window === 'undefined') return
  element.style.height = 'auto'
  // Cap growth at 40% of the visible viewport, not the layout viewport: with the
  // software keyboard open (iOS visualViewport shrinks while innerHeight stays),
  // the composer must not swallow the few rows still visible above the keyboard.
  const viewport = window.visualViewport
  const viewportHeight =
    viewport && Math.abs(viewport.scale - 1) < 0.01 ? viewport.height : window.innerHeight
  const max = Math.max(88, Math.round(viewportHeight * MAX_TEXTAREA_VH))
  const next = Math.min(element.scrollHeight, max)
  element.style.height = `${next}px`
  element.style.overflowY = element.scrollHeight > max ? 'auto' : 'hidden'
}


export type ComposerHandle = {
  /** Adds picked / pasted / dropped files to the pending attachment queue. */
  addFiles: (files: Iterable<File>) => void
}

export type ComposerProps = {
  onSend: (text: string, files: FileUIPart[], docs?: AttachmentRef[]) => void | Promise<void>
  /** Selected character name for the `Ask {name}` placeholder. */
  personaName: string
  status: ChatStatus
  onStop: () => void
  /** Notebook scope for study docs saved from this composer (`null` = loose chat). */
  notebookId?: string | null
  /** Draft chat started from a folder (`/chat?folder=<id>`): removable chip. */
  folderChip?: {
    name: string
    colorIndex: NotebookColorIndex
    onRemove: () => void
  } | null
  /** True while a turn is starting (e.g. creating the thread before the first stream). */
  submitting?: boolean
  /** Reason shown above the field; disables typing, attach and send. */
  disabledReason?: string
  /** Desktop Model Selector menu 1 (character). Hidden on phones. */
  personaSlot?: ReactNode
  /** Desktop Model Selector menu 2 (level). Hidden on phones. */
  tierSlot?: ReactNode
  /** Phone-only collapsed picker chip ("🦉 NiNi · M" with both radio groups). */
  mobilePickerSlot?: ReactNode
  /** Stable key for the rotating placeholder (usually the thread id). */
  threadId?: string
  /** Prefill for the Edit action; pair with `prefillKey` to re-apply the same text. */
  initialText?: string
  prefillKey?: string | number
  className?: string
  /** Chat tools menu: opens the chat-specific quiz setup. */
  onOpenQuiz?: () => void
  /** Chat tools menu: studio generators using the current chat context. */
  onOpenGame?: () => void
  onOpenCheatSheet?: () => void
  onOpenVisual?: () => void
  onOpenFlashcard?: () => void
  /** Lets the chat screen push pasted / dropped files into the same queue. */
  ref?: Ref<ComposerHandle>
}

export function Composer({
  onSend,
  personaName,
  status,
  onStop,
  notebookId = null,
  folderChip = null,
  submitting = false,
  disabledReason,
  personaSlot,
  tierSlot,
  mobilePickerSlot,
  threadId,
  initialText,
  prefillKey,
  onOpenQuiz,
  onOpenGame,
  onOpenCheatSheet,
  onOpenVisual,
  onOpenFlashcard,
  className,
  ref,
}: ComposerProps) {
  const { reduced } = useMotionPrefs()
  const afterPaint = useAfterPaint()
  const enterToSend = useSettings((state) => state.enterToSend)
  const copyTone = useSettings((state) => state.copyTone)
  const touchPrimary = useTouchPrimary()
  const micStatus = useMic((state) => state.micStatus)
  const micFinals = useMic((state) => state.finals)
  const micPartial = useMic((state) => state.partial)
  const micBusy = micStatus !== 'idle'

  const initialToken = initialText !== undefined ? (prefillKey ?? initialText) : undefined
  const hasTools = Boolean(
    onOpenQuiz || onOpenGame || onOpenCheatSheet || onOpenVisual || onOpenFlashcard,
  )
  const [text, setText] = useState(initialText ?? '')
  const [focused, setFocused] = useState(false)
  const [attachments, setAttachments] = useState<AttachmentDraft[]>([])
  const [attachNotice, setAttachNotice] = useState<string | null>(null)
  const [submitPending, setSubmitPending] = useState(false)
  const [stashOpen, setStashOpen] = useState(false)
  const [stashLoaded, setStashLoaded] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const textRef = useRef(text)
  const dictationBaseRef = useRef('')
  const dictationAppliedRef = useRef('')
  const dictationActiveRef = useRef(false)
  const photoInputRef = useRef<HTMLInputElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)
  const documentInputRef = useRef<HTMLInputElement>(null)
  const attachmentsRef = useRef<AttachmentDraft[]>([])
  const previewUrlsRef = useRef<Map<string, string>>(new Map())
  const docControllersRef = useRef<Map<string, AbortController>>(new Map())
  const mountedRef = useRef(true)
  const lastPrefillRef = useRef<string | number | undefined>(initialToken)
  const submitLockRef = useRef(false)
  const baseId = useId()
  const overLimitHintId = `${baseId}-limit`
  const disabledHintId = `${baseId}-disabled`

  const disabled = Boolean(disabledReason)
  const showPadhaiHint =
    copyTone !== 'seedha' && text.trim().toLowerCase() === 'padhai nahi hogi'
  // `active` drives the send ↔ stop morph; `pending` also covers thread
  // creation before useChat flips status to `submitted`.
  const active = status === 'submitted' || status === 'streaming'
  const pending = submitting || submitPending
  const limit = LIMITS.userTextChars
  const length = text.length
  const overLimit = length > limit
  const showCounter = length >= COUNTER_THRESHOLD
  const readyFiles = attachmentsToFileParts(attachments)
  const readyDocs = attachmentsToDocRefs(attachments)
  const processing = attachments.some(
    (attachment) =>
      attachment.status === 'processing' ||
      (attachment.kind === 'document' && attachment.converting === true),
  )
  const hasSendable = text.trim().length > 0 || readyFiles.length > 0 || readyDocs.length > 0
  const canSend = !disabled && !overLimit && !pending && !processing && !micBusy && hasSendable
  // Send button states: stop while streaming, spinner while the turn/thread is
  // being prepared, send otherwise. Clicking stop wins if both overlap.
  const sendState = active ? 'stop' : pending ? 'pending' : 'send'
  // Desktop-only shortcut hint: empty + focused on a fine pointer. Touch keeps
  // Enter = newline (`handleKeyDown`), so the hint never shows there.
  const showEnterHint =
    focused && !touchPrimary && text.length === 0 && !disabled && !active && !pending
  const enterHint = enterToSend
    ? [copy.composer.hints.enterSend, copy.composer.hints.shiftEnter]
    : [copy.composer.hints.enterNewline, copy.composer.hints.buttonSend]
  const folderChipText = folderChip
    ? copy.folders.composerChip.replace('{folder}', folderChip.name)
    : null
  const overLimitText = copy.composer.overLimit.replace('{max}', NUMBER_FORMAT.format(limit))
  const counterText = `${NUMBER_FORMAT.format(length)} / ${NUMBER_FORMAT.format(limit)}`

  const resize = useCallback(() => {
    resizeTextarea(textareaRef.current)
  }, [])

  useLayoutEffect(() => {
    resize()
  }, [text, resize])

  useEffect(() => {
    const onResize = () => resize()
    window.addEventListener('resize', onResize)
    const viewport = window.visualViewport
    viewport?.addEventListener('resize', onResize)
    const element = textareaRef.current
    let observer: ResizeObserver | undefined
    if (element && typeof ResizeObserver !== 'undefined') {
      let lastWidth = element.clientWidth
      observer = new ResizeObserver(() => {
        if (element.clientWidth === lastWidth) return
        lastWidth = element.clientWidth
        resize()
      })
      observer.observe(element)
    }
    return () => {
      window.removeEventListener('resize', onResize)
      viewport?.removeEventListener('resize', onResize)
      observer?.disconnect()
    }
  }, [resize])

  useEffect(() => {
    if (initialText === undefined) return
    const token = prefillKey ?? initialText
    if (lastPrefillRef.current === token) return
    lastPrefillRef.current = token
    setText(initialText)
    window.requestAnimationFrame(() => {
      const element = textareaRef.current
      if (!element) return
      element.focus()
      const end = element.value.length
      element.setSelectionRange(end, end)
      resizeTextarea(element)
    })
  }, [initialText, prefillKey])

  useEffect(() => {
    textRef.current = text
  }, [text])

  // Dictation replaces only the transcript suffix while keeping the base draft.
  useEffect(() => {
    const active = micStatus === 'listening' || micStatus === 'stopping'
    const wasActive = dictationActiveRef.current
    dictationActiveRef.current = active
    if (!active) return
    if (!wasActive) {
      dictationBaseRef.current = textRef.current
      dictationAppliedRef.current = textRef.current
    }
    const spoken = [...micFinals, micPartial]
      .map((part) => part.trim())
      .filter((part) => part.length > 0)
      .join(' ')
    const base = dictationBaseRef.current
    const next =
      spoken.length === 0
        ? base
        : base.length === 0
          ? spoken
          : `${base}${/\s$/.test(base) ? '' : ' '}${spoken}`
    if (next === dictationAppliedRef.current) return
    dictationAppliedRef.current = next
    setText(next)
    window.requestAnimationFrame(() => resizeTextarea(textareaRef.current))
  }, [micFinals, micPartial, micStatus])

  const commitAttachments = useCallback(
    (updater: (current: AttachmentDraft[]) => AttachmentDraft[]) => {
      const next = updater(attachmentsRef.current)
      attachmentsRef.current = next
      setAttachments(next)
    },
    [],
  )

  const releasePreview = useCallback((id: string) => {
    const url = previewUrlsRef.current.get(id)
    if (!url) return
    URL.revokeObjectURL(url)
    previewUrlsRef.current.delete(id)
  }, [])

  const clearAttachments = useCallback(() => {
    for (const controller of docControllersRef.current.values()) controller.abort()
    docControllersRef.current.clear()
    for (const url of previewUrlsRef.current.values()) URL.revokeObjectURL(url)
    previewUrlsRef.current.clear()
    commitAttachments(() => [])
  }, [commitAttachments])

  useEffect(() => {
    mountedRef.current = true
    const previews = previewUrlsRef.current
    const controllers = docControllersRef.current
    return () => {
      mountedRef.current = false
      for (const controller of controllers.values()) controller.abort()
      controllers.clear()
      for (const url of previews.values()) URL.revokeObjectURL(url)
      previews.clear()
    }
  }, [])

  const removeAttachment = useCallback(
    (id: string) => {
      const target = attachmentsRef.current.find((attachment) => attachment.id === id)
      if (target?.kind === 'document') {
        docControllersRef.current.get(id)?.abort()
        docControllersRef.current.delete(id)
        // The doc was saved on attach; removing an unsent chip frees the row 
        // unless it was picked from Stash, which must stay in the library.
        if (target.docId && !target.fromStash) void deleteDoc(target.docId)
      }
      releasePreview(id)
      commitAttachments((current) => current.filter((attachment) => attachment.id !== id))
      setAttachNotice(null)
    },
    [commitAttachments, releasePreview],
  )

  const startCompression = useCallback(
    (file: File, draft: ImageAttachmentDraft) => {
      void compressImage(file, {
        onProgress: (percent) => {
          if (!mountedRef.current) return
          const rounded = Math.max(0, Math.min(100, Math.round(percent)))
          commitAttachments((current) =>
            current.map((attachment) =>
              attachment.id === draft.id &&
              attachment.kind === 'image' &&
              attachment.status === 'processing'
                ? { ...attachment, progress: rounded }
                : attachment,
            ),
          )
        },
      })
        .then((compressed) => {
          if (!mountedRef.current) return
          releasePreview(draft.id)
          commitAttachments((current) =>
            current.map((attachment) =>
              attachment.id === draft.id && attachment.kind === 'image'
                ? {
                    ...attachment,
                    status: 'ready',
                    name: compressed.name,
                    dataUrl: compressed.dataUrl,
                    mediaType: compressed.mediaType,
                    bytes: compressed.bytes,
                    previewUrl: undefined,
                    progress: 100,
                    error: undefined,
                  }
                : attachment,
            ),
          )
        })
        .catch((error: unknown) => {
          if (!mountedRef.current) return
          releasePreview(draft.id)
          const message =
            error instanceof ImageAttachError ? error.message : copy.errors.imageUnreadable
          commitAttachments((current) =>
            current.map((attachment) =>
              attachment.id === draft.id && attachment.kind === 'image'
                ? {
                    ...attachment,
                    status: 'error',
                    previewUrl: undefined,
                    progress: undefined,
                    error: message,
                  }
                : attachment,
            ),
          )
        })
    },
    [commitAttachments, releasePreview],
  )

  const startDocExtraction = useCallback(
    (file: File, draft: DocumentAttachmentDraft) => {
      const controller = new AbortController()
      docControllersRef.current.set(draft.id, controller)
      const name = file.name.trim() || copy.attachments.fileFallback
      void (async () => {
        try {
          const extracted = await extractDocument(file, {
            signal: controller.signal,
            onProgress: ({ page, total }) => {
              if (!mountedRef.current || controller.signal.aborted) return
              commitAttachments((current) =>
                current.map((attachment) =>
                  attachment.id === draft.id &&
                  attachment.kind === 'document' &&
                  attachment.status === 'processing'
                    ? { ...attachment, progress: { page, total } }
                    : attachment,
                ),
              )
            },
          })
          if (!mountedRef.current || controller.signal.aborted) return
          // Chip was removed while extracting: do not save an orphan doc.
          if (!attachmentsRef.current.some((attachment) => attachment.id === draft.id)) return

          // A doc attached in this composer belongs to this chat from the
          // moment it is saved: `threadId` is the active id (a draft id until
          // the first send creates the thread row, then the same id) and
          // `origin: 'chat'` keeps it out of the folder's shared doc scope.
          const linkedThreadId = threadId ?? null
          const docId = nanoid()
          const doc: StudyDoc = {
            id: docId,
            notebookId,
            threadId: linkedThreadId,
            origin: 'chat',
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
          if (!saved) {
            if (!mountedRef.current || controller.signal.aborted) return
            commitAttachments((current) =>
              current.map((attachment) =>
                attachment.id === draft.id && attachment.kind === 'document'
                  ? {
                      ...attachment,
                      status: 'error',
                      progress: undefined,
                      file: undefined,
                      error: copy.attachments.errors.saveFailed,
                    }
                  : attachment,
              ),
            )
            return
          }
          // Removed or unmounted while saveDoc was in flight: clean the row up.
          if (
            !mountedRef.current ||
            controller.signal.aborted ||
            !attachmentsRef.current.some((attachment) => attachment.id === draft.id)
          ) {
            void deleteDoc(docId)
            return
          }

          commitAttachments((current) =>
            current.map((attachment) =>
              attachment.id === draft.id && attachment.kind === 'document'
                ? {
                    ...attachment,
                    name,
                    docKind: extracted.kind,
                    status: extracted.needsOcr ? 'needsOcr' : 'ready',
                    pages: extracted.pages,
                    truncated: extracted.truncated,
                    docId,
                    progress: undefined,
                    file: extracted.needsOcr ? file : undefined,
                    error: undefined,
                  }
                : attachment,
            ),
          )
        } catch (error) {
          if (!mountedRef.current || controller.signal.aborted) return
          const message =
            error instanceof DocExtractError
              ? error.message
              : copy.attachments.errors.unreadable
          commitAttachments((current) =>
            current.map((attachment) =>
              attachment.id === draft.id && attachment.kind === 'document'
                ? {
                    ...attachment,
                    status: 'error',
                    progress: undefined,
                    file: undefined,
                    error: message,
                  }
                : attachment,
            ),
          )
        } finally {
          docControllersRef.current.delete(draft.id)
        }
      })()
    },
    [commitAttachments, notebookId, threadId],
  )

  const addImageFiles = useCallback(
    (images: File[]): boolean => {
      if (images.length === 0) return false
      const activeCount = countActiveAttachments(attachmentsRef.current)
      const slots = Math.max(0, LIMITS.imagesPerMessage - activeCount)
      const accepted = images.slice(0, slots)
      const overflow = images.length > accepted.length
      if (accepted.length === 0) return overflow

      const drafts = accepted.map((file): ImageAttachmentDraft => {
        const id = nanoid()
        const heicLike = /\.(heic|heif)$/i.test(file.name) || /heic|heif/i.test(file.type)
        let previewUrl: string | undefined
        if (!heicLike) {
          try {
            previewUrl = URL.createObjectURL(file)
          } catch {
            previewUrl = undefined
          }
        }
        if (previewUrl) previewUrlsRef.current.set(id, previewUrl)
        return {
          id,
          kind: 'image',
          name: file.name.trim() || copy.attachments.defaultImageName,
          status: 'processing',
          previewUrl,
          progress: 0,
        }
      })

      commitAttachments((current) => [...current, ...drafts])
      accepted.forEach((file, index) => {
        const draft = drafts[index]
        if (draft) startCompression(file, draft)
      })
      return overflow
    },
    [commitAttachments, startCompression],
  )

  const addDocumentFiles = useCallback(
    (docs: File[]) => {
      if (docs.length === 0) return
      const maxMb = docMaxMb()
      const drafts = docs.map((file): DocumentAttachmentDraft => {
        const id = nanoid()
        const name = file.name.trim() || copy.attachments.fileFallback
        if (file.size > LIMITS.docMaxBytes) {
          return {
            id,
            kind: 'document',
            name,
            status: 'error',
            bytes: file.size,
            error: copy.errors.tooBig.replace('{mb}', maxMb),
          }
        }
        return {
          id,
          kind: 'document',
          name,
          status: 'processing',
          bytes: file.size,
          file,
        }
      })
      commitAttachments((current) => [...current, ...drafts])
      drafts.forEach((draft, index) => {
        const file = docs[index]
        if (file && draft.status === 'processing') startDocExtraction(file, draft)
      })
    },
    [commitAttachments, startDocExtraction],
  )

  const convertScanned = useCallback(
    async (attachment: DocumentAttachmentDraft) => {
      const file = attachment.file
      if (!file || attachment.converting) return
      const maxPhotos = LIMITS.imagesPerMessage
      if (countActiveAttachments(attachmentsRef.current) >= maxPhotos) {
        setAttachNotice(copy.attachments.scanNeedsRoom.replace('{max}', String(maxPhotos)))
        return
      }
      commitAttachments((current) =>
        current.map((item) =>
          item.id === attachment.id && item.kind === 'document'
            ? { ...item, converting: true }
            : item,
        ),
      )
      try {
        const pages = await renderPdfPagesAsImages(file, SCAN_RENDER_PAGES)
        if (!mountedRef.current) return
        if (pages.length === 0) {
          throw new DocExtractError('unreadable', copy.attachments.errors.scanRender)
        }
        // Never replace the scanned chip with a partial set of pages: if all
        // rendered pages do not fit, keep the chip so nothing is lost.
        const slots = maxPhotos - countActiveAttachments(attachmentsRef.current)
        if (slots < pages.length) {
          commitAttachments((current) =>
            current.map((item) =>
              item.id === attachment.id && item.kind === 'document'
                ? { ...item, converting: false }
                : item,
            ),
          )
          setAttachNotice(copy.attachments.scanNeedsRoom.replace('{max}', String(maxPhotos)))
          return
        }
        addImageFiles(pages)
        setAttachNotice(null)
        // Replace the scanned doc chip with its rendered page photos; the
        // saved StudyDoc (needsOcr: true) stays scoped to this thread.
        commitAttachments((current) => current.filter((item) => item.id !== attachment.id))
      } catch (error) {
        if (!mountedRef.current) return
        const message =
          error instanceof DocExtractError ? error.message : copy.attachments.errors.scanRender
        commitAttachments((current) =>
          current.map((item) =>
            item.id === attachment.id && item.kind === 'document'
              ? { ...item, converting: false }
              : item,
          ),
        )
        setAttachNotice(message)
      }
    },
    [addImageFiles, commitAttachments],
  )

  const addFiles = useCallback(
    (incoming: Iterable<File>) => {
      const files = Array.from(incoming)
      if (files.length === 0) return

      const images: File[] = []
      const docs: File[] = []
      let rejected = 0
      for (const file of files) {
        if (isImageFile(file)) images.push(file)
        else if (isDocumentFile(file)) docs.push(file)
        else rejected += 1
      }

      if (docs.length > 0) addDocumentFiles(docs)

      let overflow = false
      if (images.length > 0) overflow = addImageFiles(images)
      const maxNotice = copy.attachments.maxNotice.replace(
        '{max}',
        String(LIMITS.imagesPerMessage),
      )

      if (overflow) setAttachNotice(maxNotice)
      else if (rejected > 0) setAttachNotice(copy.errors.unsupportedFile)
      else if (images.length > 0 || docs.length > 0) setAttachNotice(null)
    },
    [addDocumentFiles, addImageFiles],
  )

  useImperativeHandle(ref, () => ({ addFiles }), [addFiles])

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files
    if (selected && selected.length > 0) addFiles(selected)
    event.target.value = ''
  }

  const triggerAttach = (key: AttachKey) => {
    if (key === 'photo') photoInputRef.current?.click()
    else if (key === 'gallery') galleryInputRef.current?.click()
    else if (key === 'document') documentInputRef.current?.click()
    else {
      setStashLoaded(true)
      setStashOpen(true)
    }
  }

  const handleStashPicked = useCallback(
    (docs: StudyDoc[]) => {
      if (docs.length === 0) return
      const drafts: DocumentAttachmentDraft[] = docs.map((doc) => {
        const draft: DocumentAttachmentDraft = {
          id: nanoid(),
          kind: 'document',
          name: doc.name,
          status: 'ready',
          docKind: doc.kind,
          bytes: doc.bytes,
          docId: doc.id,
          fromStash: true,
        }
        if (typeof doc.pages === 'number') draft.pages = doc.pages
        return draft
      })
      commitAttachments((current) => {
        const existing = new Set(
          current
            .filter((item): item is DocumentAttachmentDraft => item.kind === 'document')
            .map((item) => item.docId)
            .filter((id): id is string => typeof id === 'string'),
        )
        return [...current, ...drafts.filter((draft) => !draft.docId || !existing.has(draft.docId))]
      })
      setAttachNotice(null)
    },
    [commitAttachments],
  )

  const attachedDocIds = attachments
    .filter((item): item is DocumentAttachmentDraft => item.kind === 'document')
    .map((item) => item.docId)
    .filter((id): id is string => typeof id === 'string')

  const submit = async () => {
    if (submitLockRef.current || active || disabled || pending || overLimit || processing || micBusy) return
    const trimmed = text.trim()
    const outgoing = attachmentsToFileParts(attachmentsRef.current)
    const docs = attachmentsToDocRefs(attachmentsRef.current)
    const outgoingText =
      !trimmed && outgoing.length === 0 && docs.length > 0 ? copy.attachments.docOnlyPrompt : trimmed
    if (!outgoingText && outgoing.length === 0) return
    submitLockRef.current = true
    setSubmitPending(true)
    try {
      await onSend(outgoingText, outgoing, docs.length > 0 ? docs : undefined)
      setText('')
      clearAttachments()
      setAttachNotice(null)
    } catch {
      // Keep the draft: nothing the learner typed should vanish on a failed send.
    } finally {
      submitLockRef.current = false
      setSubmitPending(false)
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void submit()
  }

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) return
    if (event.nativeEvent.isComposing) return
    // Touch keyboards: Enter is a newline, the send button sends.
    if (touchPrimary || !enterToSend) return
    event.preventDefault()
    void submit()
  }

  const placeholder = copy.composer.placeholders.ask.replace('{name}', personaName)

  const describedBy =
    [overLimit ? overLimitHintId : null, disabled ? disabledHintId : null]
      .filter((value): value is string => value !== null)
      .join(' ') || undefined

  const processingDoc = attachments.some(
    (attachment) =>
      attachment.kind === 'document' &&
      (attachment.status === 'processing' || attachment.converting === true),
  )
  const sendHint = disabledReason
    ? disabledReason
    : overLimit
      ? overLimitText
      : processing
        ? processingDoc
          ? copy.attachments.extractingHint
          : copy.attachments.processingHint
        : micBusy
          ? copy.mic.listeningHover
          : copy.easterEggs.emptyMessage

  const sendButton = (
    <InputGroupButton
      type={active ? 'button' : 'submit'}
      size="icon-sm"
      variant="default"
      className={cn(
        'size-11 shrink-0 rounded-full p-0',
        !reduced &&
          'transition-[color,background-color,border-color,box-shadow,transform,translate,scale,opacity] active:scale-[0.94]',
      )}
      data-send-state={sendState}
      aria-label={active ? copy.chat.stop : copy.chat.send}
      aria-busy={pending && !active ? true : undefined}
      disabled={!active && !canSend}
      onClick={active ? onStop : undefined}
    >
      {/* Haptic tap is owned by MessageList when the new user turn mounts. */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={sendState}
          className="inline-flex size-4 items-center justify-center"
          variants={presets.pop}
          initial={reduced ? false : 'hidden'}
          animate="visible"
          exit="exit"
        >
          {active ? (
            <SquareIcon aria-hidden="true" className="size-4 fill-current" />
          ) : pending ? (
            <Spinner
              aria-hidden="true"
              className="size-4 motion-reduce:animate-none"
            />
          ) : (
            <ArrowUpIcon aria-hidden="true" className="size-4" />
          )}
        </motion.span>
      </AnimatePresence>
    </InputGroupButton>
  )

  return (
    <>
      <form
        data-slot="composer"
      data-status={status}
      data-submitting={pending && !active ? 'true' : undefined}
      aria-busy={pending && !active ? true : undefined}
      onSubmit={handleSubmit}
      className={cn('flex min-w-0 flex-col gap-1.5', className)}
    >
      {disabledReason ? (
        <p
          id={disabledHintId}
          role="status"
          className="min-w-0 px-1 font-hand text-xs font-bold text-muted-foreground wrap-break-word [overflow-wrap:anywhere]"
        >
          {disabledReason}
        </p>
      ) : null}

      {attachNotice ? (
        <p
          data-slot="attach-notice"
          role="status"
          className="min-w-0 px-1 font-hand text-xs font-bold text-muted-foreground wrap-break-word [overflow-wrap:anywhere]"
        >
          {attachNotice}
        </p>
      ) : null}

      <AnimatePresence initial={false}>
        {showPadhaiHint ? (
          <motion.p
            key="padhai-nahi-hogi"
            data-slot="padhai-hint"
            role="status"
            variants={reduced ? undefined : presets.enterUp}
            initial={reduced ? { opacity: 0 } : 'hidden'}
            animate={reduced ? { opacity: 1 } : 'visible'}
            exit={{ opacity: 0, transition: { duration: duration.fast, ease: ease.out } }}
            transition={reduced ? { duration: duration.fast, ease: ease.out } : undefined}
            className="min-w-0 rounded-[4px] border border-foreground/30 bg-sticky px-2.5 py-1 font-hand text-xs leading-snug font-bold text-foreground shadow-ink wrap-break-word [overflow-wrap:anywhere]"
          >
            {copy.easterEggs.padhaiNahiHogi}
          </motion.p>
        ) : null}
      </AnimatePresence>

      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-slot="photo-input"
        onChange={handleFileInput}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-slot="gallery-input"
        onChange={handleFileInput}
      />
      <input
        ref={documentInputRef}
        type="file"
        accept={DOC_ACCEPT}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-slot="document-input"
        onChange={handleFileInput}
      />

      <InputGroup
        className={cn(
          COMPOSER_CARD_SURFACE,
          COMPOSER_CARD_FOCUS,
          reduced ? COMPOSER_CARD_TRANSITION : COMPOSER_CARD_LIFT,
        )}
      >
        {folderChip ? (
          <InputGroupAddon align="block-start" className="border-b">
            <AnimatePresence initial={false}>
              <motion.span
                data-slot="composer-folder-chip"
                title={folderChipText ?? undefined}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: duration.fast, ease: ease.out }}
                className="inline-flex min-h-11 max-w-full min-w-0 items-center gap-1.5 rounded-full pr-1 pl-2 text-xs font-medium text-foreground md:pointer-fine:min-h-9"
                style={{ backgroundColor: notebookTint(folderChip.colorIndex, 18) }}
              >
                <FolderIcon
                  aria-hidden="true"
                  className="size-3.5 shrink-0"
                  style={{ color: notebookAccent(folderChip.colorIndex) }}
                />
                <span className="min-w-0 truncate">{folderChipText}</span>
                <button
                  type="button"
                  aria-label={copy.folders.composerChipRemove}
                  title={copy.folders.composerChipRemove}
                  onClick={folderChip.onRemove}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-background/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:pointer-fine:size-6"
                >
                  <XIcon aria-hidden="true" className="size-3.5" />
                </button>
              </motion.span>
            </AnimatePresence>
          </InputGroupAddon>
        ) : null}
        {attachments.length > 0 ? (
          <InputGroupAddon align="block-start" className="flex-wrap gap-2 border-b">
            <AttachmentChips
              attachments={attachments}
              onRemove={removeAttachment}
              onConvertScanned={convertScanned}
            />
          </InputGroupAddon>
        ) : null}

        <div className="relative min-h-11 w-full min-w-0">
          <InputGroupTextarea
            ref={textareaRef}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={placeholder}
            aria-label={copy.chat.composerLabel}
            aria-invalid={overLimit || undefined}
            aria-describedby={describedBy}
            readOnly={micBusy}
            aria-readonly={micBusy || undefined}
            disabled={disabled}
            rows={1}
            enterKeyHint={touchPrimary || !enterToSend ? 'enter' : 'send'}
            className="field-sizing-fixed max-h-[40dvh] min-h-11 w-full flex-none overflow-y-auto overscroll-contain px-3 py-2.5 text-base placeholder:text-transparent md:text-base"
          />
          {!text ? (
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute inset-x-0 top-0 truncate px-3 py-2.5 text-base leading-6 text-muted-foreground',
                disabled && 'opacity-50',
              )}
            >
              {placeholder}
            </span>
          ) : null}
        </div>

        <InputGroupAddon align="block-end" className="flex-wrap items-center gap-1.5">
          {afterPaint ? (
            <Suspense
              fallback={
                <span className="inline-flex items-center gap-1.5">
                  <InputGroupButton
                    size="icon-sm"
                    variant="outline"
                    className="size-11 shrink-0 rounded-full"
                    aria-label={copy.composer.attach.label}
                    disabled={disabled}
                  >
                    <PlusIcon aria-hidden="true" />
                  </InputGroupButton>
                  <InputGroupButton
                    size="icon-sm"
                    variant="outline"
                    className="size-11 shrink-0 rounded-full"
                    aria-label={copy.composer.tools.label}
                    disabled={disabled}
                  >
                    <WrenchIcon aria-hidden="true" />
                  </InputGroupButton>
                </span>
              }
            >
              <span className="inline-flex items-center gap-1.5">
                <AttachMenu disabled={disabled} onPick={triggerAttach} />
                {hasTools ? (
                  <ToolsMenu
                    disabled={disabled}
                    onOpenQuiz={onOpenQuiz ?? (() => undefined)}
                    onOpenGame={onOpenGame}
                    onOpenCheatSheet={onOpenCheatSheet}
                    onOpenVisual={onOpenVisual}
                    onOpenFlashcard={onOpenFlashcard}
                  />
                ) : null}
              </span>
            </Suspense>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <InputGroupButton
                size="icon-sm"
                variant="outline"
                className="size-11 shrink-0 rounded-full"
                aria-label={copy.composer.attach.label}
                disabled={disabled}
              >
                <PlusIcon aria-hidden="true" />
              </InputGroupButton>
              {hasTools ? (
                <InputGroupButton
                  size="icon-sm"
                  variant="outline"
                  className="size-11 shrink-0 rounded-full"
                  aria-label={copy.composer.tools.label}
                  disabled={disabled}
                >
                  <WrenchIcon aria-hidden="true" />
                </InputGroupButton>
              ) : null}
            </span>
          )}

          {/* Empty + focused on a desktop fine pointer only; touch keeps Enter = newline. */}
          {showEnterHint ? (
            <p
              data-slot="composer-enter-hint"
              title={enterHint.join(' · ')}
              className="hidden min-w-0 flex-1 items-center gap-1.5 px-1.5 font-hand text-xs font-bold text-muted-foreground lg:flex"
            >
              <span className="min-w-0 truncate">{enterHint[0]}</span>
              <span aria-hidden="true" className="shrink-0">
                ·
              </span>
              <span className="min-w-0 truncate">{enterHint[1]}</span>
            </p>
          ) : null}

          {/* Phones (< 640px): one collapsed chip for character + level. */}
          <div
            data-slot="composer-mobile-picker"
            className="ml-auto flex min-w-0 flex-1 items-center justify-end sm:hidden"
          >
            {mobilePickerSlot}
          </div>

          {/* Desktop: separate Model Selector menus (PersonaPicker + TierPicker). */}
          <div
            data-slot="composer-pickers"
            className="ml-auto hidden min-w-0 items-center justify-end gap-1.5 sm:flex"
          >
            {personaSlot}
            {tierSlot}
          </div>

          <MicButton disabled={disabled} />

          {!active && !pending && !canSend ? (
            afterPaint && !touchPrimary ? (
              <Suspense
                fallback={<span className="inline-flex shrink-0 rounded-full">{sendButton}</span>}
              >
                <HintTooltip content={sendHint} side="top">
                  {sendButton}
                </HintTooltip>
              </Suspense>
            ) : (
              <span className="inline-flex shrink-0 rounded-full">{sendButton}</span>
            )
          ) : (
            sendButton
          )}
        </InputGroupAddon>
      </InputGroup>

      {showCounter || overLimit ? (
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 px-1">
          {overLimit ? (
            <p
              id={overLimitHintId}
              role="alert"
              className="min-w-0 flex-1 text-xs font-medium text-destructive wrap-break-word [overflow-wrap:anywhere]"
            >
              {overLimitText}
            </p>
          ) : (
            <span className="min-w-0 flex-1" />
          )}
          <span
            title={copy.composer.counterLabel}
            className={cn(
              'shrink-0 font-mono text-xs tabular-nums',
              overLimit ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {counterText}
          </span>
        </div>
      ) : null}
      </form>
      {stashLoaded ? (
        <Suspense fallback={null}>
          <StashPicker
            open={stashOpen}
            onOpenChange={setStashOpen}
            threadId={threadId ?? null}
            excludeDocIds={attachedDocIds}
            onPicked={handleStashPicked}
          />
        </Suspense>
      ) : null}
    </>
  )
}
