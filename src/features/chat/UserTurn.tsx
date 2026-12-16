// src/features/chat/UserTurn.tsx, one user turn (docs/ai-elements.md §4.2):
// sticky-note message that slaps in, inline image/file attachments and footer
// actions (Copy, Edit) per the Message pattern.
import { memo, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { CheckIcon, CopyIcon, FileTextIcon, PencilIcon } from 'lucide-react'
import { cn } from 'cn'
import type { AttachmentRef, NiniUIMessage } from '@shared/types'
import { StickyNote } from '@/components/brand/StickyNote'
import {
  Attachment,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from '@/components/ui/attachment'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Message, MessageContent, MessageFooter } from '@/components/ui/message'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { copy } from '@/copy'

export type UserTurnProps = {
  message: NiniUIMessage
  /** Slap in on mount (new turns). History turns pass `animate={false}`. */
  animate?: boolean
  onEdit?: (message: NiniUIMessage) => void
  className?: string
}

type FilePart = Extract<NiniUIMessage['parts'][number], { type: 'file' }>

const TIME_FORMAT = new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric',
  minute: '2-digit',
})

function tiltFor(id: string): 'left' | 'right' {
  const last = id.charCodeAt(id.length - 1) || 0
  return last % 2 === 0 ? 'right' : 'left'
}

function isImagePart(part: FilePart): boolean {
  return part.mediaType.trim().toLowerCase().startsWith('image')
}

function ActionButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick?: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            className="relative size-11 sm:size-8 sm:after:absolute sm:after:-inset-1.5 sm:after:content-['']"
            disabled={disabled}
            onClick={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>
        <p>{label}</p>
      </TooltipContent>
    </Tooltip>
  )
}

function ImageAttachment({ part }: { part: FilePart }) {
  const [open, setOpen] = useState(false)
  const label = part.filename?.trim() || copy.attachments.imageAlt

  return (
    <>
      <Attachment orientation="vertical" className="overflow-hidden">
        <AttachmentMedia variant="image">
          <img src={part.url} alt={label} loading="lazy" />
        </AttachmentMedia>
        <AttachmentTrigger
          aria-label={`${copy.attachments.openImage}: ${label}`}
          onClick={() => setOpen(true)}
        />
      </Attachment>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto overscroll-contain sm:max-w-3xl"
          showCloseButton={false}
        >
          <DialogHeader className="min-w-0">
            <DialogTitle className="min-w-0 truncate font-hand text-base">{label}</DialogTitle>
          </DialogHeader>
          <img
            src={part.url}
            alt={label}
            className="max-h-[65dvh] w-full rounded-md object-contain"
          />
          <DialogClose render={<Button type="button" variant="outline" className="min-h-11" />}>
            {copy.attachments.closeImage}
          </DialogClose>
        </DialogContent>
      </Dialog>
    </>
  )
}

function DocAttachment({ name, kind, pages }: { name: string; kind: AttachmentRef['kind']; pages?: number }) {
  const description =
    typeof pages === 'number' && pages > 0
      ? `${copy.attachments.kind[kind]} · ${copy.attachments.pages.replace('{n}', String(pages))}`
      : copy.attachments.kind[kind]

  return (
    <Attachment size="sm" className="max-w-full">
      <AttachmentMedia>
        <FileTextIcon />
      </AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle>{name}</AttachmentTitle>
        <AttachmentDescription>{description}</AttachmentDescription>
      </AttachmentContent>
    </Attachment>
  )
}

function UserTurnImpl({ message, animate = true, onEdit, className }: UserTurnProps) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timeout = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timeout)
  }, [copied])

  const textParts = message.parts.filter((part) => part.type === 'text')
  const text = textParts.map((part) => part.text).join('\n')
  const files = message.parts.filter((part): part is FilePart => part.type === 'file')
  const images = files.filter(isImagePart)
  const fileDocs = files.filter((part) => !isImagePart(part))
  const docAttachments = message.metadata?.attachments ?? []
  const hasAttachments = images.length > 0 || fileDocs.length > 0 || docAttachments.length > 0
  const createdAt = message.metadata?.createdAt

  const handleCopy = () => {
    if (!text) return
    if (typeof navigator === 'undefined' || !navigator.clipboard) return
    void navigator.clipboard
      .writeText(text)
      .then(() => setCopied(true))
      .catch(() => {})
  }

  if (!text && !hasAttachments) return null

  return (
    <Message
      align="end"
      className={cn('min-w-0', className)}
      data-role="user"
      data-message-id={message.id}
    >
      <MessageContent className="min-w-0 items-end gap-2">
        {hasAttachments ? (
          <div className="flex max-w-full min-w-0 flex-wrap items-end justify-end gap-2 self-end">
            {images.map((part, index) => (
              <ImageAttachment key={`${part.url.slice(0, 24)}:${index}`} part={part} />
            ))}
            {fileDocs.map((part, index) => (
              <DocAttachment
                key={`${part.filename ?? 'file'}:${index}`}
                name={part.filename?.trim() || copy.attachments.fileFallback}
                kind="text"
              />
            ))}
            {docAttachments.map((attachment) => (
              <DocAttachment
                key={attachment.docId}
                name={attachment.name}
                kind={attachment.kind}
                pages={attachment.pages}
              />
            ))}
          </div>
        ) : null}

        {text ? (
          <StickyNote
            align="end"
            tilt={tiltFor(message.id)}
            animate={animate}
            contentClassName="min-w-0 [overflow-wrap:anywhere]"
          >
            <span className="block min-w-0 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
              {text}
            </span>
          </StickyNote>
        ) : null}

        <MessageFooter className="flex flex-wrap items-center justify-end gap-2 px-0">
          {typeof createdAt === 'number' ? (
            <time
              className="font-hand text-xs text-muted-foreground"
              dateTime={new Date(createdAt).toISOString()}
            >
              {TIME_FORMAT.format(new Date(createdAt))}
            </time>
          ) : null}
          <ActionButton
            label={copied ? copy.chat.copied : copy.chat.copyMessage}
            onClick={handleCopy}
            disabled={!text}
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
          </ActionButton>
          <ActionButton
            label={copy.chat.edit}
            onClick={() => onEdit?.(message)}
            disabled={!onEdit || !text}
          >
            <PencilIcon />
          </ActionButton>
        </MessageFooter>
      </MessageContent>
    </Message>
  )
}

/** Completed turns are memoised; only the turn being added re-renders. */
export const UserTurn = memo(UserTurnImpl)
UserTurn.displayName = 'UserTurn'
