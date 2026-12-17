// src/features/chat/ToolsMenu.tsx, chatbox tools menu: chat-specific quiz,
// mini game, cheat sheet, one-page visualisation + the Live Game placeholder.
// Lazy-loaded after first paint like AttachMenu.
import type { ReactNode } from 'react'
import {
  Gamepad2Icon,
  ListChecksIcon,
  NotebookPenIcon,
  PresentationIcon,
  SparklesIcon,
  SquareStackIcon,
  UsersIcon,
  WrenchIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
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

function ToolRow({
  icon,
  label,
  hint,
  onClick,
  shortcut,
}: {
  icon: ReactNode
  label: string
  hint: string
  onClick: () => void
  shortcut?: string
}) {
  return (
    <DropdownMenuItem className="min-h-11 items-start gap-2 py-2" onClick={onClick}>
      <span className="mt-0.5 shrink-0 text-foreground">{icon}</span>
      <span className="min-w-0 flex flex-1 flex-col gap-0.5">
        <span className="font-medium">{label}</span>
        <span className="font-hand text-xs leading-snug text-muted-foreground">{hint}</span>
      </span>
      {shortcut ? <DropdownMenuShortcut>{shortcut}</DropdownMenuShortcut> : null}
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
      <DropdownMenuContent align="start" side="top" className="min-w-64 max-w-[calc(100vw-1.5rem)]">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-1.5">
            <SparklesIcon aria-hidden="true" className="size-3.5" />
            {tools.menuLabel}
          </DropdownMenuLabel>
          <ToolRow
            icon={<ListChecksIcon aria-hidden="true" />}
            label={tools.quiz}
            hint={tools.quizHint}
            onClick={onOpenQuiz}
          />
          {onOpenGame ? (
            <ToolRow
              icon={<Gamepad2Icon aria-hidden="true" />}
              label={tools.game}
              hint={tools.gameHint}
              onClick={onOpenGame}
            />
          ) : null}
          {onOpenCheatSheet ? (
            <ToolRow
              icon={<NotebookPenIcon aria-hidden="true" />}
              label={tools.cheatSheet}
              hint={tools.cheatSheetHint}
              onClick={onOpenCheatSheet}
            />
          ) : null}
          {onOpenVisual ? (
            <ToolRow
              icon={<PresentationIcon aria-hidden="true" />}
              label={tools.visual}
              hint={tools.visualHint}
              onClick={onOpenVisual}
            />
          ) : null}
          {onOpenFlashcard ? (
            <ToolRow
              icon={<SquareStackIcon aria-hidden="true" />}
              label={tools.flashcard}
              hint={tools.flashcardHint}
              onClick={onOpenFlashcard}
            />
          ) : null}
          <ToolRow
            icon={<UsersIcon aria-hidden="true" />}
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
