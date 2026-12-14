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
  /** Id of the control (e.g. a Switch) — makes the whole row a clickable label. */
  htmlFor?: string
  className?: string
  contentClassName?: string
  titleClassName?: string
  descriptionClassName?: string
}

/** Settings row built on shadcn `Item`; stacks on phones, control right on desktop. */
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
}: SettingRowProps) {
  return (
    <Item
      data-slot="setting-row"
      variant="default"
      render={htmlFor ? <label htmlFor={htmlFor} /> : undefined}
      className={cn(
        'min-h-11 w-full min-w-0 flex-col items-stretch gap-3 rounded-lg border-b border-border/60 px-0 py-3 last:border-b-0 sm:flex-row sm:items-center sm:gap-4',
        htmlFor && 'cursor-pointer',
        className,
      )}
    >
      {icon ? (
        <ItemMedia
          variant="icon"
          className="hidden text-muted-foreground sm:flex sm:self-center"
        >
          {icon}
        </ItemMedia>
      ) : null}
      <ItemContent className={cn('min-w-0 gap-0.5', contentClassName)}>
        <ItemTitle className={cn('line-clamp-none font-medium wrap-break-word', titleClassName)}>
          {title}
        </ItemTitle>
        {description ? (
          <ItemDescription className={cn('line-clamp-none wrap-break-word', descriptionClassName)}>
            {description}
          </ItemDescription>
        ) : null}
      </ItemContent>
      {actions ? (
        <ItemActions className="w-full shrink-0 justify-start gap-2 sm:w-auto sm:justify-end">
          {actions}
        </ItemActions>
      ) : null}
    </Item>
  )
}
