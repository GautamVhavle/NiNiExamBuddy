import { Suspense, lazy, useCallback, useEffect, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import {
  LibraryIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  TrendingUpIcon,
  UsersIcon,
} from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { Kbd } from '@/components/ui/kbd'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  useSidebar,
} from '@/components/ui/sidebar'
import { copy } from '@/copy'
import { PointsChip } from '@/features/progress/PointsChip'
import { openCommandSearch, useCommandSearch } from '@/stores/command-search'
import { ThreadList } from './ThreadList'

// cmdk + dialog/drawer only load once the palette is opened for the first time.
const CommandSearch = lazy(() =>
  import('./CommandSearch').then((module) => ({ default: module.CommandSearch })),
)

/** 44 px touch targets; the icon rail is widened to 60 px in `router.tsx` to fit them. */
const MENU_BUTTON =
  'min-h-11 group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:justify-center'

type SidebarNavLinkProps = {
  to: string
  label: string
  icon: ReactNode
  active: boolean
  onNavigate: () => void
  emphasis?: boolean
}

function SidebarNavLink({
  to,
  label,
  icon,
  active,
  onNavigate,
  emphasis = false,
}: SidebarNavLinkProps) {
  const { isMobile } = useSidebar()

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        render={<NavLink to={to} end={to === '/'} onClick={onNavigate} />}
        aria-label={label}
        isActive={active}
        // Tooltips are desktop-only: on phones the hidden TooltipTrigger would
        // swallow the first Escape press meant to close the sidebar sheet.
        tooltip={isMobile ? undefined : label}
        size="lg"
        className={
          emphasis
            ? `${MENU_BUTTON} rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-soft hover:bg-sidebar-primary/90 hover:text-sidebar-primary-foreground active:bg-sidebar-primary/90 data-active:bg-sidebar-primary data-active:text-sidebar-primary-foreground`
            : `${MENU_BUTTON} rounded-xl`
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
 * Threads, notebooks and command search are mounted here; the points chip
 * slot is filled by Task 9.3.
 */
export function AppSidebar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { isMobile, state, setOpenMobile } = useSidebar()
  const collapsed = !isMobile && state === 'collapsed'
  const searchOpen = useCommandSearch((state) => state.open)
  const [searchRequested, setSearchRequested] = useState(false)

  const closeSheet = useCallback(() => setOpenMobile(false), [setOpenMobile])

  useEffect(() => {
    setOpenMobile(false)
  }, [pathname, setOpenMobile])

  useEffect(() => {
    if (searchOpen) setSearchRequested(true)
  }, [searchOpen])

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
    to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`)

  return (
    <>
      <Sidebar collapsible="icon" className="h-dvh border-sidebar-border">
        <SidebarHeader className="gap-2 px-2 pt-[max(env(safe-area-inset-top),0.5rem)] group-data-[collapsible=icon]:px-1">
          <div className="flex min-w-0 items-center justify-center px-2 py-1 group-data-[collapsible=icon]:px-0">
            <Logo showWordmark={!collapsed} className="min-w-0" />
          </div>

          <PointsChip collapsed={collapsed} onNavigate={closeSheet} />

          <SidebarMenu className="gap-1.5">
            <SidebarNavLink
              to="/"
              label={copy.sidebar.newChat}
              icon={<PlusIcon />}
              active={isActive('/')}
              onNavigate={closeSheet}
              emphasis
            />
            <SidebarMenuItem>
              <SidebarMenuButton
                type="button"
                size="lg"
                data-search-trigger="true"
                aria-label={copy.sidebar.search}
                aria-keyshortcuts="Meta+K Control+K"
                tooltip={isMobile ? undefined : copy.sidebar.search}
                className={`${MENU_BUTTON} rounded-xl border border-sidebar-border/85 bg-sidebar/45 text-sidebar-foreground/80 hover:border-sidebar-border hover:bg-sidebar-accent hover:text-sidebar-accent-foreground`}
                onClick={() => {
                  closeSheet()
                  openCommandSearch()
                }}
              >
                <SearchIcon />
                <span className="min-w-0 flex-1 truncate text-left group-data-[collapsible=icon]:hidden">
                  {copy.sidebar.search}
                </span>
                <Kbd className="ml-auto group-data-[collapsible=icon]:hidden">
                  {copy.sidebar.searchShortcut}
                </Kbd>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
          <ThreadList onNavigate={closeSheet} />
        </SidebarContent>

        <SidebarFooter className="px-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] group-data-[collapsible=icon]:px-1">
          <SidebarSeparator className="mb-1" />
          <SidebarMenu className="gap-0.5">
            <SidebarNavLink
              to="/library"
              label={copy.nav.library}
              icon={<LibraryIcon />}
              active={isActive('/library')}
              onNavigate={closeSheet}
            />
            <SidebarNavLink
              to="/progress"
              label={copy.nav.progress}
              icon={<TrendingUpIcon />}
              active={isActive('/progress')}
              onNavigate={closeSheet}
            />
            <SidebarNavLink
              to="/characters"
              label={copy.nav.characters}
              icon={<UsersIcon />}
              active={isActive('/characters')}
              onNavigate={closeSheet}
            />
            <SidebarNavLink
              to="/settings"
              label={copy.nav.settings}
              icon={<SettingsIcon />}
              active={isActive('/settings')}
              onNavigate={closeSheet}
            />
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      {searchRequested ? (
        <Suspense fallback={null}>
          <CommandSearch />
        </Suspense>
      ) : null}
    </>
  )
}
