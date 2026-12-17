import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuth0 } from '@auth0/auth0-react'
import {
  ChevronsUpDownIcon,
  DownloadIcon,
  KeyboardIcon,
  LogOutIcon,
  SettingsIcon,
  SparklesIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { Mascot } from '@/components/brand/Mascot'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SidebarMenu, SidebarMenuItem } from '@/components/ui/sidebar'
import { copy } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'
import { useSoul } from '@/lib/repos/soul'
import { clearActiveScope } from '@/lib/user-scope'
import { PointsChip } from '@/features/progress/PointsChip'
import { useShortcuts } from '@/stores/shortcuts'

const isApplePlatform = (): boolean => {
  if (typeof navigator === 'undefined') return false
  const platform = navigator.platform || navigator.userAgent || ''
  return /Mac|iPhone|iPad|iPod/i.test(platform)
}

export type SidebarProfileProps = {
  /** Closes the mobile sidebar sheet after navigating. */
  onNavigate: () => void
}

/**
 * Bottom profile row (Claude/ChatGPT pattern): learner avatar + name, optional
 * compact streak chip when gamification is on, and a menu for Settings,
 * Shortcuts, the intro and backup. Collapsed desktop rail shows the avatar only.
 */
export function SidebarProfile({ onNavigate }: SidebarProfileProps) {
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const soul = useSoul()
  const isApple = useMemo(() => isApplePlatform(), [])
  const { user, logout } = useAuth0()
  const [loggingOut, setLoggingOut] = useState(false)
  const accountEmail = user?.email?.trim() || null

  const name = soul?.name?.trim() ?? ''
  const hasSoul = name.length > 0
  const initial = hasSoul ? (Array.from(name)[0] ?? '').toUpperCase() : ''
  const displayName = hasSoul ? name : copy.sidebar.profile.guestName

  const go = (to: string) => {
    onNavigate()
    navigate(to)
  }

  const openShortcuts = () => {
    onNavigate()
    useShortcuts.getState().setOpen(true)
  }

  const handleLogout = async () => {
    if (loggingOut) return
    setLoggingOut(true)
    onNavigate()
    clearActiveScope()
    try {
      await logout({ logoutParams: { returnTo: `${window.location.origin}/login` } })
    } catch {
      // Auth0 logout did not navigate: reload so RequireAuth re-syncs the scope.
      window.location.reload()
    }
  }

  return (
    <div
      data-slot="sidebar-profile"
      className="flex min-w-0 items-center gap-1 group-data-[collapsible=icon]:justify-center"
    >
      <SidebarMenu className="min-w-0 flex-1 group-data-[collapsible=icon]:flex-none">
        <SidebarMenuItem className="min-w-0">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={`${copy.sidebar.profile.menuLabel}: ${displayName}`}
                  title={displayName}
                  className={cn(
                    'sidebar-row w-full min-w-0 flex-1 justify-start gap-2 rounded-xl px-2 text-sidebar-foreground',
                    'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground aria-expanded:bg-sidebar-accent aria-expanded:text-sidebar-accent-foreground',
                    'group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0',
                  )}
                />
              }
            >
              {hasSoul ? (
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-full border border-foreground/30 bg-sticky font-display text-sm leading-none text-foreground md:pointer-fine:size-7"
                >
                  {initial}
                </span>
              ) : (
                <Mascot
                  size="sm"
                  track={false}
                  className="pointer-events-none size-8 shrink-0 md:pointer-fine:size-7"
                />
              )}
              <span className="min-w-0 flex-1 truncate text-left text-sm font-medium group-data-[collapsible=icon]:hidden">
                {displayName}
              </span>
              <ChevronsUpDownIcon
                aria-hidden="true"
                className="size-3.5 shrink-0 text-sidebar-foreground/60 group-data-[collapsible=icon]:hidden"
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" sideOffset={6} className="min-w-56">
              <div className="flex min-w-0 flex-col gap-0.5 px-2 py-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  {copy.auth.account.label}
                </span>
                <span
                  className="truncate text-sm text-foreground"
                  title={accountEmail ?? undefined}
                >
                  {accountEmail ?? copy.auth.account.fallbackEmail}
                </span>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="min-h-11 sm:min-h-9" onClick={() => go('/settings')}>
                <SettingsIcon aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{copy.sidebar.profile.settings}</span>
                <DropdownMenuShortcut>{isApple ? '⌘,' : 'Ctrl ,'}</DropdownMenuShortcut>
              </DropdownMenuItem>
              {!isMobile ? (
                <DropdownMenuItem
                  className="min-h-11 sm:min-h-9"
                  onClick={openShortcuts}
                >
                  <KeyboardIcon aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{copy.sidebar.profile.shortcuts}</span>
                  <DropdownMenuShortcut>?</DropdownMenuShortcut>
                </DropdownMenuItem>
              ) : null}
              {!hasSoul ? (
                <DropdownMenuItem className="min-h-11 sm:min-h-9" onClick={() => go('/welcome')}>
                  <SparklesIcon aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{copy.sidebar.profile.intro}</span>
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuSeparator />
              <DropdownMenuItem className="min-h-11 sm:min-h-9" onClick={() => go('/settings/data')}>
                <DownloadIcon aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{copy.sidebar.profile.backup}</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="min-h-11 sm:min-h-9"
                disabled={loggingOut}
                onClick={() => void handleLogout()}
              >
                <LogOutIcon aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">
                  {loggingOut ? copy.auth.account.logoutBusy : copy.auth.account.logout}
                </span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
      <div className="min-w-0 shrink-0 group-data-[collapsible=icon]:hidden">
        <PointsChip compact onNavigate={onNavigate} />
      </div>
    </div>
  )
}
