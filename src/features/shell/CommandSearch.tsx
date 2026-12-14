import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { useNavigate } from 'react-router'
import {
  MessageSquareIcon,
  PinIcon,
  PlusIcon,
  SettingsIcon,
  TrendingUpIcon,
  XIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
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
import { createThread, useThreads } from '@/lib/repos/threads'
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

  const startChatInNotebook = async (notebookId: string) => {
    const thread = await createThread({ notebookId })
    go(`/c/${thread.id}`)
  }

  return (
    <Command className="rounded-none! bg-transparent p-0">
      <CommandInput
        value={query}
        onValueChange={onQueryChange}
        placeholder={copy.sidebar.search}
        aria-label={copy.sidebar.search}
        autoFocus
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
        </CommandGroup>

        {notebooks.length > 0 ? (
          <CommandGroup heading={copy.command.notebooksGroup}>
            {notebooks.map((notebook) => (
              <CommandItem
                key={notebook.id}
                className="min-h-11"
                value={`${notebook.name} notebook ${notebook.id}`}
                onSelect={() => void startChatInNotebook(notebook.id)}
              >
                <span aria-hidden="true">{notebook.emoji}</span>
                <span className="min-w-0 flex-1 truncate">{notebook.name}</span>
                <CommandShortcut>{copy.command.startChatInNotebook}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}

        {threads.length > 0 ? (
          <CommandGroup heading={copy.command.threadsGroup}>
            {threads.map((thread) => {
              const title = thread.title.trim() || copy.empty.loading.titlePending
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

  // Base UI's dialog focus management can win over React's autoFocus; make sure
  // the search input always owns focus once the palette (dialog or drawer) mounts.
  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => {
      document.querySelector<HTMLInputElement>('[data-slot="command-input"]')?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [open])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        const store = useCommandSearch.getState()
        if (store.open) {
          store.setOpen(false)
          setQuery('')
        } else {
          store.setOpen(true)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (!next) setQuery('')
  }

  const content = (
    <SearchContent
      query={query}
      onQueryChange={setQuery}
      onDone={() => {
        setOpen(false)
        setQuery('')
      }}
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
          <div className="min-h-0 flex-1 overflow-hidden px-2 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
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
