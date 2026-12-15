// ChoiceGroup.tsx, single-choice option sets built on shadcn ToggleGroup
// (Base UI flavour: value is an array). Three explicit layouts: wrapping chips,
// card rows (2-up on larger screens) and a vertical list.
import type { ReactNode } from 'react'
import { cn } from 'cn'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export type ChoiceOption<T extends string> = {
  value: T
  label: ReactNode
  description?: ReactNode
  leading?: ReactNode
}

export type ChoiceGroupLayout = 'chips' | 'cards' | 'list'

export type ChoiceGroupProps<T extends string> = {
  value: T
  onChange: (value: T) => void
  options: readonly ChoiceOption<T>[]
  ariaLabel: string
  layout?: ChoiceGroupLayout
  /** Card column count on ≥sm (default 2; use 3 for 3-option sets like daily goals). */
  columns?: 2 | 3
  className?: string
}

const PRESSED_CLASS =
  'data-pressed:border-primary data-pressed:bg-accent data-pressed:text-accent-foreground'

export function ChoiceGroup<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  layout = 'chips',
  columns = 2,
  className,
}: ChoiceGroupProps<T>) {
  const isList = layout === 'list'
  const isChips = layout === 'chips'

  return (
    <ToggleGroup
      orientation={isList ? 'vertical' : 'horizontal'}
      value={[value]}
      onValueChange={(next) => {
        const picked = next[0]
        if (typeof picked === 'string' && picked !== value) onChange(picked as T)
      }}
      aria-label={ariaLabel}
      className={cn(isList ? 'w-full' : 'flex w-full flex-wrap gap-2', className)}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          className={cn(
            'h-auto min-h-11 whitespace-normal border border-input bg-transparent text-left font-normal outline-none focus-visible:ring-3 focus-visible:ring-ring',
            PRESSED_CLASS,
            isList && 'w-full flex-col items-stretch justify-start gap-1 rounded-lg px-3 py-3',
            isChips && 'items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium',
            !isList &&
              !isChips &&
              cn(
                'w-full flex-col items-stretch justify-start gap-1 rounded-lg px-3 py-3 sm:grow-0',
                columns === 3
                  ? 'sm:w-[calc(33.333%-0.34rem)] sm:basis-[calc(33.333%-0.34rem)]'
                  : 'sm:w-[calc(50%-0.25rem)] sm:basis-[calc(50%-0.25rem)]',
              ),
          )}
        >
          {isChips ? (
            <span className="inline-flex min-w-0 items-center gap-1.5">
              {option.leading}
              <span className="min-w-0 wrap-break-word">{option.label}</span>
            </span>
          ) : (
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm font-medium">
                {option.leading}
                <span className="min-w-0 wrap-break-word">{option.label}</span>
              </span>
              {option.description ? (
                <span className="min-w-0 text-xs leading-snug font-normal text-muted-foreground wrap-break-word">
                  {option.description}
                </span>
              ) : null}
            </span>
          )}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
