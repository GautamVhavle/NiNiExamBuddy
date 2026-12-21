import type { ComponentType, SVGProps } from 'react'
import { useId } from 'react'
import { motion } from 'motion/react'
import {
  InfoIcon,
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
import { presets, useMotionPrefs } from '@/lib/motion'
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

type GestureKind =
  | 'tap'
  | 'tap-outside'
  | 'swipe-down'
  | 'tap-avatar'
  | 'send'
  | 'enter'
  | 'option'
  | 'hide'

const PLATFORM_ICON: Record<PlatformId, ComponentType<SVGProps<SVGSVGElement>>> = {
  mac: LaptopIcon,
  windows: MonitorIcon,
  linux: TerminalIcon,
  tablet: TabletIcon,
  phone: SmartphoneIcon,
}

/** Touch gesture cards reuse the existing item ids for their inline diagram. */
const GESTURE_KIND: Record<string, GestureKind> = {
  sidebar: 'tap',
  outside: 'tap-outside',
  swipe: 'swipe-down',
  trick: 'tap-avatar',
  send: 'send',
  newline: 'enter',
  option: 'option',
  buddy: 'hide',
}

const GROUP_TONES = ['bg-hl-1', 'bg-hl-2', 'bg-hl-3'] as const
const DIAGRAM_TONES = [
  'bg-hl-1 text-hl-ink',
  'bg-hl-2 text-hl-ink',
  'bg-hl-3 text-hl-ink',
] as const

const PREVIEW_PLATFORMS: Record<PlatformId, PlatformInfo> = {
  mac: { id: 'mac', desktop: true, apple: true, touch: false, modifier: '⌘' },
  windows: { id: 'windows', desktop: true, apple: false, touch: false, modifier: 'Ctrl' },
  linux: { id: 'linux', desktop: true, apple: false, touch: false, modifier: 'Ctrl' },
  tablet: { id: 'tablet', desktop: false, apple: false, touch: true, modifier: 'Ctrl' },
  phone: { id: 'phone', desktop: false, apple: false, touch: true, modifier: 'Ctrl' },
}

const STAGGER_S = 0.03
const KBD_CLASS =
  'h-6 min-w-6 rounded-md border border-border/80 bg-background px-1.5 text-xs font-semibold text-foreground'

function groupToneAt(index: number): string {
  return GROUP_TONES[index % GROUP_TONES.length] ?? GROUP_TONES[0]
}

function diagramToneAt(index: number): string {
  return DIAGRAM_TONES[index % DIAGRAM_TONES.length] ?? DIAGRAM_TONES[0]
}

function resolveKey(key: string, platform: PlatformInfo): string {
  return key === 'mod' ? platform.modifier : key
}

/** Simple inline gesture diagrams (stroke inherits the tile's ink token). */
function GestureDiagram({ kind }: { kind: GestureKind }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5"
    >
      {kind === 'tap' ? (
        <>
          <rect x="4.5" y="6" width="9" height="20" rx="2" />
          <path d="M7 10h4M7 13h4" opacity="0.55" />
          <circle cx="21" cy="17" r="5.5" />
          <circle cx="21" cy="17" r="1.5" fill="currentColor" stroke="none" />
        </>
      ) : null}
      {kind === 'tap-outside' ? (
        <>
          <rect x="5" y="5" width="15" height="18" rx="2" />
          <path d="M8 9h9M8 12h6" opacity="0.55" />
          <circle cx="23.5" cy="23.5" r="4" />
          <circle cx="23.5" cy="23.5" r="1.3" fill="currentColor" stroke="none" />
        </>
      ) : null}
      {kind === 'swipe-down' ? (
        <>
          <rect x="7" y="14" width="18" height="13" rx="2" />
          <path d="M14 17h4" />
          <path d="M16 3v10" />
          <path d="m12.5 9.5 3.5 3.5 3.5-3.5" />
        </>
      ) : null}
      {kind === 'tap-avatar' ? (
        <>
          <circle cx="15" cy="18" r="7.5" />
          <path d="m9.8 13.2.9-5.2 3.8 2.4M20.2 13.2l-.9-5.2-3.8 2.4" />
          <circle cx="12.2" cy="17.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="17.8" cy="17.5" r="1" fill="currentColor" stroke="none" />
          <path d="M13.4 21q1.6 1.2 3.2 0" />
          <path d="M25.5 5v3M24 6.5h3" />
        </>
      ) : null}
      {kind === 'send' ? (
        <>
          <path d="M5 15 27 6l-7 20-4.5-8.5z" />
          <path d="M15.5 17.5 27 6" />
        </>
      ) : null}
      {kind === 'enter' ? (
        <>
          <path d="M24 7v8a5 5 0 0 1-5 5H8" />
          <path d="m12 15-5 5 5 5" />
        </>
      ) : null}
      {kind === 'option' ? (
        <>
          <rect x="5" y="8" width="22" height="16" rx="3" />
          <circle cx="12" cy="16" r="3.2" />
          <path d="m10.7 16 1 1.1 2-2.2" />
          <path d="M18 14h5M18 18h3" />
        </>
      ) : null}
      {kind === 'hide' ? (
        <>
          <path d="M4 16s4.5-7 12-7 12 7 12 7-4.5 7-12 7S4 16 4 16Z" />
          <circle cx="16" cy="16" r="3" />
          <path d="m6 6 20 20" />
        </>
      ) : null}
    </svg>
  )
}

function Keys({ keys, platform }: { keys: readonly string[]; platform: PlatformInfo }) {
  return (
    <KbdGroup className="shrink-0">
      {keys.map((key, index) => (
        <Kbd key={`${key}-${index}`} className={KBD_CLASS}>
          {resolveKey(key, platform)}
        </Kbd>
      ))}
    </KbdGroup>
  )
}

function ShortcutRow({
  item,
  platform,
  touch,
  tone,
}: {
  item: ShortcutItem
  platform: PlatformInfo
  touch: boolean
  tone: string
}) {
  return (
    <li
      data-slot="shortcuts-row"
      className={cn(
        'flex min-w-0 items-center justify-between gap-3',
        touch ? 'min-h-14 py-2.5' : 'min-h-12 py-2.5',
      )}
    >
      {touch ? (
        <span
          aria-hidden="true"
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 shadow-ink',
            tone,
          )}
        >
          <GestureDiagram kind={GESTURE_KIND[item.id] ?? 'tap'} />
        </span>
      ) : null}
      <span className="min-w-0 flex-1 text-sm leading-snug text-foreground wrap-break-word">
        {item.label}
      </span>
      <Keys keys={item.keys} platform={platform} />
    </li>
  )
}

export type ShortcutsListProps = {
  className?: string
  /** Two balanced columns once the list has room (shortcuts dialog on desktop). */
  columns?: boolean
  /** Platform override for static previews; defaults to the detected device. */
  platform?: PlatformInfo
}

/**
 * Platform-tailored shortcut cheat sheet. The browser fingerprint picks one of
 * mac / windows / linux / tablet / phone: desktop OSes see that OS's modifier
 * keys (⌘ vs Ctrl) and keyboard cards; phones and tablets see gesture cards
 * with inline diagrams instead of useless keys.
 */
export function ShortcutsList({
  className,
  columns = false,
  platform: platformOverride,
}: ShortcutsListProps) {
  const id = useId()
  const detected = usePlatform()
  const { reduced } = useMotionPrefs()
  const platform = platformOverride ?? detected
  const PlatformIcon = PLATFORM_ICON[platform.id]
  const touch = !platform.desktop
  const groups: readonly ShortcutGroup[] = touch
    ? copy.shortcuts.touchGroups
    : copy.shortcuts.groups

  return (
    <div
      data-slot="shortcuts-list"
      data-platform={platform.id}
      className={cn('@container flex min-w-0 flex-col gap-4', className)}
    >
      <div
        data-slot="shortcuts-platform"
        className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5"
      >
        <Badge variant="hand" className="shrink-0 gap-1.5 py-1 text-xs">
          <PlatformIcon aria-hidden="true" />
          {copy.shortcuts.platform[platform.id]}
        </Badge>
        <span className="min-w-0 flex-1 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
          {copy.shortcuts.lead[platform.id]}
        </span>
      </div>

      <motion.div
        initial={reduced ? false : 'hidden'}
        animate="visible"
        variants={{
          hidden: {},
          visible: { transition: { staggerChildren: reduced ? 0 : STAGGER_S } },
        }}
        className={cn(
          'min-w-0',
          columns ? '@min-[32rem]:columns-2 @min-[32rem]:gap-4' : 'flex flex-col gap-4',
        )}
      >
        {groups.map((group, groupIndex) => {
          const headingId = `${id}-${group.id}`
          const tone = groupToneAt(groupIndex)
          const diagramTone = diagramToneAt(groupIndex)
          return (
            <motion.section
              key={group.id}
              aria-labelledby={headingId}
              data-slot="shortcuts-group"
              data-group={group.id}
              variants={presets.enterUp}
              className={cn(
                'min-w-0 rounded-xl border-2 border-foreground/80 bg-card px-4 py-3.5 shadow-ink',
                columns && 'mb-4 break-inside-avoid last:mb-0',
              )}
            >
              <h3
                id={headingId}
                data-slot="shortcuts-group-heading"
                className="mb-2 flex min-w-0 items-center gap-2 font-hand text-base leading-tight font-bold text-foreground"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'inline-block h-4 w-1.5 shrink-0 rounded-full border border-foreground/70',
                    tone,
                  )}
                />
                <span className="min-w-0 wrap-break-word">{group.label}</span>
              </h3>
              <ul className="flex min-w-0 flex-col divide-y divide-dashed divide-border/80">
                {group.items.map((item) => (
                  <ShortcutRow
                    key={item.id}
                    item={item}
                    platform={platform}
                    touch={touch}
                    tone={diagramTone}
                  />
                ))}
              </ul>
            </motion.section>
          )
        })}
      </motion.div>

      {platform.desktop ? (
        <div
          data-slot="shortcuts-footer"
          role="note"
          className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-dashed border-border/80 bg-card/60 px-3 py-2 font-hand text-xs leading-snug text-muted-foreground"
        >
          <Kbd className={KBD_CLASS}>{copy.shortcuts.keys.escape}</Kbd>{' '}
          <span className="min-w-0 wrap-break-word">{copy.shortcuts.footer.closeHint}</span>
        </div>
      ) : (
        <p
          data-slot="shortcuts-footer"
          role="note"
          className="flex min-w-0 items-start gap-2 rounded-lg border border-dashed border-border/80 bg-card/60 px-3 py-2 font-hand text-xs leading-snug text-muted-foreground"
        >
          <InfoIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <span className="min-w-0 wrap-break-word">{copy.shortcuts.footer.touchNote}</span>
        </p>
      )}
    </div>
  )
}

export type ShortcutsListPreviewProps = {
  platformId?: PlatformId
  columns?: boolean
  className?: string
}

/** Static preview of the platform-tailored cheat sheet for /dev/kitchen-sink. */
export function ShortcutsListPreview({
  platformId = 'mac',
  columns = false,
  className,
}: ShortcutsListPreviewProps) {
  return (
    <div
      data-slot="shortcuts-list-preview"
      data-preview-platform={platformId}
      className={cn(
        'min-w-0 rounded-xl border-2 border-foreground/80 bg-paper p-4 text-foreground shadow-ink sm:p-5',
        className,
      )}
    >
      <ShortcutsList platform={PREVIEW_PLATFORMS[platformId]} columns={columns} />
    </div>
  )
}
