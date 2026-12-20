import { UserRoundIcon } from 'lucide-react'
import { copy } from '@/copy'

export type SidebarAccountHeaderProps = {
  email: string | null
}

/**
 * Account header inside the sidebar profile menu: label + signed-in email.
 * Long emails truncate with the full address in `title`; the group is named
 * by the existing `copy.auth.account.signedIn` line for screen readers.
 */
export function SidebarAccountHeader({ email }: SidebarAccountHeaderProps) {
  const shownEmail = email ?? copy.auth.account.fallbackEmail
  return (
    <div
      role="group"
      aria-label={copy.auth.account.signedIn}
      data-slot="sidebar-account"
      className="flex min-w-0 flex-col gap-0.5 rounded-lg bg-muted/50 px-2.5 py-2"
    >
      <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <UserRoundIcon aria-hidden="true" className="size-3.5 shrink-0" />
        {copy.auth.account.label}
      </span>
      <span
        data-slot="sidebar-account-email"
        className="min-w-0 truncate text-sm font-medium text-foreground"
        title={shownEmail}
      >
        {shownEmail}
      </span>
    </div>
  )
}
