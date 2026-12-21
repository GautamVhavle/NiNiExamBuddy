// src/features/folders/FolderWorkspace.tsx, presentational pieces of the folder
// workspace (`/f/:folderId`, docs/design-system.md §7): tinted folder cover,
// paper section tabs with count badges, subfolder cards, sticky-note empty
// state, Brief paper editor and the tab-panel fade. Data, routes and save
// callbacks stay in FolderRoute; this file only renders.
import type { ReactNode } from 'react'
import { useId } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import {
  ArrowLeftIcon,
  ChevronRightIcon,
  LoaderCircleIcon,
  MessageCircleIcon,
  MessageSquarePlusIcon,
  NotebookPenIcon,
  UploadIcon,
} from 'lucide-react'
import { LIMITS } from '@shared/limits'
import { cn } from 'cn'
import { NotebookIcon } from '@/components/brand/NotebookIcon'
import { Button, buttonVariants } from '@/components/ui/button'
import { TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { copy } from '@/copy'
import type { Notebook } from '@/lib/db'
import { duration, ease, useMotionPrefs } from '@/lib/motion'
import { notebookTint } from '@/lib/notebook-style'

export type FolderVisual = Pick<Notebook, 'icon' | 'emoji' | 'colorIndex'>

export type FolderWithId = FolderVisual & Pick<Notebook, 'id' | 'name'>

const TAB_TRIGGER_CLASS = cn(
  'relative h-auto min-h-11 min-w-0 flex-1 gap-1.5 rounded-t-lg rounded-b-none border-2 border-b-0 border-transparent px-2 pt-1.5 pb-2 font-hand text-sm leading-tight font-bold whitespace-nowrap text-muted-foreground',
  'transition-[color,background-color,border-color] duration-150 ease-out hover:bg-paper/80 hover:text-foreground',
  'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring',
  'data-active:border-foreground/70 data-active:bg-paper data-active:text-foreground data-active:shadow-none',
  'motion-reduce:transition-none after:hidden',
  '[&[data-active]_.folder-tab-indicator]:opacity-100 [&[data-active]_.folder-tab-count]:border-foreground/40 [&[data-active]_.folder-tab-count]:text-foreground',
  'sm:flex-none sm:px-3.5',
)

export type FolderCoverProps = {
  folder: FolderWithId
  chatCount: number
  parent?: Pick<Notebook, 'id' | 'name'> | null
  newChatTo: string
  className?: string
}

/**
 * Folder cover strip: tinted with the folder's `notebookTint`, big icon tile,
 * full name, chat count pill, parent breadcrumb back link and the existing
 * new-chat CTA. The sticky PageShell header keeps the compact icon, name and
 * actions menu so nothing jumps while tabs switch.
 */
export function FolderCover({
  folder,
  chatCount,
  parent = null,
  newChatTo,
  className,
}: FolderCoverProps) {
  return (
    <div
      data-slot="folder-cover"
      className={cn(
        'relative flex min-w-0 flex-col gap-2.5 overflow-hidden rounded-2xl border-2 p-3 pt-4 text-sidebar-foreground shadow-ink sm:p-4 sm:pt-5',
        className,
      )}
      style={{
        backgroundColor: notebookTint(folder.colorIndex, 10),
        borderColor: notebookTint(folder.colorIndex, 40),
      }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
        style={{ backgroundColor: notebookTint(folder.colorIndex, 36) }}
      />
      {parent ? (
        <Link
          to={`/f/${parent.id}`}
          className="inline-flex min-h-11 w-fit max-w-full min-w-0 items-center gap-1.5 self-start rounded-lg px-1.5 font-hand text-sm font-bold text-muted-foreground outline-none transition-colors hover:bg-paper/80 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
        >
          <ArrowLeftIcon aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 truncate">{parent.name}</span>
        </Link>
      ) : null}
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <NotebookIcon
          icon={folder.icon}
          emoji={folder.emoji}
          colorIndex={folder.colorIndex}
          size="lg"
          className="size-14 rounded-2xl border-2 text-2xl shadow-ink sm:size-16 sm:text-3xl"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="min-w-0 font-display text-xl leading-tight text-foreground wrap-break-word [overflow-wrap:anywhere] sm:text-2xl">
            {folder.name}
          </p>
          <span
            data-slot="folder-cover-count"
            className="inline-flex w-fit max-w-full items-center gap-1.5 rounded-full border border-foreground/25 bg-paper px-2.5 py-0.5 font-hand text-xs leading-none font-bold text-foreground tabular-nums"
          >
            <MessageCircleIcon aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="min-w-0 wrap-break-word">
              {copy.notebooks.countLabel.replace('{count}', String(chatCount))}
            </span>
          </span>
        </div>
        <Link
          to={newChatTo}
          className={buttonVariants({
            className:
              'min-h-11 w-full shrink-0 px-4 whitespace-normal sm:ml-auto sm:w-auto',
          })}
        >
          <MessageSquarePlusIcon data-icon="inline-start" aria-hidden="true" />
          {copy.folders.newChatHere}
        </Link>
      </div>
    </div>
  )
}

function FolderTabCount({ count }: { count: number }) {
  return (
    <span
      aria-hidden="true"
      data-slot="folder-tab-count"
      className="folder-tab-count inline-flex min-w-5 shrink-0 items-center justify-center rounded-full border border-foreground/20 bg-background px-1.5 py-0.5 font-hand text-xs leading-none font-bold text-muted-foreground tabular-nums transition-colors duration-150 ease-out motion-reduce:transition-none"
    >
      {count}
    </span>
  )
}

function FolderTabIndicator() {
  return (
    <span
      aria-hidden="true"
      className="folder-tab-indicator pointer-events-none absolute inset-x-2 bottom-0.5 h-1 rounded-full bg-hl-1 opacity-0 transition-opacity duration-150 ease-out motion-reduce:transition-none"
    />
  )
}

export type FolderTabsBarProps = {
  chatCount: number
  fileCount: number
  className?: string
}

/**
 * Paper index tabs for the folder sections. Keeps the shared `TabsList` and
 * `TabsTrigger` primitives (Base UI arrow-key navigation, `aria-label` from
 * `copy.folders.tabsLabel`) and adds count badges plus a highlighter underline
 * on the active tab.
 */
export function FolderTabsBar({ chatCount, fileCount, className }: FolderTabsBarProps) {
  return (
    <TabsList
      aria-label={copy.folders.tabsLabel}
      className={cn(
        'flex h-auto! min-h-12 w-full min-w-0 flex-wrap items-stretch justify-start gap-1 rounded-none border-b-2 border-foreground/20 bg-transparent p-0 pb-0 text-muted-foreground',
        className,
      )}
    >
      <TabsTrigger
        value="chats"
        aria-label={copy.folders.tabChatsAria.replace('{count}', String(chatCount))}
        className={TAB_TRIGGER_CLASS}
      >
        <span className="min-w-0 truncate">{copy.folders.tabChats}</span>
        <FolderTabCount count={chatCount} />
        <FolderTabIndicator />
      </TabsTrigger>
      <TabsTrigger
        value="files"
        aria-label={copy.folders.tabFilesAria.replace('{count}', String(fileCount))}
        className={TAB_TRIGGER_CLASS}
      >
        <span className="min-w-0 truncate">{copy.folders.tabFiles}</span>
        <FolderTabCount count={fileCount} />
        <FolderTabIndicator />
      </TabsTrigger>
      <TabsTrigger value="brief" className={TAB_TRIGGER_CLASS}>
        <span className="min-w-0 truncate">{copy.folders.tabBrief}</span>
        <FolderTabIndicator />
      </TabsTrigger>
    </TabsList>
  )
}

export type FolderSubfolderCardProps = {
  folder: FolderWithId
  chatCount: number
  className?: string
}

/** One subfolder paper card: tinted spine, folder icon, name and chat count. */
export function FolderSubfolderCard({
  folder,
  chatCount,
  className,
}: FolderSubfolderCardProps) {
  return (
    <li data-slot="folder-child-card" className={cn('min-w-0', className)}>
      <Link
        to={`/f/${folder.id}`}
        data-motion-still="true"
        className="relative flex min-h-16 min-w-0 items-center gap-2.5 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper py-2 pr-2.5 pl-4 text-left text-foreground shadow-ink outline-none transition-[translate,border-color,background-color] duration-150 ease-out hover:border-primary/70 hover:bg-card focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring motion-safe:active:translate-y-px motion-safe:active:shadow-none motion-safe:pointer-fine:hover:-translate-y-0.5 motion-reduce:transition-none"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1.5"
          style={{ backgroundColor: notebookTint(folder.colorIndex, 38) }}
        />
        <NotebookIcon
          icon={folder.icon}
          emoji={folder.emoji}
          colorIndex={folder.colorIndex}
          size="md"
        />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span
            title={folder.name}
            className="min-w-0 line-clamp-2 text-sm leading-snug font-semibold text-foreground wrap-break-word [overflow-wrap:anywhere]"
          >
            {folder.name}
          </span>
          <span className="min-w-0 truncate font-hand text-xs font-bold text-muted-foreground">
            {copy.notebooks.countLabel.replace('{count}', String(chatCount))}
          </span>
        </span>
        <ChevronRightIcon
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground"
        />
      </Link>
    </li>
  )
}

export type FolderEmptyNoteProps = {
  folder: FolderVisual
  newChatTo: string
  onAddFiles: () => void
  className?: string
}

/** Sticky-note hint for an empty folder with the two existing next actions. */
export function FolderEmptyNote({
  folder,
  newChatTo,
  onAddFiles,
  className,
}: FolderEmptyNoteProps) {
  return (
    <div
      data-slot="folder-empty"
      className={cn(
        'relative mx-auto flex w-full max-w-md min-w-0 flex-col items-center gap-3 rounded-[6px] border-2 border-foreground/80 bg-sticky px-4 py-6 text-center text-foreground shadow-ink',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 left-1/2 h-3.5 w-16 max-w-[50%] -translate-x-1/2 -rotate-2 rounded-[2px] border border-foreground/25 bg-hl-3/80"
      />
      <NotebookIcon
        icon={folder.icon}
        emoji={folder.emoji}
        colorIndex={folder.colorIndex}
        size="lg"
        className="size-12 rounded-2xl border-2 text-xl shadow-ink"
      />
      <p className="max-w-sm min-w-0 font-hand text-base leading-relaxed font-bold text-foreground wrap-break-word">
        {copy.folders.empty}
      </p>
      <div className="flex w-full min-w-0 flex-wrap items-center justify-center gap-2">
        <Link
          to={newChatTo}
          className={buttonVariants({
            className: 'min-h-11 w-full px-4 whitespace-normal sm:w-auto',
          })}
        >
          <MessageSquarePlusIcon data-icon="inline-start" aria-hidden="true" />
          {copy.folders.newChatHere}
        </Link>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full px-4 whitespace-normal sm:w-auto"
          onClick={onAddFiles}
        >
          <UploadIcon data-icon="inline-start" aria-hidden="true" />
          {copy.folders.addFiles}
        </Button>
      </div>
    </div>
  )
}

export type FolderBriefEditorProps = {
  value: string
  onChange: (value: string) => void
  dirty: boolean
  saving: boolean
  onSave: () => void
  className?: string
}

/**
 * Paper note Brief editor: 600 char limit, live counter, helper title and
 * helper line, disabled save until edited, spinner label while saving. Save
 * call and persistence stay with the owner.
 */
export function FolderBriefEditor({
  value,
  onChange,
  dirty,
  saving,
  onSave,
  className,
}: FolderBriefEditorProps) {
  const textareaId = useId()
  const helpTitleId = useId()
  const helpId = useId()
  const count = value.length
  const max = LIMITS.folderBriefChars

  return (
    <div
      data-slot="folder-brief"
      className={cn(
        'relative flex min-w-0 flex-col gap-3 rounded-2xl border-2 border-foreground/80 bg-paper p-3.5 text-foreground shadow-ink sm:p-4',
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink"
        >
          <NotebookPenIcon className="size-5" />
        </span>
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <label
            htmlFor={textareaId}
            className="min-w-0 text-sm font-semibold text-foreground wrap-break-word"
          >
            {copy.folders.briefLabel}
          </label>
          <span
            data-slot="folder-brief-count"
            className="shrink-0 rounded-full border border-foreground/20 bg-background px-2 py-0.5 font-hand text-xs leading-none font-bold text-muted-foreground tabular-nums"
            aria-hidden="true"
          >
            {count}/{max}
          </span>
        </div>
      </div>
      <Textarea
        id={textareaId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={max}
        placeholder={copy.folders.briefPlaceholder}
        rows={5}
        aria-describedby={`${helpTitleId} ${helpId}`}
        className="min-h-32 rounded-xl border-2 border-foreground/50 bg-background/70 px-3 py-2.5 text-base leading-relaxed text-foreground shadow-none placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring"
      />
      <div className="flex min-w-0 flex-col gap-0.5 rounded-xl border border-dashed border-foreground/25 bg-card/50 px-3 py-2 sm:flex-row sm:items-baseline sm:gap-2">
        <p
          id={helpTitleId}
          className="shrink-0 font-hand text-xs leading-snug font-bold text-foreground"
        >
          {copy.folders.briefHelpTitle}
        </p>
        <p
          id={helpId}
          className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word"
        >
          {copy.folders.briefHelp}
        </p>
      </div>
      <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          className="min-h-11 px-4 whitespace-normal"
          disabled={!dirty || saving}
          aria-busy={saving || undefined}
          onClick={onSave}
        >
          {saving ? (
            <LoaderCircleIcon
              data-icon="inline-start"
              aria-hidden="true"
              className="animate-spin motion-reduce:animate-none"
            />
          ) : (
            <NotebookPenIcon data-icon="inline-start" aria-hidden="true" />
          )}
          {saving ? copy.folders.briefSaving : copy.notebooks.save}
        </Button>
      </div>
    </div>
  )
}

export type FolderTabPanelProps = {
  children: ReactNode
  className?: string
}

/** Tab content entrance: 6 px rise + fade, fade only under reduced motion. */
export function FolderTabPanel({ children, className }: FolderTabPanelProps) {
  const { reduced } = useMotionPrefs()
  return (
    <motion.div
      data-slot="folder-tab-panel"
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: duration.base, ease: ease.out }}
      className={cn('min-w-0', className)}
    >
      {children}
    </motion.div>
  )
}
