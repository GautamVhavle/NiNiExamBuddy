// Sidebar destinations for the studio tools: Games, Cheat sheets,
// Visualisations and Flashcards. Each page shares StudioExplorer for folder
// organisation and opens items in the global full-screen StudioViewerHost.
import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  DownloadIcon,
  FolderIcon,
  Gamepad2Icon,
  MoreHorizontalIcon,
  NotebookPenIcon,
  PlayIcon,
  PlusIcon,
  PresentationIcon,
  SparklesIcon,
  SquareStackIcon,
  Trash2Icon,
} from 'lucide-react'
import { toast } from 'sonner'
import type { VisualMode } from '@shared/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { PageSection } from '@/components/layout/PageSection'
import { PageShell } from '@/components/layout/PageShell'
import { SidebarTrigger } from '@/components/ui/sidebar-core'
import { copy } from '@/copy'
import type {
  CheatSheetRecord,
  FlashcardDeckRecord,
  GameRecord,
  StudioFolder,
  StudioKind,
  VisualRecord,
} from '@/lib/db'
import {
  deleteCheatSheet,
  deleteFlashcardDeck,
  deleteGame,
  deleteVisual,
  updateCheatSheet,
  updateFlashcardDeck,
  updateGame,
  updateVisual,
  useCheatSheetsState,
  useFlashcardDecksState,
  useGamesState,
  useStudioFoldersState,
  useVisualsState,
} from '@/lib/repos/studio'
import { useStudioViewer } from '@/stores/studio-viewer'
import { downloadArtifactHtml } from './game-export'
import { StudioCreateDialog } from './StudioCreateDialog'
import { StudioExplorer } from './StudioExplorer'
import type { StudioCardHelpers } from './StudioExplorer'
import { VisualSheet } from './VisualSheet'

const DATE_FORMAT = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' })

function updatedLabel(timestamp: number): string {
  return copy.studio.common.updatedOn.replace('{date}', DATE_FORMAT.format(new Date(timestamp)))
}

type MenuItem = {
  label: string
  icon: ReactNode
  onClick: () => void
  destructive?: boolean
}

function StudioCardMenu({ title, items }: { title: string; items: MenuItem[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="size-11 shrink-0"
            aria-label={copy.studio.common.itemOptionsAria.replace('{name}', title)}
          />
        }
      >
        <MoreHorizontalIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuGroup>
          {items.map((item) => (
            <DropdownMenuItem
              key={item.label}
              variant={item.destructive ? 'destructive' : undefined}
              className="min-h-11 gap-2"
              onClick={item.onClick}
            >
              {item.icon}
              <span className="min-w-0">{item.label}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function CardShell({
  kind,
  children,
}: {
  kind: StudioKind
  children: ReactNode
}) {
  return (
    <article
      data-slot="studio-card"
      data-studio-card={kind}
      className="flex h-full min-w-0 w-full flex-col gap-2.5 rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/45"
    >
      {children}
    </article>
  )
}

function GameCard({
  game,
  folder,
  onOpen,
  onMove,
  onDelete,
}: {
  game: GameRecord
  folder: StudioFolder | null
  onOpen: () => void
  onMove: () => void
  onDelete: () => void
}) {
  const t = copy.studio.games
  const playAria = t.playAria.replace('{name}', game.title)
  const menuItems: MenuItem[] = [
    { label: t.play, icon: <PlayIcon aria-hidden="true" />, onClick: onOpen },
    {
      label: t.export,
      icon: <DownloadIcon aria-hidden="true" />,
      onClick: () => {
        try {
          downloadArtifactHtml(game, 'nini-game')
          toast.success(copy.studio.gamePlayer.exported)
        } catch {
          toast.error(copy.studio.gamePlayer.exportFailed)
        }
      },
    },
    {
      label: copy.studio.common.move,
      icon: <FolderIcon aria-hidden="true" />,
      onClick: onMove,
    },
    {
      label: copy.studio.common.delete,
      icon: <Trash2Icon aria-hidden="true" />,
      onClick: onDelete,
      destructive: true,
    },
  ]
  return (
    <CardShell kind="game">
      <div className="flex min-w-0 items-start gap-1">
        <button
          type="button"
          onClick={onOpen}
          aria-label={playAria}
          className="flex min-w-0 flex-1 items-start gap-2.5 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink"
          >
            <Gamepad2Icon className="size-5" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="min-w-0 line-clamp-2 font-display text-base leading-tight text-foreground wrap-break-word">
              {game.title}
            </span>
            <span className="min-w-0 truncate font-hand text-xs text-muted-foreground">
              {[
                game.topic && game.topic !== game.title ? game.topic : '',
                folder ? folder.name : (game.meta?.artStyle ?? ''),
              ]
                .filter((part) => part.length > 0)
                .join(' · ')}
            </span>
          </span>
        </button>
        <StudioCardMenu title={game.title} items={menuItems} />
      </div>
      <p className="min-w-0 line-clamp-2 text-sm leading-snug text-muted-foreground wrap-break-word">
        {game.description || t.noDescription}
      </p>
      <div className="mt-auto flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <Badge variant="secondary" className="shrink-0 font-hand">
            {copy.studio.device.badge[game.device]}
          </Badge>
          {game.meta?.mechanic ? (
            <Badge variant="outline" className="min-w-0 max-w-full truncate font-hand">
              {game.meta.mechanic}
            </Badge>
          ) : null}
          {game.meta?.artStyle ? (
            <Badge variant="outline" className="min-w-0 max-w-full truncate font-hand">
              {game.meta.artStyle}
            </Badge>
          ) : null}
          {game.revisions > 0 ? (
            <Badge variant="hand" className="shrink-0 font-hand">
              {t.revisionsBadge.replace('{n}', String(game.revisions))}
            </Badge>
          ) : null}
          <span className="ml-auto shrink-0 font-hand text-[0.68rem] text-muted-foreground">
            {updatedLabel(game.updatedAt)}
          </span>
        </div>
        <Button
          type="button"
          className="min-h-11 w-full gap-1.5"
          aria-label={playAria}
          onClick={onOpen}
        >
          <PlayIcon data-icon="inline-start" aria-hidden="true" />
          {t.play}
        </Button>
      </div>
    </CardShell>
  )
}

function CheatSheetCard({
  sheet,
  folder,
  onOpen,
  onMove,
  onDelete,
}: {
  sheet: CheatSheetRecord
  folder: StudioFolder | null
  onOpen: () => void
  onMove: () => void
  onDelete: () => void
}) {
  const t = copy.studio.cheatSheets
  const openAria = t.openAria.replace('{name}', sheet.title)
  const hook = sheet.data?.hook ?? sheet.meta?.description ?? ''
  const menuItems: MenuItem[] = [
    { label: t.open, icon: <NotebookPenIcon aria-hidden="true" />, onClick: onOpen },
    ...(sheet.html
      ? [
          {
            label: copy.studio.common.exportHtml,
            icon: <DownloadIcon aria-hidden="true" />,
            onClick: () => {
              try {
                downloadArtifactHtml({ title: sheet.title, html: sheet.html ?? '' }, 'nini-cheatsheet')
                toast.success(copy.studio.common.exported)
              } catch {
                toast.error(copy.studio.common.exportFailed)
              }
            },
          },
        ]
      : []),
    {
      label: copy.studio.common.move,
      icon: <FolderIcon aria-hidden="true" />,
      onClick: onMove,
    },
    {
      label: copy.studio.common.delete,
      icon: <Trash2Icon aria-hidden="true" />,
      onClick: onDelete,
      destructive: true,
    },
  ]
  return (
    <CardShell kind="cheatsheet">
      <div className="flex min-w-0 items-start gap-1">
        <button
          type="button"
          onClick={onOpen}
          aria-label={openAria}
          className="flex min-w-0 flex-1 items-start gap-2.5 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-sticky text-foreground shadow-ink"
          >
            <NotebookPenIcon className="size-5" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="min-w-0 line-clamp-2 font-display text-base leading-tight text-foreground wrap-break-word">
              {sheet.title}
            </span>
            <span className="min-w-0 truncate font-hand text-xs text-muted-foreground">
              {[
                sheet.topic && sheet.topic !== sheet.title ? sheet.topic : '',
                folder ? folder.name : (sheet.meta?.artStyle ?? ''),
              ]
                .filter((part) => part.length > 0)
                .join(' · ')}
            </span>
          </span>
        </button>
        <StudioCardMenu title={sheet.title} items={menuItems} />
      </div>
      {hook ? (
        <p className="min-w-0 line-clamp-3 rounded-md border-l-4 border-margin bg-hl-1/35 px-2 py-1.5 text-xs leading-snug font-medium text-foreground wrap-break-word">
          {hook}
        </p>
      ) : null}
      <div className="mt-auto flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {sheet.data ? (
            <>
              <Badge variant="secondary" className="shrink-0 font-hand">
                {t.sectionsBadge.replace('{n}', String(sheet.data.sections.length))}
              </Badge>
              {sheet.data.formulas.length > 0 ? (
                <Badge variant="hand" className="shrink-0 font-hand">
                  {t.formulasBadge.replace('{n}', String(sheet.data.formulas.length))}
                </Badge>
              ) : null}
            </>
          ) : null}
          {sheet.meta?.artStyle ? (
            <Badge variant="outline" className="min-w-0 max-w-full truncate font-hand">
              {sheet.meta.artStyle}
            </Badge>
          ) : null}
          <span className="ml-auto shrink-0 font-hand text-[0.68rem] text-muted-foreground">
            {updatedLabel(sheet.updatedAt)}
          </span>
        </div>
        <Button
          type="button"
          className="min-h-11 w-full gap-1.5"
          aria-label={openAria}
          onClick={onOpen}
        >
          <NotebookPenIcon data-icon="inline-start" aria-hidden="true" />
          {t.open}
        </Button>
      </div>
    </CardShell>
  )
}

function VisualCard({
  visual,
  folder,
  onOpen,
  onMove,
  onDelete,
  onRequestProfessional,
}: {
  visual: VisualRecord
  folder: StudioFolder | null
  onOpen: () => void
  onMove: () => void
  onDelete: () => void
  onRequestProfessional?: () => void
}) {
  const t = copy.studio.visuals
  const v = copy.studio.visualViewer
  const openAria = t.openAria.replace('{name}', visual.title)
  const subtitle = visual.data?.subtitle ?? visual.meta?.description ?? ''
  const menuItems: MenuItem[] = [
    { label: t.open, icon: <PresentationIcon aria-hidden="true" />, onClick: onOpen },
    ...(visual.html
      ? [
          {
            label: copy.studio.common.exportHtml,
            icon: <DownloadIcon aria-hidden="true" />,
            onClick: () => {
              try {
                downloadArtifactHtml({ title: visual.title, html: visual.html ?? '' }, 'nini-visual')
                toast.success(copy.studio.common.exported)
              } catch {
                toast.error(copy.studio.common.exportFailed)
              }
            },
          },
        ]
      : []),
    ...(visual.mode === 'nini' && onRequestProfessional
      ? [
          {
            label: v.makeProfessional,
            icon: <SparklesIcon aria-hidden="true" />,
            onClick: onRequestProfessional,
          },
        ]
      : []),
    {
      label: copy.studio.common.move,
      icon: <FolderIcon aria-hidden="true" />,
      onClick: onMove,
    },
    {
      label: copy.studio.common.delete,
      icon: <Trash2Icon aria-hidden="true" />,
      onClick: onDelete,
      destructive: true,
    },
  ]
  return (
    <CardShell kind="visual">
      <button
        type="button"
        onClick={onOpen}
        aria-label={openAria}
        className="flex min-w-0 flex-col gap-2 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
      >
        {visual.html ? (
          <div
            aria-hidden="true"
            className="pointer-events-none flex aspect-video w-full min-w-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-hl-2/25 p-2"
          >
            <div className="flex min-w-0 flex-col items-center gap-1 text-center">
              <PresentationIcon className="size-7 text-hl-ink" />
              {visual.meta?.artStyle ? (
                <span className="max-w-full truncate font-hand text-[0.68rem] font-bold text-foreground">
                  {visual.meta.artStyle}
                </span>
              ) : null}
            </div>
          </div>
        ) : (
          <div
            aria-hidden="true"
            className="pointer-events-none w-full min-w-0 select-none overflow-hidden rounded-lg border border-border bg-muted/30 p-1"
          >
            <div className="overflow-hidden rounded-md [&_.visual-sheet]:rounded-md [&_.visual-sheet]:border [&_.visual-sheet]:border-border [&_.visual-sheet]:shadow-none">
              <VisualSheet visual={visual} />
            </div>
          </div>
        )}
        <span className="flex min-w-0 flex-col gap-0.5 px-0.5">
          <span className="min-w-0 line-clamp-2 font-display text-base leading-tight text-foreground wrap-break-word">
            {visual.title}
          </span>
          {subtitle ? (
            <span className="min-w-0 line-clamp-2 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {subtitle}
            </span>
          ) : null}
        </span>
      </button>
      <div className="flex min-w-0 items-start gap-1">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          <Badge
            variant={visual.mode === 'professional' ? 'secondary' : 'hand'}
            className="shrink-0 font-hand"
          >
            {visual.mode === 'professional' ? v.professionalBadge : v.niniBadge}
          </Badge>
          {visual.meta?.artStyle ? (
            <Badge variant="outline" className="min-w-0 max-w-full truncate font-hand">
              {visual.meta.artStyle}
            </Badge>
          ) : (
            <Badge variant="outline" className="shrink-0 font-hand">
              {t.landscapeBadge}
            </Badge>
          )}
          {folder ? (
            <span className="min-w-0 truncate font-hand text-[0.68rem] text-muted-foreground">
              {folder.name}
            </span>
          ) : null}
        </div>
        <StudioCardMenu title={visual.title} items={menuItems} />
      </div>
      <div className="mt-auto flex min-w-0 flex-col gap-2">
        <span className="font-hand text-[0.68rem] text-muted-foreground">
          {updatedLabel(visual.updatedAt)}
        </span>
        <Button
          type="button"
          className="min-h-11 w-full gap-1.5"
          aria-label={openAria}
          onClick={onOpen}
        >
          <PresentationIcon data-icon="inline-start" aria-hidden="true" />
          {t.open}
        </Button>
      </div>
    </CardShell>
  )
}

function FlashcardDeckCard({
  deck,
  folder,
  onOpen,
  onMove,
  onDelete,
}: {
  deck: FlashcardDeckRecord
  folder: StudioFolder | null
  onOpen: () => void
  onMove: () => void
  onDelete: () => void
}) {
  const t = copy.studio.flashcards
  const openAria = t.openAria.replace('{name}', deck.title)
  const first = deck.cards[0]
  const menuItems: MenuItem[] = [
    { label: t.open, icon: <SquareStackIcon aria-hidden="true" />, onClick: onOpen },
    {
      label: copy.studio.common.move,
      icon: <FolderIcon aria-hidden="true" />,
      onClick: onMove,
    },
    {
      label: copy.studio.common.delete,
      icon: <Trash2Icon aria-hidden="true" />,
      onClick: onDelete,
      destructive: true,
    },
  ]
  return (
    <CardShell kind="flashcard">
      <div className="flex min-w-0 items-start gap-1">
        <button
          type="button"
          onClick={onOpen}
          aria-label={openAria}
          className="flex min-w-0 flex-1 items-start gap-2.5 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-3 text-hl-ink shadow-ink"
          >
            <SquareStackIcon className="size-5" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="min-w-0 line-clamp-2 font-display text-base leading-tight text-foreground wrap-break-word">
              {deck.title}
            </span>
            <span className="min-w-0 truncate font-hand text-xs text-muted-foreground">
              {[
                deck.topic && deck.topic !== deck.title ? deck.topic : '',
                folder ? folder.name : '',
              ]
                .filter((part) => part.length > 0)
                .join(' · ')}
            </span>
          </span>
        </button>
        <StudioCardMenu title={deck.title} items={menuItems} />
      </div>
      {deck.description ? (
        <p className="min-w-0 line-clamp-2 text-xs leading-snug font-medium text-muted-foreground wrap-break-word">
          {deck.description}
        </p>
      ) : null}
      {first ? (
        <p className="min-w-0 line-clamp-2 rounded-md border-l-4 border-margin bg-hl-1/35 px-2 py-1.5 text-xs leading-snug font-medium text-foreground wrap-break-word">
          {t.firstQuestion.replace('{question}', first.question)}
        </p>
      ) : null}
      <div className="mt-auto flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <Badge variant="secondary" className="shrink-0 font-hand">
            {t.cardsBadge.replace('{n}', String(deck.cards.length))}
          </Badge>
          <span className="ml-auto shrink-0 font-hand text-[0.68rem] text-muted-foreground">
            {updatedLabel(deck.updatedAt)}
          </span>
        </div>
        <Button
          type="button"
          className="min-h-11 w-full gap-1.5"
          aria-label={openAria}
          onClick={onOpen}
        >
          <SquareStackIcon data-icon="inline-start" aria-hidden="true" />
          {t.open}
        </Button>
      </div>
    </CardShell>
  )
}

function CreateActionButton({
  label,
  ariaLabel,
  onClick,
}: {
  label: string
  ariaLabel: string
  onClick: () => void
}) {
  return (
    <Button
      type="button"
      size="sm"
      className="min-h-11 shrink-0 gap-1.5 px-2.5 sm:px-3"
      aria-label={ariaLabel}
      onClick={onClick}
    >
      <PlusIcon data-icon="inline-start" aria-hidden="true" />
      <span className="hidden sm:inline">{label}</span>
    </Button>
  )
}

export function GamesRoute() {
  const copyGames = copy.studio.games
  const items = useGamesState()
  const folders = useStudioFoldersState('game')
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const openGame = useStudioViewer((state) => state.openGame)

  const handleMove = useCallback(async (game: GameRecord, folderId: string | null) => {
    return updateGame(game.id, { folderId })
  }, [])
  const handleDelete = useCallback(async (game: GameRecord) => {
    return deleteGame(game.id)
  }, [])

  return (
    <>
      <PageShell
        title={copy.nav.games}
        back={<SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />}
        contentClassName="max-w-5xl"
        actions={
          <CreateActionButton
            label={copyGames.action}
            ariaLabel={copyGames.actionAria}
            onClick={() => setCreateOpen(true)}
          />
        }
      >
        <PageSection
          eyebrow={copyGames.eyebrow}
          title={copyGames.title}
          description={copyGames.description}
        >
          <StudioExplorer
            kind="game"
            items={items}
            folders={folders}
            currentFolderId={currentFolderId}
            onFolderChange={setCurrentFolderId}
            onCreateItem={() => setCreateOpen(true)}
            newItemLabel={copyGames.action}
            emptyTitle={copyGames.emptyTitle}
            emptyDescription={copyGames.emptyDescription}
            emptyCta={copyGames.emptyCta}
            onMoveItem={handleMove}
            onDeleteItem={handleDelete}
            renderCard={(game, helpers: StudioCardHelpers) => (
              <GameCard
                game={game}
                folder={helpers.folder}
                onOpen={() => openGame(game)}
                onMove={helpers.onMove}
                onDelete={helpers.onDelete}
              />
            )}
          />
        </PageSection>
      </PageShell>
      <StudioCreateDialog
        open={createOpen}
        kind="game"
        onOpenChange={setCreateOpen}
        folderId={currentFolderId}
      />
    </>
  )
}

export function CheatSheetsRoute() {
  const copySheets = copy.studio.cheatSheets
  const items = useCheatSheetsState()
  const folders = useStudioFoldersState('cheatsheet')
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const openCheatSheet = useStudioViewer((state) => state.openCheatSheet)

  const handleMove = useCallback(
    async (sheet: CheatSheetRecord, folderId: string | null) =>
      updateCheatSheet(sheet.id, { folderId }),
    [],
  )
  const handleDelete = useCallback(async (sheet: CheatSheetRecord) => {
    return deleteCheatSheet(sheet.id)
  }, [])

  return (
    <>
      <PageShell
        title={copy.nav.cheatSheets}
        back={<SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />}
        contentClassName="max-w-5xl"
        actions={
          <CreateActionButton
            label={copySheets.action}
            ariaLabel={copySheets.actionAria}
            onClick={() => setCreateOpen(true)}
          />
        }
      >
        <PageSection
          eyebrow={copySheets.eyebrow}
          title={copySheets.title}
          description={copySheets.description}
        >
          <StudioExplorer
            kind="cheatsheet"
            items={items}
            folders={folders}
            currentFolderId={currentFolderId}
            onFolderChange={setCurrentFolderId}
            onCreateItem={() => setCreateOpen(true)}
            newItemLabel={copySheets.action}
            emptyTitle={copySheets.emptyTitle}
            emptyDescription={copySheets.emptyDescription}
            emptyCta={copySheets.emptyCta}
            onMoveItem={handleMove}
            onDeleteItem={handleDelete}
            renderCard={(sheet, helpers: StudioCardHelpers) => (
              <CheatSheetCard
                sheet={sheet}
                folder={helpers.folder}
                onOpen={() => openCheatSheet(sheet)}
                onMove={helpers.onMove}
                onDelete={helpers.onDelete}
              />
            )}
          />
        </PageSection>
      </PageShell>
      <StudioCreateDialog
        open={createOpen}
        kind="cheatsheet"
        onOpenChange={setCreateOpen}
        folderId={currentFolderId}
      />
    </>
  )
}

export function VisualisationsRoute() {
  const copyVisuals = copy.studio.visuals
  const items = useVisualsState()
  const folders = useStudioFoldersState('visual')
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null)
  const [createConfig, setCreateConfig] = useState<{
    open: boolean
    prompt?: string
    mode?: VisualMode
  }>({ open: false })
  const openVisual = useStudioViewer((state) => state.openVisual)

  const handleMove = useCallback(
    async (visual: VisualRecord, folderId: string | null) =>
      updateVisual(visual.id, { folderId }),
    [],
  )
  const handleDelete = useCallback(async (visual: VisualRecord) => {
    return deleteVisual(visual.id)
  }, [])

  const requestProfessional = useCallback((visual: VisualRecord) => {
    setCreateConfig({ open: true, prompt: visual.prompt, mode: 'professional' })
  }, [])

  const cardRenderer = useMemo(
    () =>
      (visual: VisualRecord, helpers: StudioCardHelpers) => (
        <VisualCard
          visual={visual}
          folder={helpers.folder}
          onOpen={() => openVisual(visual)}
          onMove={helpers.onMove}
          onDelete={helpers.onDelete}
          onRequestProfessional={
            visual.mode === 'nini' ? () => requestProfessional(visual) : undefined
          }
        />
      ),
    [openVisual, requestProfessional],
  )

  return (
    <>
      <PageShell
        title={copy.nav.visualisations}
        back={<SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />}
        contentClassName="max-w-5xl"
        actions={
          <CreateActionButton
            label={copyVisuals.action}
            ariaLabel={copyVisuals.actionAria}
            onClick={() => setCreateConfig({ open: true })}
          />
        }
      >
        <PageSection
          eyebrow={copyVisuals.eyebrow}
          title={copyVisuals.title}
          description={copyVisuals.description}
        >
          <StudioExplorer
            kind="visual"
            items={items}
            folders={folders}
            currentFolderId={currentFolderId}
            onFolderChange={setCurrentFolderId}
            onCreateItem={() => setCreateConfig({ open: true })}
            newItemLabel={copyVisuals.action}
            emptyTitle={copyVisuals.emptyTitle}
            emptyDescription={copyVisuals.emptyDescription}
            emptyCta={copyVisuals.emptyCta}
            onMoveItem={handleMove}
            onDeleteItem={handleDelete}
            renderCard={cardRenderer}
          />
        </PageSection>
      </PageShell>
      <StudioCreateDialog
        open={createConfig.open}
        kind="visual"
        onOpenChange={(open) => setCreateConfig((current) => ({ ...current, open }))}
        folderId={currentFolderId}
        initialPrompt={createConfig.prompt}
        initialMode={createConfig.mode}
      />
    </>
  )
}

export function FlashcardsRoute() {
  const copyCards = copy.studio.flashcards
  const items = useFlashcardDecksState()
  const folders = useStudioFoldersState('flashcard')
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const openFlashcard = useStudioViewer((state) => state.openFlashcard)

  const handleMove = useCallback(
    async (deck: FlashcardDeckRecord, folderId: string | null) =>
      updateFlashcardDeck(deck.id, { folderId }),
    [],
  )
  const handleDelete = useCallback(async (deck: FlashcardDeckRecord) => {
    return deleteFlashcardDeck(deck.id)
  }, [])

  return (
    <>
      <PageShell
        title={copy.nav.flashcards}
        back={<SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />}
        contentClassName="max-w-5xl"
        actions={
          <CreateActionButton
            label={copyCards.action}
            ariaLabel={copyCards.actionAria}
            onClick={() => setCreateOpen(true)}
          />
        }
      >
        <PageSection
          eyebrow={copyCards.eyebrow}
          title={copyCards.title}
          description={copyCards.description}
        >
          <StudioExplorer
            kind="flashcard"
            items={items}
            folders={folders}
            currentFolderId={currentFolderId}
            onFolderChange={setCurrentFolderId}
            onCreateItem={() => setCreateOpen(true)}
            newItemLabel={copyCards.action}
            emptyTitle={copyCards.emptyTitle}
            emptyDescription={copyCards.emptyDescription}
            emptyCta={copyCards.emptyCta}
            onMoveItem={handleMove}
            onDeleteItem={handleDelete}
            renderCard={(deck, helpers: StudioCardHelpers) => (
              <FlashcardDeckCard
                deck={deck}
                folder={helpers.folder}
                onOpen={() => openFlashcard(deck)}
                onMove={helpers.onMove}
                onDelete={helpers.onDelete}
              />
            )}
          />
        </PageSection>
      </PageShell>
      <StudioCreateDialog
        open={createOpen}
        kind="flashcard"
        onOpenChange={setCreateOpen}
        folderId={currentFolderId}
      />
    </>
  )
}

export default GamesRoute
