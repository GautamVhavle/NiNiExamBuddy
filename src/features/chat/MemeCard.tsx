// src/features/chat/MemeCard.tsx, optional side-call exam meme on a reply
// (docs/ai-elements.md §4.3, docs/design-system.md §3): a taped print taped to
// the ruled sheet that opens in a dialog on tap. Reduced motion fades only.
import { useState } from 'react'
import { motion } from 'motion/react'
import { Maximize2Icon } from 'lucide-react'
import { cn } from 'cn'
import { getMemeTemplate, isSafeMemeImageUrl } from '@shared/memes'
import type { MemeData } from '@shared/types'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { copy } from '@/copy'
import { presets, useMotionPrefs } from '@/lib/motion'

export type MemeCardProps = {
  meme: MemeData
  /** Settle in once when this is the newest reply that landed this session. */
  animateIn?: boolean
  /** Kitchen sink/demo override that previews the caption fallback without a network error. */
  previewImageError?: boolean
  className?: string
}

function tiltFor(templateId: string): 'left' | 'right' {
  const last = templateId.charCodeAt(templateId.length - 1) || 0
  return last % 2 === 0 ? 'left' : 'right'
}

/**
 * The print is a tap target over the image; historical memes mount static and
 * only the newest reply's fresh meme pops in (`presets.pop`, reduced: fade).
 */
export function MemeCard({
  meme,
  animateIn = false,
  previewImageError = false,
  className,
}: MemeCardProps) {
  const { reduced } = useMotionPrefs()
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  const template = getMemeTemplate(meme.template)
  const lines = meme.lines.map((line) => line.trim()).filter((line) => line.length > 0)
  if (lines.length === 0 || !isSafeMemeImageUrl(meme.url)) return null

  const showFallback = failed || previewImageError
  const caption = lines.join(' / ')
  const alt = copy.chat.meme.alt.replace('{lines}', caption)
  const openAria = copy.chat.meme.openAria.replace('{lines}', caption)
  const aspectRatio = template ? `${template.width} / ${template.height}` : '4 / 3'
  const tilt = tiltFor(meme.template)

  return (
    <figure
      data-slot="chat-meme"
      data-template={meme.template}
      data-tilt={tilt}
      className={cn(
        'relative m-0 w-full max-w-[19rem] min-w-0 data-[tilt=left]:-rotate-1 data-[tilt=right]:rotate-1 sm:max-w-[21rem]',
        className,
      )}
    >
      <motion.div
        variants={presets.pop}
        initial={animateIn && !reduced ? 'hidden' : false}
        animate="visible"
        className="relative rounded-[6px] border-2 border-foreground/80 bg-paper p-2 pb-1.5 text-foreground shadow-ink"
      >
        <span
          aria-hidden="true"
          data-slot="meme-tape"
          className="pointer-events-none absolute -top-2 left-1/2 z-base h-3.5 w-12 max-w-[60%] -translate-x-1/2 -rotate-2 rounded-[2px] border border-foreground/25 bg-hl-3/80"
        />

        {showFallback ? (
          <div className="flex min-w-0 flex-col gap-1 rounded-[3px] border border-foreground/30 bg-sticky px-3 py-3">
            <span className="min-w-0 font-hand text-xs leading-snug font-bold text-muted-foreground wrap-break-word">
              {copy.chat.meme.loadFailed}
            </span>
            <span className="min-w-0 font-hand text-base leading-snug font-bold wrap-break-word [overflow-wrap:anywhere]">
              {caption}
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={openAria}
            style={{ aspectRatio }}
            className="relative block w-full cursor-pointer overflow-hidden rounded-[3px] border border-foreground/30 bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring"
          >
            <img
              src={meme.url}
              alt={alt}
              loading="lazy"
              decoding="async"
              draggable={false}
              onLoad={() => setLoaded(true)}
              onError={() => setFailed(true)}
              className={cn(
                'h-full w-full object-cover transition-opacity duration-200 ease-out motion-reduce:transition-none',
                loaded ? 'opacity-100' : 'opacity-0',
              )}
            />
            {!loaded ? (
              <Skeleton
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-none"
              />
            ) : null}
          </button>
        )}

        <figcaption className="flex min-w-0 items-center justify-between gap-2 px-1 pt-1.5 font-hand text-xs leading-none text-muted-foreground">
          <span className="min-w-0 truncate">{copy.chat.meme.credit}</span>
          {!showFallback ? (
            <span className="inline-flex shrink-0 items-center gap-1 font-bold text-foreground/70">
              <Maximize2Icon aria-hidden="true" className="size-3" />
              {copy.chat.meme.expand}
            </span>
          ) : null}
        </figcaption>
      </motion.div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto overscroll-contain sm:max-w-3xl"
          showCloseButton={false}
        >
          <DialogHeader className="min-w-0">
            <DialogTitle className="min-w-0 font-hand text-base">
              {copy.chat.meme.dialogTitle}
            </DialogTitle>
          </DialogHeader>
          <img
            src={meme.url}
            alt={alt}
            className="max-h-[65dvh] w-full rounded-md object-contain"
          />
          <DialogClose render={<Button type="button" variant="outline" className="min-h-11" />}>
            {copy.chat.meme.close}
          </DialogClose>
        </DialogContent>
      </Dialog>
    </figure>
  )
}
