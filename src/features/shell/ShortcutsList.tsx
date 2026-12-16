import { cn } from 'cn'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { copy } from '@/copy'

type ShortcutItem = {
  readonly label: string
  readonly mac: readonly string[]
  readonly win: readonly string[]
}

function Keys({ keys }: { keys: readonly string[] }) {
  return (
    <KbdGroup>
      {keys.map((key, index) => (
        <Kbd key={`${key}-${index}`}>{key}</Kbd>
      ))}
    </KbdGroup>
  )
}

function ShortcutRow({ item }: { item: ShortcutItem }) {
  const sameOnBoth = item.mac.join('|') === item.win.join('|')
  return (
    <li className="flex min-h-11 min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3 py-2">
      <span className="min-w-0 flex-1 text-sm text-foreground wrap-break-word">{item.label}</span>
      {sameOnBoth ? (
        <Keys keys={item.mac} />
      ) : (
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="flex items-center gap-1.5">
            <span className="w-7 text-right font-hand text-[10px] leading-none font-bold text-muted-foreground">
              {copy.shortcuts.macLabel}
            </span>
            <Keys keys={item.mac} />
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-7 text-right font-hand text-[10px] leading-none font-bold text-muted-foreground">
              {copy.shortcuts.winLabel}
            </span>
            <Keys keys={item.win} />
          </span>
        </span>
      )}
    </li>
  )
}

export type ShortcutsListProps = {
  className?: string
  /** Two balanced columns on wide surfaces (shortcuts dialog on desktop). */
  columns?: boolean
}

/** Grouped keyboard shortcuts with both Mac and Windows keys (dialog + Settings › About). */
export function ShortcutsList({ className, columns = false }: ShortcutsListProps) {
  return (
    <div
      data-slot="shortcuts-list"
      className={cn(
        columns ? 'grid min-w-0 gap-3 sm:grid-cols-2' : 'flex min-w-0 flex-col gap-3',
        className,
      )}
    >
      {copy.shortcuts.groups.map((group) => (
        <section key={group.label} className="flex min-w-0 flex-col gap-1.5">
          <h3 className="font-hand text-xs font-bold text-muted-foreground">{group.label}</h3>
          <ul className="flex min-w-0 flex-col divide-y divide-border/70 overflow-hidden rounded-lg border border-border bg-card/60">
            {group.items.map((item) => (
              <ShortcutRow key={item.label} item={item} />
            ))}
          </ul>
        </section>
      ))}
      <p
        className={cn(
          'min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word',
          columns && 'sm:col-span-2',
        )}
      >
        {copy.shortcuts.legend}
      </p>
    </div>
  )
}
