import type * as React from 'react'
import { cn } from 'cn'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@/components/ui/item'

export type SettingRowProps = {
  icon?: React.ReactNode
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  /** Id of the control (e.g. a Switch), makes the whole row a clickable label. */
  htmlFor?: string
  className?: string
  contentClassName?: string
  titleClassName?: string
  descriptionClassName?: string
  actionsClassName?: string
}

/** Settings row built on shadcn `Item`: card row, text left, control right. */
export function SettingRow({
  icon,
  title,
  description,
  actions,
  htmlFor,
  className,
  contentClassName,
  titleClassName,
  descriptionClassName,
  actionsClassName,
}: SettingRowProps) {
  return (
    <Item
      data-slot="setting-row"
      variant="outline"
      render={htmlFor ? <label htmlFor={htmlFor} /> : undefined}
      className={cn(
        'min-h-12 w-full min-w-0 flex-wrap items-start gap-3 rounded-xl border-border bg-card px-3 py-3 text-left sm:flex-nowrap sm:items-center sm:gap-4 sm:px-4',
        htmlFor && 'cursor-pointer',
        className,
      )}
    >
      {icon ? (
        <ItemMedia
          variant="icon"
          className="hidden size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground sm:flex"
        >
          {icon}
        </ItemMedia>
      ) : null}
      <ItemContent className={cn('min-w-0 grow basis-48 gap-1', contentClassName)}>
        <ItemTitle
          className={cn(
            'line-clamp-none w-full min-w-0 font-medium leading-snug wrap-break-word',
            titleClassName,
          )}
        >
          {title}
        </ItemTitle>
        {description ? (
          <ItemDescription
            className={cn(
              'line-clamp-none min-w-0 text-sm leading-relaxed wrap-break-word',
              descriptionClassName,
            )}
          >
            {description}
          </ItemDescription>
        ) : null}
      </ItemContent>
      {actions ? (
        <ItemActions
          className={cn(
            'ml-auto flex shrink-0 items-center justify-end gap-2 sm:self-center',
            actionsClassName,
          )}
        >
          {actions}
        </ItemActions>
      ) : null}
    </Item>
  )
}
