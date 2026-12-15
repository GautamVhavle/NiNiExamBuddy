// src/features/study/DocCard.tsx, one StudyDoc row in Mera Stash
// (docs/design-system.md §7 Library): shadcn `Item` with kind icon, meta
// (kind · pages/chars · bytes · date), notebook/thread + needsOcr badges and the
// *Is pe chat kar* / *Iska quiz bana* / delete actions. `selectable` turns the
// row into a StashPicker toggle (no nested buttons, 44 px touch target).
import {
  CheckIcon,
  FileTextIcon,
  FileTypeIcon,
  ListChecksIcon,
  MessageCircleIcon,
  ScanLineIcon,
  Trash2Icon,
} from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { NotebookIcon } from '@/components/brand/NotebookIcon'
import { copy } from '@/copy'
import type { Notebook, StudyDoc } from '@/lib/db'

const BYTE_KB = 1024
const BYTE_MB = BYTE_KB * 1024
const CHAR_FORMAT = new Intl.NumberFormat('en-IN')
const DATE_FORMAT = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export function formatDocBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < BYTE_KB) return `${Math.round(bytes)} B`
  if (bytes < BYTE_MB) return `${Math.round(bytes / BYTE_KB)} KB`
  return `${(bytes / BYTE_MB).toFixed(1)} MB`
}

export function formatDocDate(createdAt: number): string {
  return DATE_FORMAT.format(new Date(createdAt))
}

/** `PDF · 12 page · 1.4 MB · 15 Dec 2026 ko daali` (docs/copy-deck: helper line). */
export function docMetaLine(doc: StudyDoc): string {
  const parts: string[] = [copy.attachments.kind[doc.kind]]
  if (typeof doc.pages === 'number' && doc.pages > 0) {
    parts.push(copy.library.pages.replace('{n}', CHAR_FORMAT.format(doc.pages)))
  } else if (doc.text.length > 0) {
    parts.push(copy.library.chars.replace('{n}', CHAR_FORMAT.format(doc.text.length)))
  }
  const bytes = formatDocBytes(doc.bytes)
  if (bytes) parts.push(bytes)
  parts.push(copy.library.createdOn.replace('{date}', formatDocDate(doc.createdAt)))
  return parts.join(' · ')
}

function KindIcon({ kind }: { kind: StudyDoc['kind'] }) {
  if (kind === 'docx') return <FileTypeIcon aria-hidden="true" />
  return <FileTextIcon aria-hidden="true" />
}

export type DocCardProps = {
  doc: StudyDoc
  /** Notebook shown as a context badge (icon + name). */
  notebook?: Pick<Notebook, 'name' | 'emoji' | 'icon' | 'colorIndex'> | null
  /** Shows "Chat se judi" when the doc is linked to a thread. */
  linkedToChat?: boolean
  /** StashPicker mode: clicking toggles selection and hides the action buttons. */
  selectable?: boolean
  selected?: boolean
  onToggleSelect?: (doc: StudyDoc) => void
  onOpen?: (doc: StudyDoc) => void
  onChat?: (doc: StudyDoc) => void
  onStartQuiz?: (doc: StudyDoc) => void
  onDelete?: (doc: StudyDoc) => void
  className?: string
}

export function DocCard({
  doc,
  notebook,
  linkedToChat = false,
  selectable = false,
  selected = false,
  onToggleSelect,
  onOpen,
  onChat,
  onStartQuiz,
  onDelete,
  className,
}: DocCardProps) {
  const meta = docMetaLine(doc)

  if (selectable) {
    return (
      <Item
        variant="outline"
        size="sm"
        data-selected={selected ? 'true' : undefined}
        className={cn('min-w-0 px-2 py-1.5', selected && 'border-primary bg-accent/60', className)}
      >
        <button
          type="button"
          role="checkbox"
          aria-checked={selected}
          onClick={() => onToggleSelect?.(doc)}
          className="flex min-h-11 w-full min-w-0 items-center gap-2.5 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-foreground"
          >
            <KindIcon kind={doc.kind} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="min-w-0 truncate text-sm font-medium text-foreground" title={doc.name}>
              {doc.name}
            </span>
            <span className="min-w-0 truncate text-xs text-muted-foreground">{meta}</span>
          </span>
          <span
            aria-hidden="true"
            className={cn(
              'flex size-5 shrink-0 items-center justify-center rounded-[5px] border-2 border-foreground/50 transition-colors',
              selected && 'border-primary bg-primary text-primary-foreground',
            )}
          >
            {selected ? <CheckIcon className="size-3.5" strokeWidth={3} /> : null}
          </span>
        </button>
      </Item>
    )
  }

  return (
    <Item
      variant="outline"
      size="default"
      data-slot="doc-card"
      className={cn('relative min-w-0 items-start gap-3 px-3 py-3', className)}
    >
      <ItemMedia
        variant="icon"
        className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-foreground"
      >
        <KindIcon kind={doc.kind} />
      </ItemMedia>
      <ItemContent className="min-w-0 gap-1.5">
        <div className="flex min-w-0 flex-col gap-1.5 pr-11">
          <ItemTitle className="max-w-full min-w-0">
            {onOpen ? (
              <button
                type="button"
                title={doc.name}
                onClick={() => onOpen(doc)}
                className="flex min-h-11 min-w-11 max-w-full items-center text-left font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring sm:min-h-0"
              >
                <span className="min-w-0 truncate">{doc.name}</span>
              </button>
            ) : (
              <span className="min-w-0 truncate" title={doc.name}>
                {doc.name}
              </span>
            )}
          </ItemTitle>
          <ItemDescription className="line-clamp-none min-w-0 text-xs wrap-break-word [overflow-wrap:anywhere]">
            {meta}
          </ItemDescription>
        </div>
        {doc.needsOcr || notebook || linkedToChat ? (
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            {doc.needsOcr ? (
              <Badge variant="hand" className="gap-1">
                <ScanLineIcon aria-hidden="true" />
                {copy.library.needsOcr}
              </Badge>
            ) : null}
            {notebook ? (
              <Badge variant="secondary" className="max-w-full gap-1.5 pr-2.5 pl-1">
                <NotebookIcon
                  icon={notebook.icon}
                  emoji={notebook.emoji}
                  colorIndex={notebook.colorIndex}
                  size="sm"
                  className="size-5 rounded-md text-[0.7rem]"
                />
                <span className="min-w-0 truncate">{notebook.name}</span>
              </Badge>
            ) : null}
            {linkedToChat ? <Badge variant="outline">{copy.library.linkedToChat}</Badge> : null}
          </div>
        ) : null}
        {onChat || onStartQuiz ? (
          <ItemActions className="mt-1 flex w-full min-w-0 items-center gap-2">
            {onChat ? (
              <Button
                type="button"
                size="sm"
                className="min-h-11 min-w-0 flex-1 px-2 sm:min-h-8 sm:flex-none sm:px-3"
                onClick={() => onChat(doc)}
              >
                <MessageCircleIcon data-icon="inline-start" className="hidden sm:block" />
                {copy.library.chatWithDoc}
              </Button>
            ) : null}
            {onStartQuiz ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11 min-w-0 flex-1 px-2 sm:min-h-8 sm:flex-none sm:px-3"
                onClick={() => onStartQuiz(doc)}
              >
                <ListChecksIcon data-icon="inline-start" className="hidden sm:block" />
                {copy.library.quizDoc}
              </Button>
            ) : null}
          </ItemActions>
        ) : null}
      </ItemContent>
      {onDelete ? (
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          className="absolute top-1.5 right-1.5 size-11 shrink-0 text-muted-foreground hover:text-destructive sm:size-9"
          aria-label={copy.library.deleteAria.replace('{name}', doc.name)}
          onClick={() => onDelete(doc)}
        >
          <Trash2Icon aria-hidden="true" />
        </Button>
      ) : null}
    </Item>
  )
}

/** Same shape as a DocCard, for the Library loading state. */
export function DocCardSkeleton({ className }: { className?: string }) {
  return (
    <Item
      variant="outline"
      size="default"
      aria-hidden="true"
      className={cn('min-w-0 items-start gap-3 px-3 py-3', className)}
    >
      <Skeleton className="size-9 shrink-0 rounded-md" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-1/2" />
        <div className="flex min-w-0 gap-2">
          <Skeleton className="h-8 w-28 rounded-md" />
          <Skeleton className="h-8 w-24 rounded-md" />
        </div>
      </div>
    </Item>
  )
}
