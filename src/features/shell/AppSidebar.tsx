import { Suspense, lazy, useCallback, useEffect, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import {
  ChevronRightIcon,
  Gamepad2Icon,
  LayersIcon,
  LibraryIcon,
  NotebookPenIcon,
  PlusIcon,
  PresentationIcon,
  SearchIcon,
  SquareStackIcon,
  TrendingUpIcon,
  UsersIcon,
  XIcon,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from 'cn'
import { Logo } from '@/components/brand/Logo'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Kbd } from '@/components/ui/kbd'
import { SheetClose } from '@/components/ui/sheet'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { copy } from '@/copy'
import { duration, ease, spring, useMotionPrefs } from '@/lib/motion'
import { usePlatform } from '@/lib/platform'
import { openCommandSearch, useCommandSearch } from '@/stores/command-search'
import { isSectionCollapsed, useSidebarPrefs } from '@/stores/sidebar-prefs'
import { useShortcuts } from '@/stores/shortcuts'
import { ShortcutsDialog } from './ShortcutsDialog'
import { SidebarProfile } from './SidebarProfile'
import { ThreadList } from './ThreadList'

// cmdk + dialog/drawer only load once the palette is opened for the first time.
const CommandSearch = lazy(() =>
  import('./CommandSearch').then((module) => ({ default: module.CommandSearch })),
)

/**
 * 44 px touch targets, 36 px rows on desktop mouse (`.sidebar-row`); the
 * collapsed icon rail is widened to 60 px in `router.tsx` so 44 px buttons fit.
 */
const MENU_BUTTON =
  'sidebar-row group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:justify-center'

const STUDIO_ROUTES = ['/games', '/cheatsheets', '/visualisations', '/flashcards'] as const

type SidebarNavLinkProps = {
  to: string
  label: string
  icon: ReactNode
  active: boolean
  onNavigate: () => void
  emphasis?: boolean
  /** Rich tooltip content (desktop); defaults to the plain label. */
  tooltipContent?: ReactNode
  /** Keep the tooltip visible while the sidebar is expanded too (desktop). */
  showTooltipExpanded?: boolean
}

function SidebarNavLink({
  to,
  label,
  icon,
  active,
  onNavigate,
  emphasis = false,
  tooltipContent,
  showTooltipExpanded = false,
}: SidebarNavLinkProps) {
  const { isMobile } = useSidebar()
  const tooltip = isMobile
    ? undefined
    : tooltipContent
      ? showTooltipExpanded
        ? { children: tooltipContent, hidden: false }
        : { children: tooltipContent }
      : label

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        render={<NavLink to={to} end={to === '/'} onClick={onNavigate} />}
        aria-label={label}
        isActive={active}
        // Tooltips are desktop-only: on phones the hidden TooltipTrigger would
        // swallow the first Escape press meant to close the sidebar sheet.
        tooltip={tooltip}
        size="default"
        className={
          emphasis
            ? `${MENU_BUTTON} sidebar-nav-emphasis min-h-11! rounded-xl border-2 border-foreground/80 bg-sidebar-primary text-sidebar-primary-foreground shadow-ink hover:bg-sidebar-primary/95 hover:text-sidebar-primary-foreground data-active:bg-sidebar-primary data-active:text-sidebar-primary-foreground`
            : `${MENU_BUTTON} sidebar-nav-link rounded-xl`
        }
      >
        {icon}
        <span className="min-w-0 truncate group-data-[collapsible=icon]:hidden">{label}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

/**
 * Responsive app sidebar (docs/design-system.md §4, PLAN.md §3).
 * Phones (< 768 px) get a left Sheet; desktop collapses to an icon rail.
 * Header: NiNi logo + collapse toggle, Naya chat, Search and the compact tools
 * nav (Mera Stash, Studio group, Characters, Progress). Threads, folders and
 * command search are mounted here; Settings and Shortcuts live in the profile
 * menu at the bottom.
 */
export function AppSidebar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { isMobile, state, setOpenMobile } = useSidebar()
  const collapsed = !isMobile && state === 'collapsed'
  const searchOpen = useCommandSearch((state) => state.open)
  const [searchRequested, setSearchRequested] = useState(false)
  const studioRouteActive = STUDIO_ROUTES.some(
    (base) => pathname === base || pathname.startsWith(`${base}/`),
  )
  const studioCollapsed = useSidebarPrefs((state) => isSectionCollapsed(state.collapsedSections, 'studio'))
  const toggleSection = useSidebarPrefs((state) => state.toggleSection)
  // Visiting a Studio route opens the group once; the learner can still close it.
  const [studioForcedOpen, setStudioForcedOpen] = useState(studioRouteActive)
  const studioOpen = studioForcedOpen || !studioCollapsed
  const { reduced } = useMotionPrefs()
  const platform = usePlatform()
  const paletteKey = copy.shortcuts.keys.palette[platform.apple ? 'mac' : 'other']
  const searchTooltip = (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="min-w-0 truncate">{copy.command.trigger}</span>
      <Kbd>{paletteKey}</Kbd>
    </span>
  )
  const newChatTooltip = (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="font-medium">{copy.sidebar.newChat}</span>
      <span className="flex items-center gap-1 text-background/80">
        <Kbd>{paletteKey}</Kbd>
        <span>{copy.sidebar.newChatShortcut}</span>
      </span>
    </span>
  )

  const closeSheet = useCallback(() => setOpenMobile(false), [setOpenMobile])

  useEffect(() => {
    setOpenMobile(false)
  }, [pathname, setOpenMobile])

  useEffect(() => {
    if (studioRouteActive) setStudioForcedOpen(true)
  }, [studioRouteActive])

  useEffect(() => {
    if (searchOpen) setSearchRequested(true)
  }, [searchOpen])

  const toggleStudio = () => {
    if (studioForcedOpen) {
      setStudioForcedOpen(false)
      if (!studioCollapsed) toggleSection('studio')
      return
    }
    toggleSection('studio')
  }

  // `?` toggles the shortcuts cheat sheet from anywhere (ignored while typing).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key !== '?') return
      const target = event.target
      if (target instanceof HTMLElement) {
        if (target.isContentEditable) return
        if (target.closest('input, textarea, select, [contenteditable="true"]')) return
      }
      if (useCommandSearch.getState().open) return
      const shortcutsOpen = useShortcuts.getState().open
      if (!shortcutsOpen) {
        const overlay = document.querySelector(
          [
            '[role="menu"]:not([data-closed]):not([data-ending-style])',
            '[role="dialog"]:not([data-closed]):not([data-ending-style])',
            '[data-slot="drawer-popup"]:not([data-closed]):not([data-ending-style])',
            '[data-slot="dialog-content"]:not([data-closed]):not([data-ending-style])',
          ].join(', '),
        )
        if (overlay) return
      }
      event.preventDefault()
      useShortcuts.getState().toggle()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // ⌘K / Ctrl+K toggles the palette from anywhere without mounting cmdk early.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        const store = useCommandSearch.getState()
        store.setOpen(!store.open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // ⌘, / Ctrl+, opens Settings from anywhere in the app (docs/design-system §7).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.shiftKey) return
      if (!(event.metaKey || event.ctrlKey)) return
      if (event.key !== ',' && event.code !== 'Comma') return
      event.preventDefault()
      setOpenMobile(false)
      navigate('/settings')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [navigate, setOpenMobile])

  const isActive = (to: string) =>
    to === '/chat' ? pathname === '/chat' : pathname === to || pathname.startsWith(`${to}/`)

  const go = (to: string) => {
    closeSheet()
    navigate(to)
  }

  return (
    <>
      <Sidebar collapsible="icon" className="h-dvh border-sidebar-border">
        <SidebarHeader className="gap-1.5 px-2 pt-[max(env(safe-area-inset-top),0.5rem)] pb-1 group-data-[collapsible=icon]:px-1">
          <div className="flex min-w-0 items-center justify-between gap-1 group-data-[collapsible=icon]:justify-center">
            <Logo showWordmark={!collapsed} className="min-h-11 min-w-11" />
            {isMobile ? (
              <SheetClose
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={copy.common.close}
                    className="size-11 shrink-0 rounded-lg text-sidebar-foreground/80"
                  />
                }
              >
                <XIcon aria-hidden="true" />
              </SheetClose>
            ) : !collapsed ? (
              <SidebarTrigger
                placement="sidebar"
                aria-label={copy.sidebar.collapse}
                className="size-11 shrink-0 rounded-lg text-sidebar-foreground/80 pointer-fine:size-8"
              />
            ) : null}
          </div>

          <SidebarMenu className="gap-1">
            <SidebarNavLink
              to="/chat"
              label={copy.sidebar.newChat}
              icon={<PlusIcon />}
              active={isActive('/chat')}
              onNavigate={closeSheet}
              emphasis
              tooltipContent={newChatTooltip}
              showTooltipExpanded
            />
            <SidebarMenuItem>
              <SidebarMenuButton
                type="button"
                size="default"
                data-search-trigger="true"
                aria-label={copy.command.trigger}
                aria-keyshortcuts={
                  platform.desktop ? (platform.apple ? 'Meta+K' : 'Control+K') : undefined
                }
                tooltip={isMobile ? undefined : { children: searchTooltip }}
                className={`${MENU_BUTTON} rounded-xl border border-sidebar-border/85 bg-sidebar/45 text-sidebar-foreground/80 hover:border-sidebar-border hover:bg-sidebar-accent hover:text-sidebar-accent-foreground`}
                onClick={() => {
                  closeSheet()
                  openCommandSearch()
                }}
              >
                <SearchIcon />
                <span className="min-w-0 flex-1 truncate text-left group-data-[collapsible=icon]:hidden">
                  {copy.command.trigger}
                </span>
                {platform.desktop ? (
                  <Kbd className="ml-auto group-data-[collapsible=icon]:hidden">
                    {copy.shortcuts.keys.palette[platform.apple ? 'mac' : 'other']}
                  </Kbd>
                ) : null}
              </SidebarMenuButton>
            </SidebarMenuItem>

            {/* Tools nav: Mera Stash · Studio (3 links) · Characters · Progress */}
            <SidebarNavLink
              to="/library"
              label={copy.nav.library}
              icon={<LibraryIcon />}
              active={isActive('/library')}
              onNavigate={closeSheet}
            />
            <div className="group-data-[collapsible=icon]:hidden">
              <SidebarMenuItem className="min-w-0">
                <SidebarMenuButton
                  type="button"
                  size="default"
                  aria-expanded={studioOpen}
                  aria-label={copy.sidebar.studioAria}
                  aria-controls="sidebar-studio-panel"
                  className={cn(
                    `${MENU_BUTTON} rounded-xl`,
                    studioRouteActive &&
                      !studioOpen &&
                      'bg-sidebar-accent text-sidebar-accent-foreground',
                  )}
                  onClick={toggleStudio}
                >
                  <LayersIcon />
                  <span className="min-w-0 flex-1 truncate text-left">{copy.sidebar.studio}</span>
                  <motion.span
                    aria-hidden="true"
                    initial={false}
                    animate={{ rotate: studioOpen ? 90 : 0 }}
                    transition={reduced ? { duration: 0 } : spring.snappy}
                    className="inline-flex shrink-0 text-sidebar-foreground/60"
                  >
                    <ChevronRightIcon className="size-3.5" />
                  </motion.span>
                </SidebarMenuButton>
                <AnimatePresence initial={false}>
                  {studioOpen ? (
                    <motion.div
                      id="sidebar-studio-panel"
                      key="sidebar-studio-panel"
                      initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                      exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{ duration: duration.fast, ease: ease.out }}
                      className="overflow-hidden"
                    >
                      <SidebarMenu className="gap-0.5 pt-0.5 pl-2">
                        <SidebarNavLink
                          to="/games"
                          label={copy.nav.games}
                          icon={<Gamepad2Icon />}
                          active={isActive('/games')}
                          onNavigate={closeSheet}
                        />
                        <SidebarNavLink
                          to="/cheatsheets"
                          label={copy.nav.cheatSheets}
                          icon={<NotebookPenIcon />}
                          active={isActive('/cheatsheets')}
                          onNavigate={closeSheet}
                        />
                        <SidebarNavLink
                          to="/visualisations"
                          label={copy.sidebar.visuals}
                          icon={<PresentationIcon />}
                          active={isActive('/visualisations')}
                          onNavigate={closeSheet}
                        />
                        <SidebarNavLink
                          to="/flashcards"
                          label={copy.nav.flashcards}
                          icon={<SquareStackIcon />}
                          active={isActive('/flashcards')}
                          onNavigate={closeSheet}
                        />
                      </SidebarMenu>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </SidebarMenuItem>
            </div>
            <div className="hidden group-data-[collapsible=icon]:block">
              <SidebarMenuItem>
                <DropdownMenu>
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              aria-label={copy.sidebar.studio}
                              data-active={studioRouteActive ? 'true' : undefined}
                              className={cn(
                                'sidebar-nav-link mx-auto size-11 shrink-0 justify-center rounded-xl p-0 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground aria-expanded:bg-sidebar-accent aria-expanded:text-sidebar-accent-foreground',
                                studioRouteActive &&
                                  'bg-sidebar-accent text-sidebar-accent-foreground',
                              )}
                            />
                          }
                        />
                      }
                    >
                      <LayersIcon aria-hidden="true" />
                    </TooltipTrigger>
                    <TooltipContent side="right" align="center" sideOffset={4}>
                      {copy.sidebar.studio}
                    </TooltipContent>
                  </Tooltip>
                  <DropdownMenuContent side="right" align="start" sideOffset={8} className="min-w-48">
                    <DropdownMenuItem
                      className="min-h-11 sm:min-h-9"
                      onClick={() => go('/games')}
                    >
                      <Gamepad2Icon aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{copy.nav.games}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="min-h-11 sm:min-h-9"
                      onClick={() => go('/cheatsheets')}
                    >
                      <NotebookPenIcon aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{copy.nav.cheatSheets}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="min-h-11 sm:min-h-9"
                      onClick={() => go('/visualisations')}
                    >
                      <PresentationIcon aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{copy.sidebar.visuals}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="min-h-11 sm:min-h-9"
                      onClick={() => go('/flashcards')}
                    >
                      <SquareStackIcon aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{copy.nav.flashcards}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </SidebarMenuItem>
            </div>
            <SidebarNavLink
              to="/characters"
              label={copy.nav.characters}
              icon={<UsersIcon />}
              active={isActive('/characters')}
              onNavigate={closeSheet}
            />
            <SidebarNavLink
              to="/progress"
              label={copy.nav.progress}
              icon={<TrendingUpIcon />}
              active={isActive('/progress')}
              onNavigate={closeSheet}
            />
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent className={isMobile ? 'flex-none! overflow-visible!' : undefined}>
          <ThreadList onNavigate={closeSheet} />
        </SidebarContent>

        <SidebarFooter className="sticky bottom-0 z-header gap-0 border-t border-sidebar-border bg-sidebar px-2 pt-1 pb-[max(env(safe-area-inset-bottom),0.25rem)] group-data-[collapsible=icon]:px-1 max-md:mt-auto">
          <SidebarProfile onNavigate={closeSheet} />
        </SidebarFooter>
      </Sidebar>
      {searchRequested ? (
        <Suspense fallback={null}>
          <CommandSearch />
        </Suspense>
      ) : null}
      <ShortcutsDialog />
    </>
  )
}
