// src/features/study/DocCard.tsx, one StudyDoc paper file card in Mera Stash
// (docs/design-system.md §7 Library): paper surface, kind icon tile, title
// (truncated with full name in title), meta (kind · pages/chars · bytes · date),
// notebook tint chip, needsOcr/thread badges and 44 px *Is pe chat kar* /
// *Iska quiz bana* / delete actions. `selectable` keeps the StashPicker toggle
// semantics (role checkbox, no nested buttons, 44 px touch target).
import {
  CheckIcon,
  FileCodeIcon,
  FileImageIcon,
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
  ItemTitle,
} from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { NotebookIcon } from '@/components/brand/NotebookIcon'
import { copy } from '@/copy'
import type { Notebook, StudyDoc } from '@/lib/db'
import { notebookTint } from '@/lib/notebook-style'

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

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'avif'])

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : ''
}

function kindTileTone(doc: Pick<StudyDoc, 'kind' | 'name'>): string {
  const extension = extensionOf(doc.name)
  if (IMAGE_EXTENSIONS.has(extension) || extension === 'md' || extension === 'markdown') {
    return 'bg-hl-3 text-hl-ink'
  }
  if (doc.kind === 'docx') return 'bg-hl-2 text-hl-ink'
  if (doc.kind === 'pdf') return 'bg-hl-1 text-hl-ink'
  return 'bg-hl-3 text-hl-ink'
}

function KindIcon({ doc }: { doc: Pick<StudyDoc, 'kind' | 'name'> }) {
  const extension = extensionOf(doc.name)
  if (IMAGE_EXTENSIONS.has(extension)) {
    return <FileImageIcon className="size-5 shrink-0" aria-hidden="true" />
  }
  if (extension === 'md' || extension === 'markdown') {
    return <FileCodeIcon className="size-5 shrink-0" aria-hidden="true" />
  }
  if (doc.kind === 'docx') {
    return <FileTypeIcon className="size-5 shrink-0" aria-hidden="true" />
  }
  return <FileTextIcon className="size-5 shrink-0" aria-hidden="true" />
}

/** Kind tile shared by DocCard and the preview header (PDF/DOCX/TXT/MD/image). */
export function DocKindTile({
  doc,
  className,
}: {
  doc: Pick<StudyDoc, 'kind' | 'name'>
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      data-slot="doc-kind-tile"
      data-kind={doc.kind}
      className={cn(
        'flex size-11 shrink-0 items-center justify-center rounded-xl border-2 border-foreground/80 shadow-ink',
        kindTileTone(doc),
        className,
      )}
    >
      <KindIcon doc={doc} />
    </span>
  )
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
        data-motion-still="true"
        className={cn(
          'doc-card min-w-0 rounded-xl border-2 border-foreground/70 bg-paper px-2 py-1.5 text-foreground shadow-ink',
          selected && 'border-primary bg-accent/60',
          className,
        )}
      >
        <button
          type="button"
          role="checkbox"
          aria-checked={selected}
          onClick={() => onToggleSelect?.(doc)}
          className="flex min-h-11 w-full min-w-0 items-center gap-2.5 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <DocKindTile doc={doc} className="size-9 rounded-lg shadow-none" />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span
              className="min-w-0 truncate text-sm leading-snug font-semibold text-foreground"
              title={doc.name}
            >
              {doc.name}
            </span>
            <span
              className="min-w-0 truncate text-xs leading-snug text-muted-foreground"
              title={meta}
            >
              {meta}
            </span>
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
      data-motion-still="true"
      className={cn(
        'doc-card relative min-w-0 items-start gap-3 rounded-xl border-2 border-foreground/80 bg-paper px-3 py-3 text-foreground shadow-ink',
        className,
      )}
    >
      <DocKindTile doc={doc} />
      <ItemContent className="min-w-0 gap-1.5">
        <div className="flex min-w-0 flex-col gap-1 pr-11">
          <ItemTitle className="flex w-full max-w-full min-w-0">
            {onOpen ? (
              <button
                type="button"
                title={doc.name}
                onClick={() => onOpen(doc)}
                className="flex min-h-11 min-w-11 max-w-full items-center rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
              >
                <span className="min-w-0 truncate text-sm leading-snug font-semibold text-foreground">
                  {doc.name}
                </span>
              </button>
            ) : (
              <span
                className="min-w-0 truncate text-sm leading-snug font-semibold text-foreground"
                title={doc.name}
              >
                {doc.name}
              </span>
            )}
          </ItemTitle>
          <ItemDescription
            data-slot="doc-meta"
            className="line-clamp-none min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word [overflow-wrap:anywhere]"
          >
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
              <Badge
                variant="outline"
                data-slot="doc-notebook-chip"
                title={notebook.name}
                className="h-auto max-w-full gap-1.5 border-foreground/25 py-0.5 pr-2.5 pl-1 font-hand text-xs font-bold text-foreground"
                style={{ backgroundColor: notebookTint(notebook.colorIndex, 16) }}
              >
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
            {linkedToChat ? (
              <Badge
                variant="outline"
                className="h-auto border-foreground/25 py-0.5 font-hand text-xs font-bold text-muted-foreground"
              >
                {copy.library.linkedToChat}
              </Badge>
            ) : null}
          </div>
        ) : null}
        {onChat || onStartQuiz ? (
          <ItemActions className="mt-1 flex w-full min-w-0 flex-wrap items-center gap-2">
            {onChat ? (
              <Button
                type="button"
                size="sm"
                className="h-auto min-h-11 min-w-0 flex-1 basis-36 gap-1.5 px-3 py-2 whitespace-normal sm:flex-none sm:basis-auto"
                onClick={() => onChat(doc)}
              >
                <MessageCircleIcon data-icon="inline-start" aria-hidden="true" />
                {copy.library.chatWithDoc}
              </Button>
            ) : null}
            {onStartQuiz ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-auto min-h-11 min-w-0 flex-1 basis-36 gap-1.5 px-3 py-2 whitespace-normal sm:flex-none sm:basis-auto"
                onClick={() => onStartQuiz(doc)}
              >
                <ListChecksIcon data-icon="inline-start" aria-hidden="true" />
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
          className="absolute top-1.5 right-1.5 size-11 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          aria-label={copy.library.deleteAria.replace('{name}', doc.name)}
          onClick={() => onDelete(doc)}
        >
          <Trash2Icon aria-hidden="true" />
        </Button>
      ) : null}
    </Item>
  )
}

/** Same paper-card shape as a DocCard, for the Library loading state. */
export function DocCardSkeleton({ className }: { className?: string }) {
  return (
    <Item
      variant="outline"
      size="default"
      aria-hidden="true"
      data-slot="doc-card-skeleton"
      className={cn(
        'min-w-0 items-start gap-3 rounded-xl border-2 border-foreground/70 bg-paper px-3 py-3 shadow-ink',
        className,
      )}
    >
      <Skeleton className="size-11 shrink-0 rounded-xl" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex min-w-0 flex-col gap-1.5 pr-11">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
        <div className="flex min-w-0 flex-wrap gap-1.5">
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
        <div className="flex min-w-0 flex-wrap gap-2">
          <Skeleton className="h-11 w-28 rounded-lg" />
          <Skeleton className="h-11 w-24 rounded-lg" />
        </div>
      </div>
    </Item>
  )
}
