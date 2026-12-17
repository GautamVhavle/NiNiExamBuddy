import { useCallback, useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { stripEmDashes } from '@shared/text'
import { useNavigate } from 'react-router'
import {
  Gamepad2Icon,
  LibraryIcon,
  MessageSquareIcon,
  NotebookPenIcon,
  PinIcon,
  PlusIcon,
  PresentationIcon,
  SettingsIcon,
  SquareStackIcon,
  TrendingUpIcon,
  UsersIcon,
  XIcon,
} from 'lucide-react'
import { NotebookIcon } from '@/components/brand/NotebookIcon'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { copy } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'
import { useMotionPrefs } from '@/lib/motion'
import { useNotebooks } from '@/lib/repos/notebooks'
import { useThreads } from '@/lib/repos/threads'
import { useCommandSearch } from '@/stores/command-search'

type SearchContentProps = {
  query: string
  onQueryChange: (value: string) => void
  onDone: () => void
}

/** Live-filtering palette body shared by the desktop dialog and the phone drawer. */
function SearchContent({ query, onQueryChange, onDone }: SearchContentProps) {
  const navigate = useNavigate()
  const threads = useThreads()
  const notebooks = useNotebooks()
  const { reduced } = useMotionPrefs()

  const go = (to: string) => {
    onDone()
    navigate(to)
  }

  return (
    <Command className="rounded-none! bg-transparent p-0">
      <CommandInput
        value={query}
        onValueChange={onQueryChange}
        placeholder={copy.sidebar.search}
        aria-label={copy.sidebar.search}
      />
      <CommandList className="max-h-80">
        <CommandEmpty>{copy.empty.searchNoResults}</CommandEmpty>

        <CommandGroup heading={copy.command.actionsGroup}>
          <CommandItem
            className="min-h-11"
            value={`${copy.sidebar.newChat} action new chat`}
            onSelect={() => go('/')}
          >
            <PlusIcon aria-hidden="true" />
            <span>{copy.sidebar.newChat}</span>
          </CommandItem>
          <CommandItem
            className="min-h-11"
            value={`${copy.chats.title} action all chats history list`}
            onSelect={() => go('/chats')}
          >
            <MessageSquareIcon aria-hidden="true" />
            <span>{copy.chats.title}</span>
          </CommandItem>
          <CommandItem
            className="min-h-11"
            value={`${copy.nav.settings} action settings`}
            onSelect={() => go('/settings')}
          >
            <SettingsIcon aria-hidden="true" />
            <span>{copy.nav.settings}</span>
          </CommandItem>
          <CommandItem
            className="min-h-11"
            value={`${copy.nav.progress} action progress`}
            onSelect={() => go('/progress')}
          >
            <TrendingUpIcon aria-hidden="true" />
            <span>{copy.nav.progress}</span>
          </CommandItem>
          <CommandItem
            className="min-h-11"
            value={`${copy.nav.library} action stash library`}
            onSelect={() => go('/library')}
          >
            <LibraryIcon aria-hidden="true" />
            <span>{copy.nav.library}</span>
          </CommandItem>
          <CommandItem
            className="min-h-11"
            value={`${copy.nav.games} action games mini games`}
            onSelect={() => go('/games')}
          >
            <Gamepad2Icon aria-hidden="true" />
            <span>{copy.nav.games}</span>
          </CommandItem>
          <CommandItem
            className="min-h-11"
            value={`${copy.nav.cheatSheets} action cheat sheets notes`}
            onSelect={() => go('/cheatsheets')}
          >
            <NotebookPenIcon aria-hidden="true" />
            <span>{copy.nav.cheatSheets}</span>
          </CommandItem>
          <CommandItem
            className="min-h-11"
            value={`${copy.nav.visualisations} action visualisations visuals poster`}
            onSelect={() => go('/visualisations')}
          >
            <PresentationIcon aria-hidden="true" />
            <span>{copy.nav.visualisations}</span>
          </CommandItem>
          <CommandItem
            className="min-h-11"
            value={`${copy.nav.flashcards} action flashcards cards flip revision`}
            onSelect={() => go('/flashcards')}
          >
            <SquareStackIcon aria-hidden="true" />
            <span>{copy.nav.flashcards}</span>
          </CommandItem>
          <CommandItem
            className="min-h-11"
            value={`${copy.nav.characters} action characters studio`}
            onSelect={() => go('/characters')}
          >
            <UsersIcon aria-hidden="true" />
            <span>{copy.nav.characters}</span>
          </CommandItem>
        </CommandGroup>

        {notebooks.length > 0 ? (
          <CommandGroup heading={copy.command.notebooksGroup}>
            {notebooks.map((notebook) => (
              <CommandItem
                key={notebook.id}
                className="min-h-11"
                value={`${notebook.name} folder notebook open ${notebook.id}`}
                onSelect={() => go(`/f/${encodeURIComponent(notebook.id)}`)}
              >
                <NotebookIcon
                  icon={notebook.icon}
                  emoji={notebook.emoji}
                  colorIndex={notebook.colorIndex}
                  size="sm"
                />
                <span className="min-w-0 flex-1 truncate">{notebook.name}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}

        {notebooks.length > 0 ? (
          <CommandGroup heading={copy.folders.newChatGroup}>
            {notebooks.slice(0, 5).map((notebook) => {
              const label = copy.folders.newChatIn.replace('{name}', notebook.name)
              return (
                <CommandItem
                  key={notebook.id}
                  className="min-h-11"
                  value={`${label} new chat folder ${notebook.id}`}
                  onSelect={() => go(`/chat?folder=${encodeURIComponent(notebook.id)}`)}
                >
                  <PlusIcon aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                </CommandItem>
              )
            })}
          </CommandGroup>
        ) : null}

        {threads.length > 0 ? (
          <CommandGroup heading={copy.command.threadsGroup}>
            {threads.map((thread) => {
              const title = stripEmDashes(thread.title.trim()) || copy.empty.loading.titlePending
              return (
                <CommandItem
                  key={thread.id}
                  className="min-h-11"
                  value={`${title} ${thread.id}`}
                  onSelect={() => go(`/c/${thread.id}`)}
                >
                  {thread.pinned ? (
                    <PinIcon aria-hidden="true" />
                  ) : (
                    <MessageSquareIcon aria-hidden="true" />
                  )}
                  {thread.titleStatus === 'pending' ? (
                    <span
                      className={cn(
                        'min-w-0 flex-1 truncate',
                        reduced ? 'shimmer-none' : 'shimmer motion-reduce:shimmer-none',
                      )}
                    >
                      {title}
                    </span>
                  ) : (
                    <span className="min-w-0 flex-1 truncate">{title}</span>
                  )}
                </CommandItem>
              )
            })}
          </CommandGroup>
        ) : null}
      </CommandList>
    </Command>
  )
}

/**
 * ⌘K / Ctrl-K command palette over chats, notebooks and actions, mounted once
 * in the shell. Desktop: shadcn `CommandDialog`; phone: bottom `Drawer`.
 */
export function CommandSearch() {
  const open = useCommandSearch((state) => state.open)
  const setOpen = useCommandSearch((state) => state.setOpen)
  const [query, setQuery] = useState('')
  const isMobile = useIsMobile()
  const previousFocusRef = useRef<HTMLElement | null>(null)

  // Base UI captures `activeElement` at open to restore focus; keep our own
  // fallback for the lazy-mounted palette and the mobile sidebar that closes.
  const restoreFocus = useCallback(() => {
    const target = previousFocusRef.current
    previousFocusRef.current = null
    requestAnimationFrame(() => {
      const isVisible = (el: HTMLElement | null): el is HTMLElement =>
        el !== null && el.isConnected && el.getBoundingClientRect().width > 0
      const candidates: (HTMLElement | null)[] = [
        target,
        document.querySelector<HTMLElement>('[data-search-trigger="true"]'),
        document.querySelector<HTMLElement>('[data-sidebar="trigger"]'),
      ]
      candidates.find(isVisible)?.focus({ preventScroll: true })
    })
  }, [])

  // Focus the search input once the palette (dialog or drawer) mounts, after
  // Base UI's focus manager has recorded the element to return to.
  useEffect(() => {
    if (!open) {
      setQuery('')
      return
    }
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const frame = requestAnimationFrame(() => {
      document.querySelector<HTMLInputElement>('[data-slot="command-input"]')?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [open])

  const handleOpenChange = useCallback(
    (next: boolean) => {
      setOpen(next)
      if (!next) {
        setQuery('')
        restoreFocus()
      }
    },
    [setOpen, restoreFocus],
  )

  const content = (
    <SearchContent
      query={query}
      onQueryChange={setQuery}
      onDone={() => handleOpenChange(false)}
    />
  )

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange} showSwipeHandle>
        <DrawerContent>
          <div className="flex min-w-0 items-start justify-between gap-2 px-4 pt-2">
            <DrawerHeader className="min-w-0 flex-1 p-0 pb-2 text-left">
              <DrawerTitle>{copy.command.title}</DrawerTitle>
              <DrawerDescription>{copy.command.description}</DrawerDescription>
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
          <div className="min-h-0 flex-1 overflow-hidden px-2 pb-2">
            {content}
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={handleOpenChange}
      title={copy.command.title}
      description={copy.command.description}
    >
      {content}
    </CommandDialog>
  )
}
