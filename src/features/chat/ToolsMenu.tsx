// src/features/chat/ToolsMenu.tsx, chatbox tools menu: chat-specific quiz,
// flashcard, mini game, cheat sheet and one-page visual grouped under
// Practice, plus the existing Live Game placeholder coming soon. Attachment
// actions stay in AttachMenu, never duplicated here. Lazy-loaded after first
// paint like AttachMenu.
import type { ReactNode } from 'react'
import {
  Gamepad2Icon,
  ListChecksIcon,
  NotebookPenIcon,
  PresentationIcon,
  SquareStackIcon,
  UsersIcon,
  WrenchIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { InputGroupButton } from '@/components/ui/input-group'
import { copy } from '@/copy'

export type ToolsMenuProps = {
  disabled?: boolean
  onOpenQuiz: () => void
  onOpenGame?: () => void
  onOpenCheatSheet?: () => void
  onOpenVisual?: () => void
  onOpenFlashcard?: () => void
}

const GROUP_LABEL =
  'font-hand text-sm leading-tight font-bold tracking-wide text-muted-foreground'

const TILE_BASE =
  'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-foreground/20'

const TOOL_TONES = {
  quiz: 'bg-hl-1 text-hl-ink',
  flashcard: 'bg-hl-3 text-hl-ink',
  game: 'bg-hl-2 text-hl-ink',
  cheatSheet: 'bg-sticky text-foreground',
  visual: 'bg-secondary text-secondary-foreground',
  liveGame: 'bg-secondary text-secondary-foreground',
} as const

function ToolRow({
  icon,
  label,
  hint,
  onClick,
  shortcut,
  tone,
}: {
  icon: ReactNode
  label: string
  hint: string
  onClick: () => void
  shortcut?: string
  tone: string
}) {
  return (
    <DropdownMenuItem
      className="min-h-11 items-start gap-2.5 rounded-lg px-1.5 py-2"
      onClick={onClick}
    >
      <span aria-hidden="true" className={cn(TILE_BASE, tone)}>
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="min-w-0 truncate font-medium">{label}</span>
        <span className="min-w-0 font-hand text-xs leading-snug font-normal text-muted-foreground wrap-break-word">
          {hint}
        </span>
      </span>
      {shortcut ? (
        <DropdownMenuShortcut className="shrink-0 self-center">
          {shortcut}
        </DropdownMenuShortcut>
      ) : null}
    </DropdownMenuItem>
  )
}

export function ToolsMenu({
  disabled = false,
  onOpenQuiz,
  onOpenGame,
  onOpenCheatSheet,
  onOpenVisual,
  onOpenFlashcard,
}: ToolsMenuProps) {
  const tools = copy.composer.tools
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <InputGroupButton
            size="icon-sm"
            variant="outline"
            className="size-11 shrink-0 rounded-full"
            aria-label={tools.label}
            disabled={disabled}
          />
        }
      >
        <WrenchIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        side="top"
        aria-label={tools.menuLabel}
        className="max-h-[min(30rem,var(--available-height,30rem))] w-80 max-w-[calc(100vw-1rem)]"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className={GROUP_LABEL}>
            {tools.practiceGroup}
          </DropdownMenuLabel>
          <ToolRow
            icon={<ListChecksIcon aria-hidden="true" />}
            tone={TOOL_TONES.quiz}
            label={tools.quiz}
            hint={tools.quizHint}
            onClick={onOpenQuiz}
          />
          {onOpenFlashcard ? (
            <ToolRow
              icon={<SquareStackIcon aria-hidden="true" />}
              tone={TOOL_TONES.flashcard}
              label={tools.flashcard}
              hint={tools.flashcardHint}
              onClick={onOpenFlashcard}
            />
          ) : null}
          {onOpenGame ? (
            <ToolRow
              icon={<Gamepad2Icon aria-hidden="true" />}
              tone={TOOL_TONES.game}
              label={tools.game}
              hint={tools.gameHint}
              onClick={onOpenGame}
            />
          ) : null}
          {onOpenCheatSheet ? (
            <ToolRow
              icon={<NotebookPenIcon aria-hidden="true" />}
              tone={TOOL_TONES.cheatSheet}
              label={tools.cheatSheet}
              hint={tools.cheatSheetHint}
              onClick={onOpenCheatSheet}
            />
          ) : null}
          {onOpenVisual ? (
            <ToolRow
              icon={<PresentationIcon aria-hidden="true" />}
              tone={TOOL_TONES.visual}
              label={tools.visual}
              hint={tools.visualHint}
              onClick={onOpenVisual}
            />
          ) : null}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel className={GROUP_LABEL}>
            {tools.comingSoonGroup}
          </DropdownMenuLabel>
          <ToolRow
            icon={<UsersIcon aria-hidden="true" />}
            tone={TOOL_TONES.liveGame}
            label={tools.liveGame}
            hint={tools.liveGameHint}
            onClick={() => toast(tools.liveGameSoon)}
            shortcut={tools.soonTag}
          />
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default ToolsMenu
