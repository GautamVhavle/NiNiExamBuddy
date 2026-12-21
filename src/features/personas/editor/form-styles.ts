// Shared paper-form classes for the character build room
// (docs/design-system.md §7 Characters studio). Tokens only; inputs stay
// 16 px so phones never zoom on focus.

export const PAPER_FIELD_CLASS =
  'min-h-11 rounded-xl border-2 border-foreground/35 bg-paper px-3 text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:border-primary md:text-base'

export const PAPER_TEXTAREA_CLASS =
  'rounded-xl border-2 border-foreground/35 bg-paper px-3 py-2 text-base leading-relaxed text-foreground shadow-none placeholder:text-muted-foreground focus-visible:border-primary md:text-base'

export const PAPER_LABEL_CLASS = 'font-hand text-sm leading-none font-bold text-foreground'

export const PAPER_COUNTER_CLASS =
  'shrink-0 rounded-full border border-foreground/20 bg-card/60 px-2 py-0.5 font-mono text-xs leading-none text-muted-foreground tabular-nums'

export const PAPER_COUNTER_OVER_CLASS =
  'border-destructive/50 bg-destructive/10 text-destructive'

export const PAPER_CHIP_CLASS =
  'min-h-11 w-auto gap-1.5 rounded-md border-2 border-foreground/30 bg-paper px-3 text-sm whitespace-normal text-foreground shadow-none transition-[background-color,border-color,box-shadow] duration-150 ease-out aria-pressed:border-foreground/80 aria-pressed:bg-hl-1/50 aria-pressed:shadow-ink motion-reduce:transition-none'
