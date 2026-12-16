// src/features/personas/CharactersRoute.tsx, Characters studio grid
// (docs/design-system.md §7): first card "Apna character bana", then the six
// built-ins and the learner's custom characters as shadcn Cards with avatar,
// name, tagline, roast meter and accent band. Custom cards can be edited, set
// as default, duplicated, deleted (confirm; threads fall back to NiNi) and
// exported; built-ins can be remixed. Import accepts pasted JSON or a .json file.
import { useCallback, useId, useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Link } from 'react-router'
import {
  CopyIcon,
  DownloadIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  RefreshCcwIcon,
  Trash2Icon,
  UploadIcon,
  XIcon,
} from 'lucide-react'
import { nanoid } from 'nanoid'
import { toast } from 'sonner'
import { cn } from 'cn'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import type { PersonaConfig } from '@shared/types'
import { EmptyState } from '@/components/layout/EmptyState'
import { PageSection } from '@/components/layout/PageSection'
import { PageShell } from '@/components/layout/PageShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { SidebarTrigger } from '@/components/ui/sidebar-core'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { copy } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'
import { deletePersona, savePersona } from '@/lib/repos/personas'
import { updateThread, useThreads } from '@/lib/repos/threads'
import { useSettings } from '@/stores/settings'
import {
  CharacterCardError,
  MAX_CARD_CHARS,
  exportCharacter,
  importCharacter,
} from './character-card'
import { PersonaAvatar } from './PersonaAvatar'
import { RoastMeter } from './PersonaPicker'
import { usePersonas } from './usePersonas'

const ACCENT_BAND: Record<PersonaConfig['accent'], string> = {
  0: 'bg-hl-1',
  1: 'bg-hl-2',
  2: 'bg-hl-3',
}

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

export type CharacterExportMenuProps = {
  persona: PersonaConfig
  className?: string
}

/** Copy / download the character card JSON for one persona. */
export function CharacterExportMenu({ persona, className }: CharacterExportMenuProps) {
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

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn('min-h-11 px-3', className)}
            aria-label={copy.characters.exportAria.replace('{name}', persona.name)}
          />
        }
      >
        <DownloadIcon data-icon="inline-start" aria-hidden="true" />
        {copy.characters.export}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuGroup>
          <DropdownMenuItem className="min-h-11 gap-2" onClick={copyJson}>
            <CopyIcon aria-hidden="true" />
            <span className="min-w-0">{copy.characters.exportCopy}</span>
          </DropdownMenuItem>
          <DropdownMenuItem className="min-h-11 gap-2" onClick={download}>
            <DownloadIcon aria-hidden="true" />
            <span className="min-w-0">{copy.characters.exportDownload}</span>
          </DropdownMenuItem>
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

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            className={cn('size-11 shrink-0', className)}
            aria-label={copy.characters.moreActionsAria.replace('{name}', persona.name)}
          />
        }
      >
        <MoreHorizontalIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuGroup>
          <DropdownMenuItem
            className="min-h-11 gap-2"
            onClick={() => onDuplicate?.(persona)}
          >
            <CopyIcon aria-hidden="true" />
            <span className="min-w-0">{copy.characters.duplicate}</span>
          </DropdownMenuItem>
          <DropdownMenuItem className="min-h-11 gap-2" onClick={copyJson}>
            <CopyIcon aria-hidden="true" />
            <span className="min-w-0">{copy.characters.exportCopy}</span>
          </DropdownMenuItem>
          <DropdownMenuItem className="min-h-11 gap-2" onClick={download}>
            <DownloadIcon aria-hidden="true" />
            <span className="min-w-0">{copy.characters.exportDownload}</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            className="min-h-11 gap-2"
            onClick={() => onDelete?.(persona)}
          >
            <Trash2Icon aria-hidden="true" />
            <span className="min-w-0">{copy.characters.delete}</span>
          </DropdownMenuItem>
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

/** One character card: accent band, avatar, name, tagline, roast meter and actions. */
export function CharacterCard({
  persona,
  isDefault = false,
  onSetDefault,
  onDuplicate,
  onDelete,
  className,
}: CharacterCardProps) {
  const custom = !persona.builtIn

  return (
    <Card
      data-slot="character-card"
      data-persona-id={persona.id}
      className={cn('flex h-full min-w-0 flex-col gap-0 overflow-hidden py-0', className)}
    >
      <div
        aria-hidden="true"
        className={cn('h-2 w-full shrink-0', ACCENT_BAND[persona.accent] ?? ACCENT_BAND[0])}
      />
      <CardHeader className="min-w-0 gap-2 px-4 pt-4">
        <div className="flex min-w-0 items-start gap-3">
          <PersonaAvatar persona={persona} size="lg" interactive className="size-12 shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <CardTitle className="min-w-0 font-display text-lg leading-tight wrap-break-word">
                {persona.name}
              </CardTitle>
              <Badge variant={custom ? 'hand' : 'secondary'} className="shrink-0">
                {custom ? copy.characters.customTag : copy.characters.builtInTag}
              </Badge>
              {isDefault ? (
                <Badge variant="default" className="shrink-0">
                  {copy.characters.defaultTag}
                </Badge>
              ) : null}
            </div>
            <RoastMeter level={persona.sarcasm} />
          </div>
        </div>
      </CardHeader>
      <CardContent className="min-w-0 flex-1 px-4 pt-3">
        <CardDescription className="min-h-10 min-w-0 text-sm leading-relaxed text-muted-foreground wrap-break-word">
          {persona.tagline}
        </CardDescription>
      </CardContent>
      <CardFooter className="mt-auto flex min-w-0 flex-wrap items-center gap-2 border-t border-border bg-muted/50 px-4 py-3">
        {custom ? (
          <>
            <Button
              variant="default"
              size="sm"
              className="min-h-11 px-3"
              nativeButton={false}
              aria-label={copy.characters.editAria.replace('{name}', persona.name)}
              render={<Link to={`/characters/${encodeURIComponent(persona.id)}`} />}
            >
              <PencilIcon data-icon="inline-start" aria-hidden="true" />
              {copy.characters.edit}
            </Button>
            {isDefault ? (
              <Badge variant="default" className="min-h-9 shrink-0 px-2.5">
                {copy.characters.defaultTag}
              </Badge>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11 px-3"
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
              className="min-h-11 px-3"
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
      </CardFooter>
    </Card>
  )
}

export default function CharactersRoute() {
  const isMobile = useIsMobile()
  const { all } = usePersonas()
  const threads = useThreads()
  const defaultPersonaId = useSettings((state) => state.defaultPersonaId)
  const importFieldId = useId()
  const importFileRef = useRef<HTMLInputElement>(null)

  const customCount = useMemo(
    () => all.filter((persona) => !persona.builtIn).length,
    [all],
  )
  const effectiveDefaultId = all.some((persona) => persona.id === defaultPersonaId)
    ? defaultPersonaId
    : DEFAULT_PERSONA_ID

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

  const importFields = (
    <>
      <Field data-invalid={importError ? true : undefined}>
        <FieldLabel htmlFor={importFieldId}>
          {copy.characters.importPasteLabel}
        </FieldLabel>
        <Textarea
          id={importFieldId}
          value={importText}
          onChange={(event) => {
            setImportText(event.target.value)
            if (importError) setImportError(null)
          }}
          placeholder={copy.characters.importPlaceholder}
          className="min-h-36 max-h-64 overflow-y-auto overscroll-contain font-mono text-base"
          aria-invalid={importError ? true : undefined}
        />
        {importError ? (
          <FieldError>{importError}</FieldError>
        ) : (
          <FieldDescription>{copy.characters.importFileHint}</FieldDescription>
        )}
      </Field>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <input
          ref={importFileRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          data-slot="character-import-file"
          onChange={handleImportFile}
        />
        <Button
          type="button"
          variant="outline"
          className="min-h-11 px-3"
          disabled={importing}
          onClick={() => importFileRef.current?.click()}
        >
          <UploadIcon data-icon="inline-start" aria-hidden="true" />
          {copy.characters.importFile}
        </Button>
        {importFileName ? (
          <span className="min-w-0 truncate text-xs text-muted-foreground">
            {copy.characters.importFileLoaded.replace('{name}', importFileName)}
          </span>
        ) : null}
      </div>
    </>
  )

  const importActions = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 px-4"
        disabled={importing}
        onClick={() => closeImport(false)}
      >
        {copy.characters.importCancel}
      </Button>
      <Button
        type="button"
        className="min-h-11 px-4"
        disabled={importing}
        onClick={handleImport}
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
        <div
          data-slot="character-grid"
          className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <Link
            to="/characters/new"
            aria-label={copy.characters.ctaAria}
            className="group/new-character flex h-full w-full min-w-0 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring"
          >
            <Card className="flex h-full w-full min-h-48 min-w-0 flex-1 flex-col items-center justify-center gap-3 border-2 border-dashed border-border bg-card/40 py-6 text-center transition-colors group-hover/new-character:border-primary group-hover/new-character:bg-muted/40">
              <span
                aria-hidden="true"
                className="flex size-12 shrink-0 items-center justify-center self-center rounded-full border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink"
              >
                <PlusIcon />
              </span>
              <CardHeader className="w-full min-w-0 gap-1 px-4">
                <CardTitle className="min-w-0 font-display text-lg leading-tight wrap-break-word">
                  {copy.characters.cta}
                </CardTitle>
                <CardDescription className="min-w-0 wrap-break-word">
                  {copy.characters.ctaHelper}
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>
          {all.map((persona) => (
            <CharacterCard
              key={persona.id}
              persona={persona}
              isDefault={persona.id === effectiveDefaultId}
              onSetDefault={handleSetDefault}
              onDuplicate={handleDuplicate}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      </PageSection>

      {customCount === 0 ? (
        <EmptyState
          mood="peek"
          title={copy.empty.characters}
          description={copy.characters.emptyDescription}
          actions={
            <Button
              className="min-h-11 px-4"
              nativeButton={false}
              render={<Link to="/characters/new" />}
              aria-label={copy.characters.ctaAria}
            >
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              {copy.characters.cta}
            </Button>
          }
        />
      ) : null}

      {isMobile ? (
        <Drawer open={importOpen} onOpenChange={closeImport} showSwipeHandle>
          <DrawerContent>
            <DrawerHeader className="min-w-0 text-left">
              <DrawerTitle className="font-display text-lg">
                {copy.characters.importTitle}
              </DrawerTitle>
              <DrawerDescription className="min-w-0 wrap-break-word">
                {copy.characters.importDescription}
              </DrawerDescription>
            </DrawerHeader>
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-3 pb-4">
              {importFields}
              {importActions}
            </div>
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={importOpen} onOpenChange={closeImport}>
          <DialogContent
            showCloseButton={false}
            className="max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain sm:max-w-lg"
          >
            <div className="flex min-w-0 items-start justify-between gap-2">
              <DialogHeader className="min-w-0 flex-1 gap-1">
                <DialogTitle className="font-display text-lg">
                  {copy.characters.importTitle}
                </DialogTitle>
                <DialogDescription className="min-w-0 wrap-break-word">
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
            {importFields}
            {importActions}
          </DialogContent>
        </Dialog>
      )}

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
