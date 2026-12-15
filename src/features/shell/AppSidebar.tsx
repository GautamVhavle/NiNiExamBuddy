import { useCallback, useEffect, type ReactNode } from 'react'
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
import { openCommandSearch } from '@/stores/command-search'
import { CommandSearch } from './CommandSearch'
import { ThreadList } from './ThreadList'

/** 44 px touch targets; the icon rail is widened to 60 px in `router.tsx` to fit them. */
const MENU_BUTTON =
  'min-h-11 group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:justify-center'

type SidebarNavLinkProps = {
  to: string
  label: string
  icon: ReactNode
  active: boolean
  onNavigate: () => void
}

function SidebarNavLink({ to, label, icon, active, onNavigate }: SidebarNavLinkProps) {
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
        className={MENU_BUTTON}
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

  const closeSheet = useCallback(() => setOpenMobile(false), [setOpenMobile])

  useEffect(() => {
    setOpenMobile(false)
  }, [pathname, setOpenMobile])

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
        <SidebarHeader className="gap-2 pt-[max(env(safe-area-inset-top),0.5rem)]">
          <div className="flex min-w-0 items-center justify-center px-2 py-1 group-data-[collapsible=icon]:px-0">
            <Logo showWordmark={!collapsed} className="min-w-0" />
          </div>

          {/* Task 9.3 mounts <PointsChip /> in this slot. */}
          <div
            data-slot="points-chip-slot"
            className="flex min-h-11 min-w-0 items-center justify-center rounded-md border border-dashed border-sidebar-border px-2 text-sidebar-foreground/70 group-data-[collapsible=icon]:px-0"
          >
            <span aria-hidden="true" className="min-w-0 truncate font-hand text-sm">
              {collapsed ? '🧠' : '🔥 — · 🧠 —'}
            </span>
            <span className="sr-only">{copy.progress.pointsTooltip}</span>
          </div>

          <SidebarMenu>
            <SidebarNavLink
              to="/"
              label={copy.sidebar.newChat}
              icon={<PlusIcon />}
              active={isActive('/')}
              onNavigate={closeSheet}
            />
            <SidebarMenuItem>
              <SidebarMenuButton
                type="button"
                size="lg"
                aria-label={copy.sidebar.search}
                aria-keyshortcuts="Meta+K Control+K"
                tooltip={isMobile ? undefined : copy.sidebar.search}
                className={MENU_BUTTON}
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

        <SidebarFooter className="pb-[max(env(safe-area-inset-bottom),0.5rem)]">
          <SidebarSeparator className="mb-1" />
          <SidebarMenu>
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
      <CommandSearch />
    </>
  )
}
