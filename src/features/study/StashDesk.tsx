// src/features/study/StashDesk.tsx, Mera Stash desk pieces
// (docs/design-system.md §7 Library): the collapsible doc group header
// (folder icon/tint, name, count) and the desk empty scene with the existing
// Stash copy, one upload CTA and the drag/chat hint. The hero character is the
// active cast persona from settings (NiNi fallback), never both at once.
// Presentation only: grouping, docs and callbacks stay in LibraryRoute.
import type { DragEvent, ReactNode } from 'react'
import { motion } from 'motion/react'
import { ChevronRightIcon, FolderIcon, UploadIcon } from 'lucide-react'
import { cn } from 'cn'
import type { PersonaConfig } from '@shared/types'
import { Mascot } from '@/components/brand/Mascot'
import { NotebookIcon } from '@/components/brand/NotebookIcon'
import { ThemeDoodles } from '@/components/experience/ThemeDoodles'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { copy } from '@/copy'
import type { Notebook } from '@/lib/db'
import { duration, ease, useMotionPrefs } from '@/lib/motion'
import { CastAvatar } from '@/features/personas/CastAvatar'
import { activeCastPersona } from '@/features/personas/cast-persona'

export type StashDocGroupProps = {
  title: string
  count: number
  folder?: Pick<Notebook, 'name' | 'emoji' | 'icon' | 'colorIndex'> | null
  children: ReactNode
  className?: string
}

/**
 * Doc group header: folder icon/tint, name, `{n} file` count and a 44 px
 * collapsible trigger. Grouping data (which docs belong here) stays in
 * LibraryRoute; this only presents and collapses the existing list.
 */
export function StashDocGroup({
  title,
  count,
  folder,
  children,
  className,
}: StashDocGroupProps) {
  return (
    <Collapsible
      defaultOpen
      data-slot="stash-doc-group"
      className={cn('flex min-w-0 flex-col gap-2', className)}
    >
      <CollapsibleTrigger
        render={<button type="button" />}
        title={title}
        className="group/stash-group-trigger flex min-h-11 min-w-0 items-center gap-2 rounded-lg border border-border bg-card px-2 py-1.5 text-left outline-none transition-colors hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring"
      >
        {folder ? (
          <NotebookIcon
            icon={folder.icon}
            emoji={folder.emoji}
            colorIndex={folder.colorIndex}
            size="sm"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex size-7 shrink-0 items-center justify-center rounded-[0.6rem] border border-border bg-muted text-muted-foreground"
          >
            <FolderIcon className="size-4" />
          </span>
        )}
        <span className="min-w-0 flex-1 truncate font-hand text-sm font-bold text-foreground">
          {title}
        </span>
        <span
          data-slot="stash-doc-group-count"
          className="shrink-0 rounded-full border border-foreground/20 bg-background px-2 py-0.5 font-hand text-xs font-bold text-muted-foreground tabular-nums"
        >
          {copy.library.docCount.replace('{n}', String(count))}
        </span>
        <ChevronRightIcon
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-aria-expanded/stash-group-trigger:rotate-90 motion-reduce:transition-none"
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="h-(--collapsible-panel-height) min-w-0 overflow-hidden transition-[height] duration-150 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
        <div className="min-w-0 pt-1">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  )
}

type DeskPropProps = {
  reduced: boolean
  delay: number
  className?: string
  children?: ReactNode
}

function DeskProp({ reduced, delay, className, children }: DeskPropProps) {
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: duration.base, ease: ease.out, delay: reduced ? 0 : delay }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

/** Stash desk: paper inbox tray, blank sheet, sticky note, highlighter and the active character. */
function StashDeskScene({
  reduced,
  persona,
}: {
  reduced: boolean
  persona?: PersonaConfig | null
}) {
  const character = activeCastPersona(persona)
  return (
    <div
      data-slot="stash-desk-scene"
      className="relative mx-auto flex w-full max-w-[18rem] min-w-0 items-end justify-center pt-1 pb-3 sm:max-w-[20rem]"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-3 bottom-0 h-2.5 rounded-md border-2 border-foreground/80 bg-sticky shadow-ink"
      />
      <div aria-hidden="true" className="relative flex items-end gap-1.5">
        <DeskProp
          reduced={reduced}
          delay={0}
          className="relative flex h-[4.5rem] w-16 flex-col justify-end rounded-lg border-2 border-dashed border-foreground/70 bg-paper p-1.5 shadow-ink sm:h-[5.5rem] sm:w-20"
        >
          <span className="absolute inset-x-2 top-1.5 h-7 rounded-sm border-2 border-foreground/60 bg-card" />
          <span className="absolute inset-x-3 top-3.5 h-0.5 rounded-full bg-rule" />
          <span className="absolute inset-x-3 top-5 h-0.5 rounded-full bg-rule" />
          <span className="relative block h-1 w-2/3 rounded-full bg-rule" />
          <span className="relative mt-1 block h-1 w-1/2 rounded-full bg-rule" />
        </DeskProp>
        <DeskProp
          reduced={reduced}
          delay={0.03}
          className="relative -ml-4 flex size-10 -rotate-6 flex-col justify-end gap-1 rounded-[4px] border-2 border-foreground/70 bg-sticky p-1.5 shadow-ink sm:size-11"
        >
          <span className="block h-0.5 w-full rounded-full bg-foreground/30" />
          <span className="block h-0.5 w-2/3 rounded-full bg-foreground/30" />
        </DeskProp>
        <DeskProp
          reduced={reduced}
          delay={0.06}
          className="relative h-3 w-12 rotate-6 rounded-[2px] bg-hl-2/80"
        />
      </div>
      <DeskProp reduced={reduced} delay={0.09} className="relative -mb-1 -ml-3 sm:-ml-4">
        {character ? (
          <CastAvatar
            persona={character}
            className="size-20 border-2 border-foreground/80 shadow-ink after:border-foreground/80 sm:size-24"
          />
        ) : (
          <Mascot
            mood="curious"
            size="xl"
            interactive
            className="size-20 border-2 border-foreground/80 shadow-ink after:border-foreground/80 sm:size-24"
          />
        )}
      </DeskProp>
    </div>
  )
}

export type StashDeskEmptyProps = {
  title: string
  description: string
  hint: string
  cta: string
  uploading?: boolean
  onUpload: () => void
  /** Active character from settings; NiNi is used when omitted or default. */
  persona?: PersonaConfig | null
  dragging?: boolean
  onDragOver?: (event: DragEvent<HTMLDivElement>) => void
  onDragLeave?: (event: DragEvent<HTMLDivElement>) => void
  onDrop?: (event: DragEvent<HTMLDivElement>) => void
  className?: string
}

/**
 * Empty Mera Stash: desk scene starring the active character (NiNi by
 * default) with the existing Stash copy, the drag/chat hint and one upload
 * CTA. Theme doodles sit quietly behind.
 */
export function StashDeskEmpty({
  title,
  description,
  hint,
  cta,
  uploading = false,
  onUpload,
  persona,
  dragging = false,
  onDragOver,
  onDragLeave,
  onDrop,
  className,
}: StashDeskEmptyProps) {
  const { reduced } = useMotionPrefs()
  const character = activeCastPersona(persona)
  return (
    <Empty
      data-slot="empty-state"
      data-doodles="true"
      data-character={character?.id}
      data-dragover={dragging ? 'true' : undefined}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={cn(
        'stash-inbox relative isolate min-w-0 overflow-hidden border border-dashed border-border/70 bg-card/40 px-4 py-8',
        className,
      )}
    >
      <ThemeDoodles
        scene="empty"
        className="pointer-events-none absolute inset-0 z-0 opacity-30"
      />
      <EmptyHeader className="relative z-10 max-w-md min-w-0 gap-2">
        <EmptyMedia className="mb-1 w-full">
          <StashDeskScene reduced={reduced} persona={character} />
        </EmptyMedia>
        <EmptyTitle className="min-w-0 font-display text-xl leading-snug wrap-break-word">
          {title}
        </EmptyTitle>
        <EmptyDescription className="min-w-0 wrap-break-word">{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="relative z-10 max-w-md min-w-0 gap-2.5">
        <p
          data-slot="stash-empty-hint"
          className="min-w-0 font-hand text-sm leading-snug text-muted-foreground wrap-break-word"
        >
          {hint}
        </p>
        <Button
          type="button"
          className="min-h-11 px-4 whitespace-normal"
          disabled={uploading}
          onClick={onUpload}
        >
          <UploadIcon data-icon="inline-start" aria-hidden="true" />
          {cta}
        </Button>
      </EmptyContent>
    </Empty>
  )
}
