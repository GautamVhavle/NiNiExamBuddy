import type { ComponentType, SVGProps } from 'react'
import {
  LaptopIcon,
  MonitorIcon,
  SmartphoneIcon,
  TabletIcon,
  TerminalIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { copy } from '@/copy'
import { usePlatform } from '@/lib/platform'
import type { PlatformId, PlatformInfo } from '@/lib/platform'

type ShortcutItem = {
  readonly id: string
  readonly label: string
  /** Combo keys; `'mod'` resolves to ⌘ on Mac and Ctrl on Windows/Linux. */
  readonly keys: readonly string[]
}

type ShortcutGroup = {
  readonly id: string
  readonly label: string
  readonly items: readonly ShortcutItem[]
}

const PLATFORM_ICON: Record<PlatformId, ComponentType<SVGProps<SVGSVGElement>>> = {
  mac: LaptopIcon,
  windows: MonitorIcon,
  linux: TerminalIcon,
  tablet: TabletIcon,
  phone: SmartphoneIcon,
}

function resolveKey(key: string, platform: PlatformInfo): string {
  return key === 'mod' ? platform.modifier : key
}

function Keys({ keys, platform }: { keys: readonly string[]; platform: PlatformInfo }) {
  return (
    <KbdGroup className="shrink-0">
      {keys.map((key, index) => (
        <Kbd key={`${key}-${index}`}>{resolveKey(key, platform)}</Kbd>
      ))}
    </KbdGroup>
  )
}

function ShortcutRow({ item, platform }: { item: ShortcutItem; platform: PlatformInfo }) {
  return (
    <li className="flex min-h-11 min-w-0 items-center justify-between gap-3 px-3 py-2">
      <span className="min-w-0 flex-1 text-sm leading-snug text-foreground wrap-break-word">
        {item.label}
      </span>
      <Keys keys={item.keys} platform={platform} />
    </li>
  )
}

export type ShortcutsListProps = {
  className?: string
  /** Two balanced columns on wide surfaces (shortcuts dialog on desktop). */
  columns?: boolean
}

/**
 * Platform-tailored shortcut cheat sheet. The browser fingerprint picks one of
 * mac / windows / linux / tablet / phone: desktop OSes see that OS's modifier
 * keys (⌘ vs Ctrl) and only keyboard shortcuts; phones and tablets see only tap
 * and swipe gestures instead of useless keys.
 */
export function ShortcutsList({ className, columns = false }: ShortcutsListProps) {
  const platform = usePlatform()
  const PlatformIcon = PLATFORM_ICON[platform.id]
  const groups: readonly ShortcutGroup[] = platform.desktop
    ? copy.shortcuts.groups
    : copy.shortcuts.touchGroups

  return (
    <div
      data-slot="shortcuts-list"
      data-platform={platform.id}
      className={cn('flex min-w-0 flex-col gap-3', className)}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Badge variant="hand" className="shrink-0 gap-1.5">
          <PlatformIcon aria-hidden="true" />
          {copy.shortcuts.platform[platform.id]}
        </Badge>
        <span className="min-w-0 flex-1 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
          {copy.shortcuts.lead[platform.id]}
        </span>
      </div>

      <div className={columns ? 'min-w-0 sm:columns-2 sm:gap-x-4' : 'flex min-w-0 flex-col gap-3'}>
        {groups.map((group) => (
          <section
            key={group.id}
            className={cn('min-w-0', columns && 'mb-3 break-inside-avoid')}
          >
            <h3 className="mb-1.5 font-hand text-xs font-bold text-muted-foreground">
              {group.label}
            </h3>
            <ul className="flex min-w-0 flex-col divide-y divide-border/70 overflow-hidden rounded-xl border border-border bg-card/60">
              {group.items.map((item) => (
                <ShortcutRow key={item.id} item={item} platform={platform} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
