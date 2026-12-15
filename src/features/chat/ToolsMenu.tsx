// src/features/chat/ToolsMenu.tsx, chatbox tools menu: chat-specific quiz + the
// Live Game placeholder. Lazy-loaded after first paint like AttachMenu.
import { Gamepad2Icon, ListChecksIcon, SparklesIcon, WrenchIcon } from 'lucide-react'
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
}

export function ToolsMenu({ disabled = false, onOpenQuiz }: ToolsMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <InputGroupButton
            size="icon-sm"
            variant="outline"
            className="size-11 shrink-0 rounded-full"
            aria-label={copy.composer.tools.label}
            disabled={disabled}
          />
        }
      >
        <WrenchIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="min-w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-1.5">
            <SparklesIcon aria-hidden="true" className="size-3.5" />
            {copy.composer.tools.menuLabel}
          </DropdownMenuLabel>
          <DropdownMenuItem
            className="min-h-11 items-start gap-2 py-2"
            onClick={onOpenQuiz}
          >
            <ListChecksIcon aria-hidden="true" className="mt-0.5" />
            <span className="min-w-0 flex flex-col gap-0.5">
              <span className="font-medium">{copy.composer.tools.quiz}</span>
              <span className="font-hand text-xs leading-snug text-muted-foreground">
                {copy.composer.tools.quizHint}
              </span>
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="min-h-11 items-start gap-2 py-2"
            onClick={() => toast(copy.composer.tools.liveGameSoon)}
          >
            <Gamepad2Icon aria-hidden="true" className="mt-0.5" />
            <span className="min-w-0 flex flex-1 flex-col gap-0.5">
              <span className="font-medium">{copy.composer.tools.liveGame}</span>
              <span className="font-hand text-xs leading-snug text-muted-foreground">
                {copy.composer.tools.liveGameHint}
              </span>
            </span>
            <DropdownMenuShortcut>{copy.composer.tools.soonTag}</DropdownMenuShortcut>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default ToolsMenu
