// ThemePreviewCard.tsx — theme cards rendered as mini Rough Copy pages
// (docs/design-system.md §7 Settings): ruled lines, red margin, a highlighter
// swipe and a sticky note, all drawn with the theme's own tokens by putting
// `data-theme` on the nested preview wrapper. Reused by Settings › Look & feel
// and the kitchen sink.
import type { KeyboardEvent } from 'react'
import { cn } from 'cn'
import type { ThemeId } from '@shared/types'
import { THEMES } from '@/app/theme'
import { CheckIcon } from 'lucide-react'
import { copy } from '@/copy'

export type ThemeChoice = ThemeId | 'system'

export const THEME_IDS: readonly ThemeId[] = [
  'rough-copy',
  'raat-2-baje',
  'chalk-duster',
  'bubblegum',
  'mango-lassi',
  'diwali-dhamaka',
]

export const THEME_CHOICES: readonly ThemeChoice[] = ['system', ...THEME_IDS]

const RULED_BG =
  '[background-image:repeating-linear-gradient(to_bottom,transparent_0,transparent_calc(0.95rem_-_1px),var(--rule)_calc(0.95rem_-_1px),var(--rule)_0.95rem)]'

export type MiniRoughCopyPageProps = {
  theme: ThemeId
  className?: string
}

/** One miniature ruled page painted with `theme`'s tokens. Decorative only. */
export function MiniRoughCopyPage({ theme, className }: MiniRoughCopyPageProps) {
  const meta = THEMES[theme]
  return (
    <div
      data-theme={theme}
      aria-hidden="true"
      className={cn(
        'relative flex h-20 min-w-0 flex-col overflow-hidden rounded-md border border-border bg-paper p-2 text-foreground',
        RULED_BG,
        meta.mode === 'dark' && 'dark',
        className,
      )}
    >
      <span className="pointer-events-none absolute inset-y-0 left-4 w-px bg-margin" />
      <span className="relative ml-6 flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="block h-1.5 w-4/5 rounded-full bg-foreground/70" />
        <span className="block h-1.5 w-3/5 rounded-full bg-foreground/40" />
        <span className="-ml-0.5 inline-block h-2.5 w-8 -rotate-1 rounded-[1px] bg-hl-1" />
        <span className="block h-1.5 w-2/3 rounded-full bg-foreground/30" />
      </span>
      <span className="absolute right-1.5 bottom-1.5 size-4 rotate-3 rounded-[2px] border border-foreground/80 bg-sticky shadow-ink" />
    </div>
  )
}

export type ThemePreviewProps = {
  theme: ThemeChoice
  className?: string
}

/** Preview for one theme; System shows light + dark side by side. */
export function ThemePreview({ theme, className }: ThemePreviewProps) {
  if (theme === 'system') {
    return (
      <div
        role="img"
        aria-label={copy.settings.appearance.systemPreviewAria}
        className={cn('grid min-w-0 grid-cols-2 gap-1', className)}
      >
        <MiniRoughCopyPage theme="rough-copy" className="h-full min-h-20" />
        <MiniRoughCopyPage theme="raat-2-baje" className="h-full min-h-20" />
      </div>
    )
  }

  const meta = THEMES[theme]
  return (
    <div role="img" aria-label={meta.label} className={cn('min-w-0', className)}>
      <MiniRoughCopyPage theme={theme} className="h-full min-h-20" />
    </div>
  )
}

export type ThemeCardProps = {
  theme: ThemeChoice
  selected: boolean
  onSelect: (theme: ThemeChoice) => void
  /** Roving tabindex: only the selected radio is in the tab order. */
  tabIndex?: number
}

export function ThemeCard({ theme, selected, onSelect, tabIndex }: ThemeCardProps) {
  const meta = theme === 'system' ? null : THEMES[theme]
  const name = theme === 'system' ? copy.settings.appearance.systemLabel : (meta?.label ?? theme)

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={copy.settings.appearance.themeCardAria.replace('{name}', name)}
      tabIndex={tabIndex}
      onClick={() => onSelect(theme)}
      className={cn(
        'group relative flex min-h-11 min-w-0 flex-col gap-2 rounded-xl border-2 p-2 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring',
        selected
          ? 'border-primary bg-accent/50'
          : 'border-border bg-card hover:bg-muted/50',
      )}
    >
      <ThemePreview theme={theme} />
      <span className="flex min-w-0 items-start px-0.5 pb-0.5">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="min-w-0 text-sm leading-snug font-semibold wrap-break-word text-foreground">
            {name}
          </span>
          {meta ? (
            <span className="font-hand text-xs leading-none text-muted-foreground">
              {meta.mode === 'dark' ? copy.settings.appearance.darkTag : copy.settings.appearance.lightTag}
            </span>
          ) : (
            <span className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
              {copy.settings.appearance.systemDescription}
            </span>
          )}
        </span>
      </span>
      {selected ? (
        <span
          data-slot="theme-selected"
          className="absolute top-3.5 right-3.5 inline-flex size-6 items-center justify-center rounded-full border-2 border-foreground/80 bg-hl-3 text-hl-ink shadow-ink"
        >
          <CheckIcon aria-hidden="true" className="size-3.5" />
          <span className="sr-only">{copy.settings.appearance.selectedTag}</span>
        </span>
      ) : null}
    </button>
  )
}

export type ThemeCardGridProps = {
  value: ThemeChoice
  onChange: (theme: ThemeChoice) => void
  className?: string
}

export function ThemeCardGrid({ value, onChange, className }: ThemeCardGridProps) {
  // WAI-ARIA radio group: arrows move focus + selection, Home/End jump to ends.
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End']
    if (!keys.includes(event.key)) return
    const cards = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'),
    )
    const current = cards.indexOf(document.activeElement as HTMLButtonElement)
    if (current === -1) return
    let next = current
    if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = cards.length - 1
    else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      next = (current + 1) % cards.length
    } else {
      next = (current - 1 + cards.length) % cards.length
    }
    event.preventDefault()
    cards[next]?.focus()
    const nextTheme = THEME_CHOICES[next]
    if (nextTheme && nextTheme !== value) onChange(nextTheme)
  }

  return (
    <div
      role="radiogroup"
      aria-label={copy.settings.appearance.themeAria}
      onKeyDown={handleKeyDown}
      className={cn('grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3', className)}
    >
      {THEME_CHOICES.map((theme) => (
        <ThemeCard
          key={theme}
          theme={theme}
          selected={value === theme}
          tabIndex={value === theme ? 0 : -1}
          onSelect={onChange}
        />
      ))}
    </div>
  )
}
