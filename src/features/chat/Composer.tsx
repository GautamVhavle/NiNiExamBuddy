// src/features/chat/Composer.tsx — Prompt Input + Model Selector slots
// (docs/ai-elements.md §4.5): InputGroup with a PromptInputTextarea that
// autosizes up to 40dvh, attach DropdownMenu (Photo khinch / Gallery se live,
// Document / Stash stubs until 6.2/6.3), persona + tier slots (phone collapses
// them into one chip via `mobilePickerSlot`), rotating placeholder and a
// send ↔ stop primary button. Pending photos compress client-side and render
// as AttachmentChips above the textarea.
import {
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
import { toast } from 'sonner'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowUpIcon,
  CameraIcon,
  FileTextIcon,
  ImageIcon,
  LibraryBigIcon,
  PlusIcon,
  SquareIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { LIMITS } from '@shared/limits'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from '@/components/ui/input-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { copy, pickLine } from '@/copy'
import { compressImage, ImageAttachError, isImageFile } from '@/features/study/image'
import { presets, useMotionPrefs } from '@/lib/motion'
import { useSoul } from '@/lib/repos/soul'
import { useSettings } from '@/stores/settings'
import { AttachmentChips, attachmentsToFileParts, countActiveAttachments } from './AttachmentChips'
import type { AttachmentDraft, ImageAttachmentDraft } from './AttachmentChips'

const MAX_TEXTAREA_VH = 0.4
const COUNTER_THRESHOLD = Math.ceil(LIMITS.userTextChars * 0.8)
const NUMBER_FORMAT = new Intl.NumberFormat('en-IN')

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

/** `(pointer: coarse)` / `(hover: none)` — Enter adds a newline on touch, never sends. */
function useTouchPrimary(): boolean {
  return useSyncExternalStore(subscribeTouchPrimary, getTouchPrimarySnapshot, () => false)
}

function resizeTextarea(element: HTMLTextAreaElement | null): void {
  if (!element || typeof window === 'undefined') return
  element.style.height = 'auto'
  const max = Math.max(88, Math.round(window.innerHeight * MAX_TEXTAREA_VH))
  const next = Math.min(element.scrollHeight, max)
  element.style.height = `${next}px`
  element.style.overflowY = element.scrollHeight > max ? 'auto' : 'hidden'
}

const ATTACH_ITEMS = [
  {
    key: 'photo',
    label: copy.composer.attach.photo,
    icon: <CameraIcon aria-hidden="true" />,
    stub: false,
  },
  {
    key: 'gallery',
    label: copy.composer.attach.gallery,
    icon: <ImageIcon aria-hidden="true" />,
    stub: false,
  },
  {
    key: 'document',
    label: copy.composer.attach.document,
    icon: <FileTextIcon aria-hidden="true" />,
    stub: true,
  },
  {
    key: 'stash',
    label: copy.composer.attach.stash,
    icon: <LibraryBigIcon aria-hidden="true" />,
    stub: true,
  },
] as const

export type ComposerHandle = {
  /** Adds picked / pasted / dropped files to the pending attachment queue. */
  addFiles: (files: Iterable<File>) => void
}

export type ComposerProps = {
  onSend: (text: string, files: FileUIPart[]) => void | Promise<void>
  status: ChatStatus
  onStop: () => void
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
  /** Lets the chat screen push pasted / dropped files into the same queue. */
  ref?: Ref<ComposerHandle>
}

export function Composer({
  onSend,
  status,
  onStop,
  submitting = false,
  disabledReason,
  personaSlot,
  tierSlot,
  mobilePickerSlot,
  threadId,
  initialText,
  prefillKey,
  className,
  ref,
}: ComposerProps) {
  const { reduced } = useMotionPrefs()
  const enterToSend = useSettings((state) => state.enterToSend)
  const soul = useSoul()
  const touchPrimary = useTouchPrimary()

  const initialToken = initialText !== undefined ? (prefillKey ?? initialText) : undefined
  const [text, setText] = useState(initialText ?? '')
  const [attachments, setAttachments] = useState<AttachmentDraft[]>([])
  const [attachNotice, setAttachNotice] = useState<string | null>(null)
  const [submitPending, setSubmitPending] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const photoInputRef = useRef<HTMLInputElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)
  const attachmentsRef = useRef<AttachmentDraft[]>([])
  const previewUrlsRef = useRef<Map<string, string>>(new Map())
  const mountedRef = useRef(true)
  const lastPrefillRef = useRef<string | number | undefined>(initialToken)
  const submitLockRef = useRef(false)
  const baseId = useId()
  const overLimitHintId = `${baseId}-limit`
  const disabledHintId = `${baseId}-disabled`

  const disabled = Boolean(disabledReason)
  // `active` drives the send ↔ stop morph; `pending` also covers thread
  // creation before useChat flips status to `submitted`.
  const active = status === 'submitted' || status === 'streaming'
  const pending = submitting || submitPending
  const limit = LIMITS.userTextChars
  const length = text.length
  const overLimit = length > limit
  const showCounter = length >= COUNTER_THRESHOLD
  const readyFiles = attachmentsToFileParts(attachments)
  const processing = attachments.some((attachment) => attachment.status === 'processing')
  const hasSendable = text.trim().length > 0 || readyFiles.length > 0
  const canSend = !disabled && !overLimit && !pending && !processing && hasSendable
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
    for (const url of previewUrlsRef.current.values()) URL.revokeObjectURL(url)
    previewUrlsRef.current.clear()
    commitAttachments(() => [])
  }, [commitAttachments])

  useEffect(() => {
    mountedRef.current = true
    const previews = previewUrlsRef.current
    return () => {
      mountedRef.current = false
      for (const url of previews.values()) URL.revokeObjectURL(url)
      previews.clear()
    }
  }, [])

  const removeAttachment = useCallback(
    (id: string) => {
      releasePreview(id)
      commitAttachments((current) => current.filter((attachment) => attachment.id !== id))
      setAttachNotice(null)
    },
    [commitAttachments, releasePreview],
  )

  const startCompression = useCallback(
    (file: File, draft: AttachmentDraft) => {
      void compressImage(file, {
        onProgress: (percent) => {
          if (!mountedRef.current) return
          const rounded = Math.max(0, Math.min(100, Math.round(percent)))
          commitAttachments((current) =>
            current.map((attachment) =>
              attachment.id === draft.id && attachment.status === 'processing'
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
              attachment.id === draft.id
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
              attachment.id === draft.id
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

  const addFiles = useCallback(
    (incoming: Iterable<File>) => {
      const files = Array.from(incoming)
      if (files.length === 0) return

      const images: File[] = []
      let rejected = 0
      for (const file of files) {
        if (isImageFile(file)) images.push(file)
        else rejected += 1
      }

      if (images.length === 0) {
        if (rejected > 0) setAttachNotice(copy.attachments.errors.onlyPhotos)
        return
      }

      const activeCount = countActiveAttachments(attachmentsRef.current)
      const slots = Math.max(0, LIMITS.imagesPerMessage - activeCount)
      const accepted = images.slice(0, slots)
      const overflow = images.length > accepted.length
      const maxNotice = copy.attachments.maxNotice.replace(
        '{max}',
        String(LIMITS.imagesPerMessage),
      )

      if (accepted.length === 0) {
        setAttachNotice(maxNotice)
        return
      }

      if (overflow) setAttachNotice(maxNotice)
      else if (rejected > 0) setAttachNotice(copy.attachments.errors.onlyPhotos)
      else setAttachNotice(null)

      const drafts = accepted.map((file): ImageAttachmentDraft => {
        const id = nanoid()
        const heicLike = /\\.(heic|heif)$/i.test(file.name) || /heic|heif/i.test(file.type)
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
    },
    [commitAttachments, startCompression],
  )

  useImperativeHandle(ref, () => ({ addFiles }), [addFiles])

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files
    if (selected && selected.length > 0) addFiles(selected)
    event.target.value = ''
  }

  const triggerAttach = (key: (typeof ATTACH_ITEMS)[number]['key']) => {
    if (key === 'photo') photoInputRef.current?.click()
    else if (key === 'gallery') galleryInputRef.current?.click()
    else toast(copy.composer.attach.soon)
  }

  const submit = async () => {
    if (submitLockRef.current || active || disabled || pending || overLimit || processing) return
    const trimmed = text.trim()
    const outgoing = attachmentsToFileParts(attachmentsRef.current)
    if (!trimmed && outgoing.length === 0) return
    submitLockRef.current = true
    setSubmitPending(true)
    try {
      await onSend(trimmed, outgoing)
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

  const subject = soul?.scarySubjects[0]
  const placeholder = pickLine(copy.composer.placeholders, threadId ?? 'new-chat', { subject })

  const describedBy =
    [overLimit ? overLimitHintId : null, disabled ? disabledHintId : null]
      .filter((value): value is string => value !== null)
      .join(' ') || undefined

  const sendHint = disabledReason
    ? disabledReason
    : overLimit
      ? overLimitText
      : processing
        ? copy.attachments.processingHint
        : copy.easterEggs.emptyMessage

  const sendButton = (
    <InputGroupButton
      type={active ? 'button' : 'submit'}
      size="icon-sm"
      variant="default"
      className="size-11 shrink-0 rounded-full p-0"
      aria-label={active ? copy.chat.stop : copy.chat.send}
      aria-busy={pending && !active ? true : undefined}
      disabled={!active && !canSend}
      onClick={active ? onStop : undefined}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={active ? 'stop' : 'send'}
          className="inline-flex items-center justify-center"
          variants={presets.pop}
          initial={reduced ? false : 'hidden'}
          animate="visible"
          exit="exit"
        >
          {active ? (
            <SquareIcon aria-hidden="true" className="size-4 fill-current" />
          ) : (
            <ArrowUpIcon aria-hidden="true" className="size-4" />
          )}
        </motion.span>
      </AnimatePresence>
    </InputGroupButton>
  )

  return (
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

      <InputGroup>
        {attachments.length > 0 ? (
          <InputGroupAddon align="block-start" className="flex-wrap gap-2 border-b">
            <AttachmentChips attachments={attachments} onRemove={removeAttachment} />
          </InputGroupAddon>
        ) : null}

        <InputGroupTextarea
          ref={textareaRef}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label={copy.chat.composerLabel}
          aria-invalid={overLimit || undefined}
          aria-describedby={describedBy}
          disabled={disabled}
          rows={1}
          enterKeyHint={touchPrimary || !enterToSend ? 'enter' : 'send'}
          className="field-sizing-fixed max-h-[40dvh] min-h-11 flex-none overflow-y-auto px-3 py-2.5 text-base md:text-base"
        />

        <InputGroupAddon align="block-end" className="flex-wrap items-center gap-1.5">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <InputGroupButton
                  size="icon-sm"
                  variant="outline"
                  className="size-11 shrink-0 rounded-full"
                  aria-label={copy.composer.attach.label}
                  disabled={disabled}
                />
              }
            >
              <PlusIcon aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="top" className="min-w-52">
              <DropdownMenuGroup>
                <DropdownMenuLabel>{copy.composer.attach.menuLabel}</DropdownMenuLabel>
                {ATTACH_ITEMS.map((item) => (
                  <DropdownMenuItem
                    key={item.key}
                    className="min-h-11 gap-2"
                    onClick={() => triggerAttach(item.key)}
                  >
                    {item.icon}
                    <span className="min-w-0">{item.label}</span>
                    {item.stub ? (
                      <DropdownMenuShortcut>{copy.composer.attach.soonTag}</DropdownMenuShortcut>
                    ) : null}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Phones (< 640px): one collapsed chip for character + level. */}
          <div className="ml-auto flex min-w-0 items-center sm:hidden">
            {mobilePickerSlot}
          </div>

          {/* Desktop: separate Model Selector menus. ml-auto lives on the first slot. */}
          <div className="ml-auto hidden min-w-0 items-center gap-1.5 sm:flex">
            {personaSlot}
            {tierSlot}
          </div>

          {!active && !pending && !canSend ? (
            <Tooltip>
              <TooltipTrigger render={<span className="inline-flex shrink-0 rounded-full" />}>
                {sendButton}
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-56">
                <p className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">{sendHint}</p>
              </TooltipContent>
            </Tooltip>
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
  )
}
