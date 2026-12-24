// src/features/chat/TurnChrome.tsx, message actions shared by the user and
// assistant turns (Task 4.3): 44 px action buttons with tooltips and a group
// that reveals on fine-pointer hover/focus while staying always visible on
// touch.
import type { ReactNode } from 'react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { copy } from '@/copy'

export type TurnActionButtonProps = {
  label: string
  /** Optional visible tooltip title when it should differ from the aria label. */
  title?: string
  onClick?: () => void
  disabled?: boolean
  children: ReactNode
  className?: string
}

/**
 * Ghost icon button: 44 px on touch, compact 32 px visual with a 44 px hit
 * area on fine pointers, clear aria-label + tooltip.
 */
export function TurnActionButton({
  label,
  title,
  onClick,
  disabled,
  children,
  className,
}: TurnActionButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            className={cn(
              'relative size-11 shrink-0 rounded-lg text-muted-foreground pointer-fine:size-8 pointer-fine:after:absolute pointer-fine:after:-inset-1.5 pointer-fine:after:content-[""]',
              className,
            )}
            disabled={disabled}
            onClick={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>
        <p>{title ?? label}</p>
      </TooltipContent>
    </Tooltip>
  )
}

export type TurnActionsProps = {
  children: ReactNode
  /** Keeps the group and its tick visible after a copy while the status shows. */
  copied?: boolean
  className?: string
}

/**
 * Action cluster: always visible on touch; on fine pointers it fades in when
 * the turn is hovered or anything inside it has focus (or the menu is open).
 */
export function TurnActions({ children, copied = false, className }: TurnActionsProps) {
  return (
    <div
      data-slot="turn-actions"
      data-copied={copied ? 'true' : undefined}
      role="group"
      aria-label={copy.chat.actions.groupAria}
      className={cn(
        'flex shrink-0 items-center gap-2 rounded-lg transition-opacity duration-150 ease-out motion-reduce:transition-none pointer-fine:gap-1 pointer-fine:opacity-0 pointer-fine:group-hover/message:opacity-100 pointer-fine:group-focus-within/message:opacity-100 pointer-fine:group-has-[[aria-expanded=true]]/message:opacity-100 pointer-fine:data-[copied=true]:opacity-100',
        className,
      )}
    >
      {children}
      <span
        data-slot="turn-copy-status"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {copied ? copy.chat.actions.copied : ''}
      </span>
    </div>
  )
}
