// src/features/personas/CharactersRoute.tsx, Characters studio cast sheet
// (docs/design-system.md §7): first card is the dashed "Apna character bana"
// invitation, then the six built-ins and the learner's custom characters as
// paper profile cards (accent band, framed live avatar, name, built-in/custom
// tag, default stamp, Kalam role line, tagline, roast meter, 44 px actions).
// Custom cards can be edited, set as default, duplicated, deleted (confirm;
// threads fall back to NiNi) and exported; built-ins can be remixed and
// exported. Import accepts pasted JSON or a .json file in a paper form.
import { useCallback, useId, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import { Link } from 'react-router'
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  RefreshCcwIcon,
  Trash2Icon,
  UploadIcon,
  UsersIcon,
  XIcon,
} from 'lucide-react'
import { motion } from 'motion/react'
import { nanoid } from 'nanoid'
import { toast } from 'sonner'
import { cn } from 'cn'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import type { PersonaConfig } from '@shared/types'
import { personaSampleSrc, voiceIdForPersona } from '@shared/voices'
import { Mascot } from '@/components/brand/Mascot'
import { Sawaal } from '@/components/brand/Sawaal'
import { PageSection } from '@/components/layout/PageSection'
import { PageShell } from '@/components/layout/PageShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { SidebarTrigger } from '@/components/ui/sidebar-core'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { copy } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'
import { duration, ease, useMotionPrefs } from '@/lib/motion'
import { SampleVoiceButton } from '@/features/voice/SampleVoiceButton'
import { deletePersona, savePersona } from '@/lib/repos/personas'
import { updateThread, useThreads } from '@/lib/repos/threads'
import { useSettings } from '@/stores/settings'
import {
  CharacterCardError,
  MAX_CARD_CHARS,
  exportCharacter,
  importCharacter,
  personaAccentBand,
  personaCastRole,
} from './character-card'
import { PersonaAvatar } from './PersonaAvatar'
import { RoastMeter } from './PersonaPicker'
import { usePersonas } from './usePersonas'

function downloadCharacterCard(persona: PersonaConfig): void {
  const json = exportCharacter(persona)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `nini-character-${persona.id || nanoid(6)}.json`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

const PAPER_ACTION_BUTTON =
  'min-h-11 border-2 border-foreground/80 bg-paper px-3 text-foreground whitespace-normal shadow-ink hover:bg-card hover:text-foreground dark:border-foreground/80 dark:bg-paper dark:text-foreground dark:hover:bg-card'
const PAPER_PRIMARY_BUTTON =
  'min-h-11 border-2 border-foreground/80 px-3 whitespace-normal shadow-ink'

type CharacterMenuItemProps = {
  icon: ReactNode
  label: string
  hint?: string
  onClick: () => void
  destructive?: boolean
}

function CharacterMenuItem({
  icon,
  label,
  hint,
  onClick,
  destructive = false,
}: CharacterMenuItemProps) {
  return (
    <DropdownMenuItem
      variant={destructive ? 'destructive' : undefined}
      className="min-h-11 items-start gap-2 py-2 sm:min-h-11"
      onClick={onClick}
    >
      <span aria-hidden="true" className="mt-0.5 shrink-0">
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="min-w-0 font-medium wrap-break-word">{label}</span>
        {hint ? (
          <span className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
            {hint}
          </span>
        ) : null}
      </span>
    </DropdownMenuItem>
  )
}

function useCharacterExportActions(persona: PersonaConfig) {
  const copyJson = useCallback(() => {
    void (async () => {
      try {
        if (typeof navigator === 'undefined' || !navigator.clipboard) {
          throw new Error('clipboard unavailable')
        }
        await navigator.clipboard.writeText(exportCharacter(persona))
        toast.success(copy.characters.exportCopied)
      } catch {
        toast.error(copy.characters.exportFailed)
      }
    })()
  }, [persona])

  const download = useCallback(() => {
    try {
      downloadCharacterCard(persona)
      toast.success(copy.characters.exportDownloaded)
    } catch {
      toast.error(copy.characters.exportFailed)
    }
  }, [persona])

  return { copyJson, download }
}

export type CharacterExportMenuProps = {
  persona: PersonaConfig
  className?: string
}

/** Copy / download the character card JSON for one persona. */
export function CharacterExportMenu({ persona, className }: CharacterExportMenuProps) {
  const { copyJson, download } = useCharacterExportActions(persona)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn(PAPER_ACTION_BUTTON, className)}
            aria-label={copy.characters.exportAria.replace('{name}', persona.name)}
          />
        }
      >
        <DownloadIcon data-icon="inline-start" aria-hidden="true" />
        {copy.characters.export}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 max-w-[calc(100vw-1rem)]">
        <DropdownMenuGroup>
          <CharacterMenuItem
            icon={<CopyIcon aria-hidden="true" />}
            label={copy.characters.exportCopy}
            hint={copy.characters.exportCopyHint}
            onClick={copyJson}
          />
          <CharacterMenuItem
            icon={<DownloadIcon aria-hidden="true" />}
            label={copy.characters.exportDownload}
            hint={copy.characters.exportDownloadHint}
            onClick={download}
          />
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function CharacterMoreMenu({
  persona,
  onDuplicate,
  onDelete,
  className,
}: {
  persona: PersonaConfig
  onDuplicate?: (persona: PersonaConfig) => void
  onDelete?: (persona: PersonaConfig) => void
  className?: string
}) {
  const { copyJson, download } = useCharacterExportActions(persona)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            className={cn(
              'size-11 shrink-0 rounded-lg border-2 border-foreground/80 bg-paper text-foreground shadow-ink hover:bg-card dark:border-foreground/80 dark:bg-paper dark:text-foreground dark:hover:bg-card',
              className,
            )}
            aria-label={copy.characters.moreActionsAria.replace('{name}', persona.name)}
          />
        }
      >
        <MoreHorizontalIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 max-w-[calc(100vw-1rem)]">
        <DropdownMenuGroup>
          <CharacterMenuItem
            icon={<CopyIcon aria-hidden="true" />}
            label={copy.characters.duplicate}
            hint={copy.characters.duplicateHint}
            onClick={() => onDuplicate?.(persona)}
          />
          <CharacterMenuItem
            icon={<CopyIcon aria-hidden="true" />}
            label={copy.characters.exportCopy}
            hint={copy.characters.exportCopyHint}
            onClick={copyJson}
          />
          <CharacterMenuItem
            icon={<DownloadIcon aria-hidden="true" />}
            label={copy.characters.exportDownload}
            hint={copy.characters.exportDownloadHint}
            onClick={download}
          />
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <CharacterMenuItem
            icon={<Trash2Icon aria-hidden="true" />}
            label={copy.characters.delete}
            onClick={() => onDelete?.(persona)}
            destructive
          />
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export type CharacterCardProps = {
  persona: PersonaConfig
  isDefault?: boolean
  onSetDefault?: (persona: PersonaConfig) => void
  onDuplicate?: (persona: PersonaConfig) => void
  onDelete?: (persona: PersonaConfig) => void
  className?: string
}

function DefaultStamp() {
  return (
    <span
      data-slot="character-default-stamp"
      title={copy.characters.defaultStampHint}
      className="inline-flex shrink-0 -rotate-2 items-center rounded-full border-2 border-foreground/80 bg-hl-3 px-2 py-0.5 font-hand text-xs leading-none font-bold text-hl-ink shadow-ink"
    >
      {copy.characters.defaultTag}
    </span>
  )
}

/**
 * One cast-sheet profile card: accent band, framed live avatar, display name,
 * built-in/custom tag, default stamp, Kalam role line, tagline, roast meter
 * and 44 px actions grouped in the paper footer. The card itself is not a
 * button, so inner controls keep their own clicks and focus rings.
 */
export function CharacterCard({
  persona,
  isDefault = false,
  onSetDefault,
  onDuplicate,
  onDelete,
  className,
}: CharacterCardProps) {
  const custom = !persona.builtIn
  const role = personaCastRole(persona)
  const tagline = persona.tagline.trim()

  return (
    <Card
      data-slot="character-card"
      data-persona-id={persona.id}
      data-custom={custom ? 'true' : undefined}
      data-default={isDefault ? 'true' : undefined}
      data-motion-still="true"
      className={cn(
        'flex h-full w-full min-w-0 flex-col gap-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper py-0 text-foreground shadow-ink ring-0 transition-[translate,border-color] duration-150 ease-out motion-reduce:transition-none motion-safe:pointer-fine:hover:-translate-y-0.5',
        className,
      )}
    >
      <div
        aria-hidden="true"
        data-slot="character-accent-band"
        className={cn('h-2.5 w-full shrink-0 border-b-2 border-foreground/80', personaAccentBand(persona.accent))}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3 px-4 pt-4 pb-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            data-slot="character-avatar-frame"
            className="relative flex size-14 shrink-0 items-center justify-center rounded-xl border-2 border-foreground/80 bg-card shadow-ink"
          >
            <PersonaAvatar persona={persona} size="lg" interactive />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h3
              title={persona.name}
              className="min-w-0 font-display text-lg leading-tight text-foreground wrap-break-word"
            >
              {persona.name}
            </h3>
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <Badge variant={custom ? 'hand' : 'secondary'} className="shrink-0">
                {custom ? copy.characters.customTag : copy.characters.builtInTag}
              </Badge>
              {isDefault ? <DefaultStamp /> : null}
            </div>
            {role ? (
              <p
                title={role}
                className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word"
              >
                {role}
              </p>
            ) : null}
          </div>
        </div>
        <p
          title={tagline || undefined}
          className="min-h-10 min-w-0 text-sm leading-relaxed text-muted-foreground wrap-break-word"
        >
          {tagline || copy.characters.noTagline}
        </p>
        <div className="mt-auto flex min-w-0 flex-col gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-hand text-xs leading-none font-bold text-muted-foreground">
              {copy.characters.roastLabel}
            </span>
            <RoastMeter level={persona.sarcasm} />
            <span className="font-hand text-xs leading-none text-muted-foreground tabular-nums">
              {copy.characters.roastValue.replace('{level}', String(persona.sarcasm))}
            </span>
          </div>
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {copy.characters.voiceLine.replace(
                '{voice}',
                copy.voice.presets[voiceIdForPersona(persona)].label,
              )}
            </p>
            <SampleVoiceButton
              playKey={`sample:${persona.id}`}
              src={personaSampleSrc(persona)}
              personaName={persona.name}
              className="min-h-11 px-2.5 text-xs"
            />
          </div>
        </div>
      </div>
      <footer className="mt-auto flex min-w-0 flex-wrap items-center gap-2 border-t-2 border-foreground/60 bg-card/60 px-4 py-3">
        {custom ? (
          <>
            <Button
              variant="default"
              size="sm"
              className={PAPER_PRIMARY_BUTTON}
              nativeButton={false}
              aria-label={copy.characters.editAria.replace('{name}', persona.name)}
              render={<Link to={`/characters/${encodeURIComponent(persona.id)}`} />}
            >
              <PencilIcon data-icon="inline-start" aria-hidden="true" />
              {copy.characters.edit}
            </Button>
            {isDefault ? null : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={PAPER_ACTION_BUTTON}
                aria-label={copy.characters.setDefaultAria.replace('{name}', persona.name)}
                onClick={() => onSetDefault?.(persona)}
              >
                {copy.characters.setDefault}
              </Button>
            )}
            <CharacterMoreMenu
              persona={persona}
              onDuplicate={onDuplicate}
              onDelete={onDelete}
              className="ml-auto"
            />
          </>
        ) : (
          <>
            <Button
              variant="default"
              size="sm"
              className={PAPER_PRIMARY_BUTTON}
              nativeButton={false}
              aria-label={copy.characters.remixAria.replace('{name}', persona.name)}
              render={<Link to={`/characters/new?remix=${encodeURIComponent(persona.id)}`} />}
            >
              <RefreshCcwIcon data-icon="inline-start" aria-hidden="true" />
              {copy.characters.remix}
            </Button>
            <CharacterExportMenu persona={persona} className="ml-auto" />
          </>
        )}
      </footer>
    </Card>
  )
}

const PIXEL_PLUS_ROWS = ['..x..', '..x..', 'xxxxx', '..x..', '..x..'] as const

function PixelPlus() {
  return (
    <span aria-hidden="true" className="grid grid-cols-5 grid-rows-5">
      {PIXEL_PLUS_ROWS.flatMap((row, y) =>
        [...row].map((cell, x) => (
          <span
            key={`${x}-${y}`}
            className={cn('size-1', cell === 'x' ? 'bg-current' : 'bg-transparent')}
          />
        )),
      )}
    </span>
  )
}

export type CharacterCreateCardProps = {
  className?: string
}

/** Dashed paper invitation, always first in the cast sheet. */
export function CharacterCreateCard({ className }: CharacterCreateCardProps) {
  return (
    <article
      data-slot="character-create-card"
      data-motion-still="true"
      className={cn(
        'flex h-full w-full min-w-0 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-foreground/60 bg-paper p-4 text-center text-foreground shadow-ink transition-[translate,border-color] duration-150 ease-out motion-reduce:transition-none motion-safe:pointer-fine:hover:-translate-y-0.5',
        className,
      )}
    >
      <div aria-hidden="true" className="relative">
        <Sawaal
          mood="curious"
          size="xl"
          decorative
          className="border-2 border-foreground/80 shadow-ink after:border-foreground/80"
        />
        <span className="absolute -right-2 -bottom-2 flex size-7 items-center justify-center rounded-md border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink">
          <PixelPlus />
        </span>
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="min-w-0 font-display text-lg leading-tight wrap-break-word">
          {copy.characters.ctaTitle}
        </h3>
        <p className="min-w-0 text-sm leading-relaxed text-muted-foreground wrap-break-word">
          {copy.characters.ctaHelper}
        </p>
      </div>
      <Button
        variant="default"
        size="sm"
        className={PAPER_PRIMARY_BUTTON}
        nativeButton={false}
        aria-label={copy.characters.ctaAria}
        render={<Link to="/characters/new" />}
      >
        <PlusIcon data-icon="inline-start" aria-hidden="true" />
        {copy.characters.cta}
      </Button>
    </article>
  )
}

export type CharacterCustomEmptyHintProps = {
  onImport?: () => void
  className?: string
}

/** Tasteful inline hint below the built-ins when the learner has no custom characters yet. */
export function CharacterCustomEmptyHint({
  onImport,
  className,
}: CharacterCustomEmptyHintProps) {
  return (
    <div
      data-slot="character-custom-empty"
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-xl border-2 border-dashed border-foreground/50 bg-card/40 p-4 sm:flex-row sm:items-center',
        className,
      )}
    >
      <Mascot
        mood="peek"
        size="default"
        decorative
        className="shrink-0 border-2 border-foreground/80 shadow-ink after:border-foreground/80"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="min-w-0 font-hand text-xs leading-none font-bold text-muted-foreground">
          {copy.characters.emptyHintEyebrow}
        </p>
        <p className="min-w-0 font-display text-base leading-tight wrap-break-word">
          {copy.characters.emptyHintTitle}
        </p>
        <p className="min-w-0 text-sm leading-relaxed text-muted-foreground wrap-break-word">
          {copy.characters.emptyHintBody}
        </p>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2 sm:justify-end">
        <Button
          size="sm"
          className={PAPER_PRIMARY_BUTTON}
          nativeButton={false}
          aria-label={copy.characters.ctaAria}
          render={<Link to="/characters/new" />}
        >
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          {copy.characters.cta}
        </Button>
        {onImport ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={PAPER_ACTION_BUTTON}
            aria-label={copy.characters.importAria}
            onClick={onImport}
          >
            <UploadIcon data-icon="inline-start" aria-hidden="true" />
            {copy.characters.import}
          </Button>
        ) : null}
      </div>
    </div>
  )
}

/** Custom-character loading skeleton shown below the built-ins while Dexie resolves. */
export function CharacterCustomLoadingHint({ className }: { className?: string }) {
  return (
    <div
      data-slot="character-custom-loading"
      role="status"
      aria-busy="true"
      className={cn(
        'flex min-w-0 items-center gap-3 rounded-xl border-2 border-dashed border-foreground/50 bg-card/40 p-4',
        className,
      )}
    >
      <Skeleton className="size-11 shrink-0 rounded-full" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Skeleton className="h-4 w-40 max-w-full" />
        <Skeleton className="h-3 w-56 max-w-full" />
        <span className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
          {copy.characters.loading}
        </span>
      </div>
    </div>
  )
}

const CARD_STAGGER_S = 0.03
const CARD_STAGGER_MAX = 6

function CastEntrance({
  index,
  reduced,
  children,
  className,
}: {
  index: number
  reduced: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        reduced
          ? { duration: 0 }
          : {
              duration: duration.base,
              ease: ease.out,
              delay: Math.min(index, CARD_STAGGER_MAX - 1) * CARD_STAGGER_S,
            }
      }
      className={cn('flex h-full min-w-0', className)}
    >
      {children}
    </motion.div>
  )
}

export type CharacterImportDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  importText: string
  onImportTextChange: (value: string) => void
  importError: string | null
  onDismissError: () => void
  importFileName: string | null
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void
  importing: boolean
  onSubmit: () => void
  onCancel: () => void
}

/**
 * Paper-form import dialog: phone bottom Drawer, desktop centred Dialog. All
 * parsing, size checks and saving stay with the caller; this owns only the
 * form presentation, paste/file hints and inline error state.
 */
export function CharacterImportDialog({
  open,
  onOpenChange,
  importText,
  onImportTextChange,
  importError,
  onDismissError,
  importFileName,
  onFileChange,
  importing,
  onSubmit,
  onCancel,
}: CharacterImportDialogProps) {
  const isMobile = useIsMobile()
  const fieldId = useId()
  const hintId = useId()
  const errorId = useId()
  const fileRef = useRef<HTMLInputElement>(null)

  const fields = (
    <>
      <Field data-invalid={importError ? true : undefined} className="min-w-0">
        <FieldLabel htmlFor={fieldId}>{copy.characters.importPasteLabel}</FieldLabel>
        <Textarea
          id={fieldId}
          value={importText}
          onChange={(event) => {
            onImportTextChange(event.target.value)
            if (importError) onDismissError()
          }}
          placeholder={copy.characters.importPlaceholder}
          className="min-h-36 max-h-64 overflow-y-auto overscroll-contain bg-card/50 font-mono text-base"
          aria-invalid={importError ? true : undefined}
          aria-describedby={importError ? errorId : hintId}
        />
        {importError ? (
          <FieldError id={errorId}>{importError}</FieldError>
        ) : (
          <FieldDescription id={hintId}>{copy.characters.importPasteHint}</FieldDescription>
        )}
      </Field>
      <div className="flex min-w-0 flex-col gap-2 rounded-lg border-2 border-dashed border-foreground/40 bg-card/40 p-3">
        <div className="flex min-w-0 items-start gap-2">
          <UploadIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <p className="min-w-0 flex-1 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
            {copy.characters.importFileHint}
          </p>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            data-slot="character-import-file"
            onChange={onFileChange}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={PAPER_ACTION_BUTTON}
            disabled={importing}
            onClick={() => fileRef.current?.click()}
          >
            <UploadIcon data-icon="inline-start" aria-hidden="true" />
            {copy.characters.importFile}
          </Button>
          {importFileName ? (
            <span
              data-slot="character-import-file-loaded"
              className="inline-flex min-w-0 items-center gap-1.5 font-hand text-xs leading-snug font-bold text-foreground"
            >
              <CheckIcon aria-hidden="true" className="size-3.5 shrink-0 text-success" />
              <span className="min-w-0 wrap-break-word">
                {copy.characters.importFileLoaded.replace('{name}', importFileName)}
              </span>
            </span>
          ) : null}
        </div>
      </div>
    </>
  )

  const actions = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 px-4"
        disabled={importing}
        onClick={onCancel}
      >
        {copy.characters.importCancel}
      </Button>
      <Button
        type="button"
        className="min-h-11 border-2 border-foreground/80 px-4 whitespace-normal shadow-ink"
        disabled={importing}
        aria-busy={importing || undefined}
        onClick={onSubmit}
      >
        {importing ? (
          <Spinner className="size-3.5" aria-hidden="true" />
        ) : (
          <UploadIcon data-icon="inline-start" aria-hidden="true" />
        )}
        {importing ? copy.characters.importWorking : copy.characters.importSubmit}
      </Button>
    </div>
  )

  const headerIcon = (
    <span
      aria-hidden="true"
      className="flex size-11 shrink-0 items-center justify-center rounded-xl border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink"
    >
      <UploadIcon className="size-5" />
    </span>
  )

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent className="max-h-[calc(100dvh-1.5rem)] rounded-t-2xl! border-t-2! border-foreground/80 bg-paper text-foreground [--drawer-bleed-background:var(--color-paper)]">
          <div
            data-slot="character-import-form"
            className="flex min-h-0 min-w-0 flex-1 flex-col"
          >
            <div className="flex min-w-0 shrink-0 items-start gap-3 border-b-2 border-foreground/80 bg-paper px-4 pt-2 pb-3">
              {headerIcon}
              <DrawerHeader className="min-w-0 flex-1 gap-0.5 p-0 text-left!">
                <p className="min-w-0 font-hand text-xs leading-none font-bold text-muted-foreground">
                  {copy.characters.importEyebrow}
                </p>
                <DrawerTitle className="min-w-0 font-display text-lg leading-tight wrap-break-word">
                  {copy.characters.importTitle}
                </DrawerTitle>
                <DrawerDescription className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                  {copy.characters.importDescription}
                </DrawerDescription>
              </DrawerHeader>
              <DrawerClose
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    className="size-11 shrink-0"
                    aria-label={copy.common.close}
                  />
                }
              >
                <XIcon aria-hidden="true" />
              </DrawerClose>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 py-4">
              {fields}
            </div>
            <div className="shrink-0 border-t-2 border-foreground/80 bg-paper px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
              {actions}
            </div>
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[calc(100dvh-1.25rem)] w-full max-w-[calc(100%-1.25rem)] flex-col gap-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper p-0 text-foreground shadow-ink ring-0 sm:max-w-lg"
      >
        <div
          data-slot="character-import-form"
          className="flex min-h-0 min-w-0 flex-col"
        >
          <div className="flex min-w-0 shrink-0 items-start gap-3 border-b-2 border-foreground/80 bg-paper px-5 pt-4 pb-3">
            {headerIcon}
            <DialogHeader className="min-w-0 flex-1 gap-0.5 text-left">
              <p className="min-w-0 font-hand text-xs leading-none font-bold text-muted-foreground">
                {copy.characters.importEyebrow}
              </p>
              <DialogTitle className="min-w-0 font-display text-lg leading-tight wrap-break-word">
                {copy.characters.importTitle}
              </DialogTitle>
              <DialogDescription className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                {copy.characters.importDescription}
              </DialogDescription>
            </DialogHeader>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="size-11 shrink-0"
                  aria-label={copy.common.close}
                />
              }
            >
              <XIcon aria-hidden="true" />
            </DialogClose>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
            <div className="flex min-w-0 flex-col gap-4">{fields}</div>
          </div>
          <div className="shrink-0 border-t-2 border-foreground/80 bg-paper px-5 py-3">
            {actions}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default function CharactersRoute() {
  const isMobile = useIsMobile()
  const { all, loaded } = usePersonas()
  const threads = useThreads()
  const defaultPersonaId = useSettings((state) => state.defaultPersonaId)
  const { reduced } = useMotionPrefs()

  const builtInCount = useMemo(
    () => all.filter((persona) => persona.builtIn).length,
    [all],
  )
  const customCount = useMemo(
    () => all.filter((persona) => !persona.builtIn).length,
    [all],
  )
  // While custom characters load, keep an unknown custom default id pending
  // instead of flashing the stamp onto NiNi.
  const effectiveDefaultId = all.some((persona) => persona.id === defaultPersonaId)
    ? defaultPersonaId
    : loaded
      ? DEFAULT_PERSONA_ID
      : defaultPersonaId

  const [deleteTarget, setDeleteTarget] = useState<PersonaConfig | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const [importError, setImportError] = useState<string | null>(null)
  const [importFileName, setImportFileName] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)

  const handleSetDefault = useCallback((persona: PersonaConfig) => {
    try {
      useSettings.getState().set({ defaultPersonaId: persona.id })
      toast.success(copy.characters.defaultSet.replace('{name}', persona.name))
    } catch {
      toast.error(copy.characters.defaultFailed)
    }
  }, [])

  const handleDuplicate = useCallback((persona: PersonaConfig) => {
    void (async () => {
      try {
        const now = Date.now()
        const suffix = ' (copy)'
        const name = `${persona.name.slice(0, Math.max(1, 40 - suffix.length))}${suffix}`
        await savePersona({
          ...persona,
          id: nanoid(),
          name,
          builtIn: false,
          createdAt: now,
          updatedAt: now,
        })
        toast.success(copy.characters.duplicated.replace('{name}', persona.name))
      } catch {
        toast.error(copy.characters.duplicateFailed)
      }
    })()
  }, [])

  const confirmDelete = useCallback(() => {
    void (async () => {
      const target = deleteTarget
      if (!target || deleting) return
      setDeleting(true)
      try {
        // Threads using this character fall back to NiNi: update them explicitly
        // (usePersonas.get and resolvePersona also fall back on their own).
        const affected = threads.filter((thread) => thread.personaId === target.id)
        await Promise.all(
          affected.map((thread) =>
            updateThread(thread.id, { personaId: DEFAULT_PERSONA_ID }),
          ),
        )
        if (useSettings.getState().defaultPersonaId === target.id) {
          useSettings.getState().set({ defaultPersonaId: DEFAULT_PERSONA_ID })
        }
        const removed = await deletePersona(target.id)
        if (removed) toast.success(copy.characters.deleted)
        else toast.error(copy.characters.deleteFailed)
        setDeleteTarget(null)
      } catch {
        toast.error(copy.characters.deleteFailed)
      } finally {
        setDeleting(false)
      }
    })()
  }, [deleteTarget, deleting, threads])

  const openImport = useCallback(() => {
    setImportError(null)
    setImportOpen(true)
  }, [])

  const closeImport = useCallback(
    (open: boolean) => {
      if (importing) return
      setImportOpen(open)
      if (!open) {
        setImportText('')
        setImportError(null)
        setImportFileName(null)
      }
    },
    [importing],
  )

  const handleImportFile = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    // Guard against loading a huge non-card file into memory; valid cards are
    // far smaller even when the avatar pushes the char cap.
    if (file.size > MAX_CARD_CHARS * 4) {
      setImportText('')
      setImportFileName(null)
      setImportError(copy.characters.card.tooBig)
      return
    }
    void (async () => {
      try {
        const text = await file.text()
        setImportText(text)
        setImportFileName(file.name)
        setImportError(null)
      } catch {
        setImportError(copy.characters.importFileReadFailed)
      }
    })()
  }, [])

  const handleImport = useCallback(() => {
    void (async () => {
      if (importing) return
      if (importText.trim().length === 0) {
        setImportError(copy.characters.importEmpty)
        return
      }
      setImportError(null)
      setImporting(true)
      try {
        const imported = importCharacter(importText)
        const saved = await savePersona(imported)
        toast.success(copy.characters.imported.replace('{name}', saved.name))
        setImportOpen(false)
        setImportText('')
        setImportFileName(null)
      } catch (caught) {
        setImportError(
          caught instanceof CharacterCardError
            ? caught.message
            : copy.characters.importFailed,
        )
      } finally {
        setImporting(false)
      }
    })()
  }, [importText, importing])

  const handleImportTextChange = useCallback(
    (value: string) => {
      setImportText(value)
      if (importError) setImportError(null)
    },
    [importError],
  )

  const castSummary = loaded
    ? copy.characters.castSummary
        .replace('{builtIn}', String(builtInCount))
        .replace('{custom}', String(customCount))
    : copy.characters.castSummaryBuiltIns.replace('{builtIn}', String(builtInCount))

  const deleteDescription = deleteTarget
    ? copy.characters.deleteDescription.replace('{name}', deleteTarget.name)
    : ''
  const deleteActions = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 px-4"
        disabled={deleting}
        onClick={() => setDeleteTarget(null)}
      >
        {copy.characters.deleteCancel}
      </Button>
      <Button
        type="button"
        variant="destructive"
        className="min-h-11 px-4"
        disabled={deleting}
        onClick={confirmDelete}
      >
        {copy.characters.deleteConfirm}
      </Button>
    </div>
  )

  return (
    <PageShell
      title={copy.nav.characters}
      back={
        <SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />
      }
      actions={
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 px-3"
          aria-label={copy.characters.importAria}
          onClick={openImport}
        >
          <UploadIcon data-icon="inline-start" aria-hidden="true" />
          {copy.characters.import}
        </Button>
      }
      contentClassName="max-w-5xl"
    >
      <PageSection
        eyebrow={copy.characters.eyebrow}
        title={copy.characters.sectionTitle}
        description={copy.characters.description}
      >
        <div data-slot="cast-sheet" className="flex min-w-0 flex-col gap-3">
          <div
            data-slot="cast-sheet-meta"
            className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-hand text-xs leading-snug text-muted-foreground"
          >
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <UsersIcon aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="min-w-0 wrap-break-word">{castSummary}</span>
            </span>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <span className="min-w-0 wrap-break-word">
              {copy.characters.castSummaryHint}
            </span>
          </div>
          <div
            data-slot="character-grid"
            className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            <CastEntrance index={0} reduced={reduced}>
              <CharacterCreateCard />
            </CastEntrance>
            {all.map((persona, index) => (
              <CastEntrance key={persona.id} index={index + 1} reduced={reduced}>
                <CharacterCard
                  persona={persona}
                  isDefault={persona.id === effectiveDefaultId}
                  onSetDefault={handleSetDefault}
                  onDuplicate={handleDuplicate}
                  onDelete={setDeleteTarget}
                />
              </CastEntrance>
            ))}
          </div>
          {!loaded ? (
            <CharacterCustomLoadingHint />
          ) : customCount === 0 ? (
            <CharacterCustomEmptyHint onImport={openImport} />
          ) : null}
        </div>
      </PageSection>

      <CharacterImportDialog
        open={importOpen}
        onOpenChange={closeImport}
        importText={importText}
        onImportTextChange={handleImportTextChange}
        importError={importError}
        onDismissError={() => setImportError(null)}
        importFileName={importFileName}
        onFileChange={handleImportFile}
        importing={importing}
        onSubmit={handleImport}
        onCancel={() => closeImport(false)}
      />

      {isMobile ? (
        <Drawer
          open={deleteTarget !== null}
          onOpenChange={(open) => {
            if (!open && !deleting) setDeleteTarget(null)
          }}
          showSwipeHandle
        >
          <DrawerContent>
            <DrawerHeader className="min-w-0 text-left">
              <DrawerTitle className="font-display text-lg">
                {copy.characters.deleteTitle}
              </DrawerTitle>
              <DrawerDescription className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">
                {deleteDescription}
              </DrawerDescription>
            </DrawerHeader>
            <div className="px-4 pt-3 pb-4">
              {deleteActions}
            </div>
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog
          open={deleteTarget !== null}
          onOpenChange={(open) => {
            if (!open && !deleting) setDeleteTarget(null)
          }}
        >
          <DialogContent showCloseButton={false} className="sm:max-w-md">
            <div className="flex min-w-0 items-start justify-between gap-2">
              <DialogHeader className="min-w-0 flex-1 gap-1">
                <DialogTitle className="font-display text-lg">
                  {copy.characters.deleteTitle}
                </DialogTitle>
                <DialogDescription className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">
                  {deleteDescription}
                </DialogDescription>
              </DialogHeader>
              <DialogClose
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    className="size-11 shrink-0"
                    aria-label={copy.common.close}
                  />
                }
              >
                <XIcon aria-hidden="true" />
              </DialogClose>
            </div>
            {deleteActions}
          </DialogContent>
        </Dialog>
      )}
    </PageShell>
  )
}
