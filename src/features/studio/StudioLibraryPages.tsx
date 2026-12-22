// Sidebar destinations for the studio tools: Games, Cheat sheets,
// Visualisations and Flashcards. Each page shares StudioExplorer for folder
// organisation and opens items in the global full-screen StudioViewerHost.
// Artifact cards are collectible paper project cards: deterministic generated
// cover, kind chip, title, topic, folder chip, updated date and shared menu.
// Flashcard deck cards keep their fanned preview with a tone strip, legible
// first-question slip, card count badge, folder chip and the same shared menu.
import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  DownloadIcon,
  FolderIcon,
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
import { cn } from 'cn'
import type { VisualMode } from '@shared/types'
import { NotebookIcon } from '@/components/brand/NotebookIcon'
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
import { useActivePersona } from '@/features/personas/usePersonas'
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
import { studioCoverSeed } from './artifact-meta'
import {
  StudioArtifactCover,
  StudioKindGlyph,
} from './StudioArtifactShelf'
import { FlashcardPreview, FlashcardToneStrip } from './FlashcardPreview'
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
            className="size-11 shrink-0 rounded-lg border-2 border-foreground/80 bg-paper text-foreground shadow-ink hover:bg-paper/90"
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
              className="min-h-11 gap-2 sm:min-h-11"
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

function StudioKindChip({ kind }: { kind: StudioKind }) {
  return (
    <span
      data-slot="studio-kind-chip"
      className="inline-flex min-h-6 shrink-0 items-center gap-1 rounded-full border border-foreground/25 bg-card px-2 py-0.5 font-hand text-[0.68rem] leading-none font-bold text-foreground"
    >
      <StudioKindGlyph kind={kind} className="size-3" />
      {copy.studio.viewer.kickers[kind]}
    </span>
  )
}

function StudioFolderChip({ folder }: { folder: StudioFolder | null }) {
  if (!folder) return null
  const label = copy.studio.common.folderBadge.replace('{name}', folder.name)
  return (
    <span
      data-slot="studio-folder-chip"
      title={label}
      className="inline-flex min-h-6 min-w-0 max-w-full items-center gap-1.5 rounded-full border border-foreground/25 bg-card py-0.5 pr-2 pl-1 font-hand text-xs leading-none font-bold text-foreground"
    >
      <NotebookIcon
        icon={folder.icon}
        emoji={folder.emoji}
        colorIndex={folder.colorIndex}
        size="sm"
        className="size-5 rounded-md text-[0.72rem]"
      />
      <span className="min-w-0 truncate">{folder.name}</span>
    </span>
  )
}

function StudioCardMetaRow({
  kind,
  updatedAt,
}: {
  kind: StudioKind
  updatedAt: number
}) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <StudioKindChip kind={kind} />
      <span className="ml-auto shrink-0 font-hand text-[0.68rem] leading-none text-muted-foreground">
        {updatedLabel(updatedAt)}
      </span>
    </span>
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
      data-motion-still="true"
      className="flex h-full w-full min-w-0 flex-col gap-2.5 rounded-xl border-2 border-foreground/80 bg-paper p-2.5 text-foreground shadow-ink transition-[translate,border-color] duration-150 ease-out motion-reduce:transition-none motion-safe:pointer-fine:hover:-translate-y-0.5"
    >
      {children}
    </article>
  )
}

function CardTitle({
  title,
  className,
}: {
  title: string
  className?: string
}) {
  return (
    <span
      title={title}
      className={cn(
        'min-w-0 line-clamp-2 font-display text-base leading-tight text-foreground wrap-break-word',
        className,
      )}
    >
      {title}
    </span>
  )
}

export function GameCard({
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
  const topic = game.topic && game.topic !== game.title ? game.topic : ''
  const seed = studioCoverSeed({
    id: game.id,
    kind: 'game',
    title: game.title,
    topic: game.topic,
    artStyle: game.meta?.artStyle,
    mechanic: game.meta?.mechanic,
  })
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
      <div className="relative min-w-0">
        <button
          type="button"
          onClick={onOpen}
          aria-label={playAria}
          className="flex w-full min-w-0 flex-col gap-2 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <StudioArtifactCover kind="game" seed={seed} />
          <span className="flex min-w-0 flex-col gap-1 px-0.5">
            <StudioCardMetaRow kind="game" updatedAt={game.updatedAt} />
            <CardTitle title={game.title} />
            {topic ? (
              <span
                title={topic}
                className="min-w-0 truncate font-hand text-xs leading-snug text-muted-foreground"
              >
                {topic}
              </span>
            ) : null}
          </span>
        </button>
        <div className="absolute top-1.5 right-1.5">
          <StudioCardMenu title={game.title} items={menuItems} />
        </div>
      </div>
      <p
        title={game.description || t.noDescription}
        className="min-w-0 line-clamp-2 px-0.5 text-sm leading-snug text-muted-foreground wrap-break-word"
      >
        {game.description || t.noDescription}
      </p>
      <div className="mt-auto flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 px-0.5">
          <StudioFolderChip folder={folder} />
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

export function CheatSheetCard({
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
  const topic = sheet.topic && sheet.topic !== sheet.title ? sheet.topic : ''
  const seed = studioCoverSeed({
    id: sheet.id,
    kind: 'cheatsheet',
    title: sheet.title,
    topic: sheet.topic,
    artStyle: sheet.meta?.artStyle,
  })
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
      <div className="relative min-w-0">
        <button
          type="button"
          onClick={onOpen}
          aria-label={openAria}
          className="flex w-full min-w-0 flex-col gap-2 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <StudioArtifactCover kind="cheatsheet" seed={seed} />
          <span className="flex min-w-0 flex-col gap-1 px-0.5">
            <StudioCardMetaRow kind="cheatsheet" updatedAt={sheet.updatedAt} />
            <CardTitle title={sheet.title} />
            {topic ? (
              <span
                title={topic}
                className="min-w-0 truncate font-hand text-xs leading-snug text-muted-foreground"
              >
                {topic}
              </span>
            ) : null}
          </span>
        </button>
        <div className="absolute top-1.5 right-1.5">
          <StudioCardMenu title={sheet.title} items={menuItems} />
        </div>
      </div>
      {hook ? (
        <p className="min-w-0 line-clamp-3 rounded-md border-l-4 border-margin bg-hl-1/30 px-2 py-1.5 text-xs leading-snug font-medium text-foreground wrap-break-word">
          {hook}
        </p>
      ) : null}
      <div className="mt-auto flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 px-0.5">
          <StudioFolderChip folder={folder} />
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

export function VisualCard({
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
  const topic = visual.topic && visual.topic !== visual.title ? visual.topic : ''
  const subtitle = visual.data?.subtitle ?? visual.meta?.description ?? ''
  const seed = studioCoverSeed({
    id: visual.id,
    kind: 'visual',
    title: visual.title,
    topic: visual.topic,
    artStyle: visual.meta?.artStyle,
    theme: visual.mode,
  })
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
      <div className="relative min-w-0">
        <button
          type="button"
          onClick={onOpen}
          aria-label={openAria}
          className="flex w-full min-w-0 flex-col gap-2 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          {visual.html ? (
            <StudioArtifactCover kind="visual" seed={seed} />
          ) : (
            <div
              aria-hidden="true"
              className="pointer-events-none w-full min-w-0 select-none overflow-hidden rounded-lg border-2 border-foreground/80 bg-paper p-1 shadow-ink"
            >
              <div className="overflow-hidden rounded-md [&_.visual-sheet]:rounded-md [&_.visual-sheet]:border [&_.visual-sheet]:border-border [&_.visual-sheet]:shadow-none">
                <VisualSheet visual={visual} />
              </div>
            </div>
          )}
          <span className="flex min-w-0 flex-col gap-1 px-0.5">
            <StudioCardMetaRow kind="visual" updatedAt={visual.updatedAt} />
            <CardTitle title={visual.title} />
            {topic ? (
              <span
                title={topic}
                className="min-w-0 truncate font-hand text-xs leading-snug text-muted-foreground"
              >
                {topic}
              </span>
            ) : null}
            {subtitle && subtitle !== topic ? (
              <span
                title={subtitle}
                className="min-w-0 line-clamp-2 font-hand text-xs leading-snug text-muted-foreground wrap-break-word"
              >
                {subtitle}
              </span>
            ) : null}
          </span>
        </button>
        <div className="absolute top-1.5 right-1.5">
          <StudioCardMenu title={visual.title} items={menuItems} />
        </div>
      </div>
      <div className="mt-auto flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 px-0.5">
          <StudioFolderChip folder={folder} />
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
        </div>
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

export function FlashcardDeckCard({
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
  const topic = deck.topic && deck.topic !== deck.title ? deck.topic : ''
  const firstQuestion = deck.cards[0]?.question.trim() ?? ''
  const firstQuestionLabel = firstQuestion
    ? t.firstQuestion.replace('{question}', firstQuestion)
    : t.noCardsPreview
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
          className="flex min-h-11 min-w-0 flex-1 items-start gap-2.5 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-3 text-hl-ink shadow-ink"
          >
            <SquareStackIcon className="size-5" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <CardTitle title={deck.title} className="text-lg" />
            {topic ? (
              <span
                title={topic}
                className="min-w-0 truncate font-hand text-xs leading-snug text-muted-foreground"
              >
                {topic}
              </span>
            ) : null}
          </span>
        </button>
        <StudioCardMenu title={deck.title} items={menuItems} />
      </div>
      <div
        data-slot="flashcard-deck-preview"
        className="flex min-w-0 flex-col gap-1.5"
      >
        <FlashcardPreview cards={deck.cards} />
        <FlashcardToneStrip />
      </div>
      <p
        data-slot="flashcard-first-question"
        data-empty={firstQuestion ? undefined : 'true'}
        title={firstQuestionLabel}
        className="min-w-0 rounded-md border-l-4 border-margin bg-hl-1/30 px-2 py-1.5"
      >
        {firstQuestion ? (
          <>
            <span className="block font-hand text-[0.68rem] leading-none font-bold text-foreground">
              {t.firstQuestionLabel}
            </span>{' '}
            <span className="mt-0.5 block min-w-0 line-clamp-2 text-sm leading-snug font-medium text-foreground wrap-break-word">
              {firstQuestion}
            </span>
          </>
        ) : (
          <span className="block min-w-0 font-hand text-xs leading-snug text-foreground wrap-break-word">
            {t.noCardsPreview}
          </span>
        )}
      </p>
      <div className="mt-auto flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 px-0.5">
          <StudioFolderChip folder={folder} />
          <Badge variant="secondary" className="shrink-0 font-hand">
            {t.cardsBadge.replace('{n}', String(deck.cards.length))}
          </Badge>
          <span className="ml-auto shrink-0 font-hand text-[0.68rem] leading-none text-muted-foreground">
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
      className="min-h-11 min-w-11 shrink-0 justify-center gap-1.5 px-2.5 sm:px-3"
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
  const activePersona = useActivePersona()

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
            emptyPersona={activePersona}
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
  const activePersona = useActivePersona()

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
            emptyPersona={activePersona}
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
  const activePersona = useActivePersona()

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
            emptyPersona={activePersona}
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
  const activePersona = useActivePersona()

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
            emptyPersona={activePersona}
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
