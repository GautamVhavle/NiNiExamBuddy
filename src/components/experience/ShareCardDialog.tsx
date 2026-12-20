// ShareCardDialog, responsive share-card preview: phone bottom Drawer,
// desktop Dialog. The renderer is lazy-imported only when the dialog opens,
// the preview comes from a revoked-on-close object URL (docs/design-system §6).
import { useEffect, useState } from 'react'
import { DownloadIcon, RefreshCwIcon, Share2Icon, XIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from 'cn'
import { toast } from 'sonner'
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
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { copy } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'
import { downloadBlob } from '@/lib/download'
import { presets, spring, useMotionPrefs } from '@/lib/motion'
import type { ShareCardPayload } from '@/lib/share-card'

export type ShareCardDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  payload: ShareCardPayload | null
  /** Optional text for navigator.share/clipboard fallback. */
  shareText?: string
  className?: string
}

type Phase = 'idle' | 'loading' | 'ready' | 'error'

type CardPreview = {
  url: string
  blob: Blob
  filename: string
}

function canShareFiles(file: File): boolean {
  if (typeof navigator === 'undefined') return false
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false
  }
  try {
    return navigator.canShare({ files: [file] })
  } catch {
    return false
  }
}

async function copyShareText(text: string | undefined): Promise<boolean> {
  if (!text || typeof navigator === 'undefined') return false
  const clipboard = navigator.clipboard
  if (!clipboard || typeof clipboard.writeText !== 'function') return false
  try {
    await clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export function ShareCardDialog({
  open,
  onOpenChange,
  payload,
  shareText,
  className,
}: ShareCardDialogProps) {
  const isMobile = useIsMobile()
  const { reduced } = useMotionPrefs()
  const [phase, setPhase] = useState<Phase>('idle')
  const [card, setCard] = useState<CardPreview | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [sharing, setSharing] = useState(false)

  useEffect(() => {
    if (!open || !payload) {
      setPhase('idle')
      setCard(null)
      return
    }
    let cancelled = false
    let objectUrl: string | null = null
    setPhase('loading')
    setCard(null)
    void (async () => {
      try {
        const { renderShareCard } = await import('@/lib/share-card')
        const rendered = await renderShareCard(payload)
        if (cancelled) return
        objectUrl = URL.createObjectURL(rendered.blob)
        setCard({ url: objectUrl, blob: rendered.blob, filename: rendered.filename })
        setPhase('ready')
      } catch {
        if (!cancelled) setPhase('error')
      }
    })()
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [open, payload, attempt])

  const handleDownload = () => {
    if (!card) return
    try {
      downloadBlob(card.blob, card.filename)
      toast.success(copy.shareCard.downloaded.replace('{file}', card.filename))
    } catch {
      toast.error(copy.shareCard.downloadFailed)
    }
  }

  const handleShare = () => {
    if (!card || sharing) return
    void (async () => {
      let file: File | null = null
      try {
        if (typeof File === 'function') {
          file = new File([card.blob], card.filename, { type: 'image/png' })
        }
      } catch {
        file = null
      }
      if (file && canShareFiles(file)) {
        setSharing(true)
        try {
          await navigator.share({
            files: [file],
            title: copy.shareCard.title,
            ...(shareText ? { text: shareText } : {}),
          })
          return
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return
          // A rejected share falls through to the text fallback and never throws.
        } finally {
          setSharing(false)
        }
      }
      if (await copyShareText(shareText)) {
        toast.success(copy.shareCard.copied)
      } else {
        toast(copy.shareCard.shareUnsupported)
      }
    })()
  }

  const stateInitial = reduced ? presets.fadeSwap.initial : presets.enterUp.hidden
  const stateAnimate = reduced ? presets.fadeSwap.animate : presets.enterUp.visible
  const stateExit = presets.fadeSwap.exit
  const readyInitial = reduced ? presets.fadeSwap.initial : { opacity: 0, y: 8 }
  const readyAnimate = reduced
    ? presets.fadeSwap.animate
    : { opacity: 1, y: 0, transition: spring.gentle }

  const body = (
    <AnimatePresence mode="wait" initial={false}>
      {phase === 'ready' && card ? (
        <motion.div
          key="ready"
          data-slot="share-card-preview"
          initial={readyInitial}
          animate={readyAnimate}
          exit={stateExit}
          className="flex min-w-0 flex-col items-center gap-2"
        >
          <div className="flex w-full min-w-0 justify-center rounded-xl border border-border bg-muted/40 p-2">
            <img
              src={card.url}
              alt={copy.shareCard.previewAlt}
              width={1080}
              height={1350}
              draggable={false}
              className="mx-auto block h-auto max-h-[min(54dvh,32rem)] w-auto max-w-full rounded-lg object-contain shadow-soft select-none"
            />
          </div>
        </motion.div>
      ) : phase === 'error' ? (
        <motion.div
          key="error"
          role="alert"
          initial={stateInitial}
          animate={stateAnimate}
          exit={stateExit}
          className="flex min-w-0 flex-col items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-6 text-center"
        >
          <p className="min-w-0 max-w-xs text-sm font-medium text-foreground wrap-break-word">
            {copy.shareCard.renderFailed}
          </p>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => setAttempt((value) => value + 1)}
          >
            <RefreshCwIcon aria-hidden="true" />
            {copy.shareCard.retry}
          </Button>
        </motion.div>
      ) : (
        <motion.div
          key="loading"
          role="status"
          aria-live="polite"
          initial={stateInitial}
          animate={stateAnimate}
          exit={stateExit}
          className="flex min-w-0 flex-col items-center gap-3 rounded-xl border border-border bg-card/60 px-4 py-5"
        >
          <div className="flex aspect-[4/5] w-full max-w-xs flex-col items-center justify-center gap-3 rounded-lg border border-border bg-paper p-4">
            <Spinner aria-hidden="true" className="size-6" />
            <div className="flex w-full flex-col gap-2" aria-hidden="true">
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-3 w-3/4" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          </div>
          <p className="min-w-0 text-sm text-muted-foreground wrap-break-word">
            {copy.shareCard.rendering}
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  )

  const actions =
    phase === 'ready' && card ? (
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full sm:w-auto"
          disabled={sharing}
          aria-busy={sharing}
          onClick={handleShare}
        >
          {sharing ? <Spinner aria-hidden="true" /> : <Share2Icon aria-hidden="true" />}
          {sharing ? copy.shareCard.sharing : copy.shareCard.share}
        </Button>
        <Button type="button" className="min-h-11 w-full sm:w-auto" onClick={handleDownload}>
          <DownloadIcon aria-hidden="true" />
          {copy.shareCard.download}
        </Button>
      </div>
    ) : null

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent className={cn(className)}>
          <div className="flex min-w-0 shrink-0 items-start justify-between gap-2 px-4 pt-2">
            <DrawerHeader className="min-w-0 flex-1 p-0 pb-2 text-left">
              <DrawerTitle className="min-w-0 font-display text-lg wrap-break-word">
                {copy.shareCard.title}
              </DrawerTitle>
              <DrawerDescription className="min-w-0 wrap-break-word">
                {copy.shareCard.description}
              </DrawerDescription>
            </DrawerHeader>
            <DrawerClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="size-11 shrink-0"
                  aria-label={copy.shareCard.close}
                />
              }
            >
              <XIcon aria-hidden="true" />
            </DrawerClose>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
            {body}
          </div>
          {actions ? (
            <div
              className="shrink-0 border-t border-border/70 bg-popover px-4 pt-3"
              style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
            >
              {actions}
            </div>
          ) : null}
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          'flex max-h-[min(92dvh,52rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg',
          className,
        )}
      >
        <div className="flex min-w-0 shrink-0 items-start justify-between gap-2 px-4 pt-4">
          <DialogHeader className="min-w-0 flex-1 gap-1">
            <DialogTitle className="min-w-0 font-display text-lg wrap-break-word">
              {copy.shareCard.title}
            </DialogTitle>
            <DialogDescription className="min-w-0 wrap-break-word">
              {copy.shareCard.description}
            </DialogDescription>
          </DialogHeader>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="size-11 shrink-0"
                aria-label={copy.shareCard.close}
              />
            }
          >
            <XIcon aria-hidden="true" />
          </DialogClose>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">{body}</div>
        {actions ? (
          <div className="shrink-0 border-t border-border/70 bg-muted/30 px-4 py-3">{actions}</div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
