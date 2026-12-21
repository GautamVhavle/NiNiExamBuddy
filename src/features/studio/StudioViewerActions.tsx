// Shared viewer chrome: the paper header, kind tile and icon buttons with 44 px
// targets + tooltips used by the studio viewers and the standalone open route.
import type { ReactNode } from 'react'
import {
  ExternalLinkIcon,
  Gamepad2Icon,
  Maximize2Icon,
  Minimize2Icon,
  NotebookPenIcon,
  PresentationIcon,
  SquareStackIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { copy } from '@/copy'
import type { StudioKind } from '@/lib/db'
import type { FullscreenControls } from './use-fullscreen'

const KIND_TILE_CLASS: Record<StudioKind, string> = {
  game: 'bg-hl-1 text-hl-ink',
  cheatsheet: 'bg-sticky text-foreground',
  visual: 'bg-hl-2 text-hl-ink',
  flashcard: 'bg-hl-3 text-hl-ink',
}

/** Title classes shared by dialog titles and standalone page headings. */
export const studioViewerTitleClass =
  'min-w-0 truncate font-display text-base leading-tight text-foreground @2xl:text-lg'

function StudioKindIcon({ kind }: { kind: StudioKind }) {
  if (kind === 'game') return <Gamepad2Icon className="size-5" aria-hidden="true" />
  if (kind === 'cheatsheet') return <NotebookPenIcon className="size-5" aria-hidden="true" />
  if (kind === 'flashcard') return <SquareStackIcon className="size-5" aria-hidden="true" />
  return <PresentationIcon className="size-5" aria-hidden="true" />
}

export function StudioKindTile({
  kind,
  className,
}: {
  kind: StudioKind
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      data-slot="studio-kind-tile"
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 shadow-ink',
        KIND_TILE_CLASS[kind],
        className,
      )}
    >
      <StudioKindIcon kind={kind} />
    </span>
  )
}

export type StudioViewerHeaderProps = {
  kind: StudioKind
  /** Kicker label such as `Mini game`, from `copy.studio.viewer.kickers`. */
  kicker: string
  title: string
  topic?: string
  /** Keep Base UI DialogTitle wiring inside dialogs; falls back to an h1. */
  titleNode?: ReactNode
  leading: ReactNode
  actions?: ReactNode
  className?: string
}

export function StudioViewerHeader({
  kind,
  kicker,
  title,
  topic,
  titleNode,
  leading,
  actions,
  className,
}: StudioViewerHeaderProps) {
  return (
    <div data-slot="studio-viewer-header-container" className="@container min-w-0 shrink-0">
      <header
        data-slot="studio-viewer-header"
        data-kind={kind}
        className={cn(
          'flex shrink-0 flex-col gap-2 border-b-2 border-foreground/80 bg-paper px-2 pt-[max(env(safe-area-inset-top),0.5rem)] pb-2 @2xl:flex-row @2xl:items-center @2xl:gap-3 @2xl:px-4',
          className,
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {leading}
          <StudioKindTile kind={kind} />
          <div className="flex min-w-0 flex-1 flex-col">
            <p className="min-w-0 truncate font-hand text-[0.68rem] leading-tight font-bold tracking-wide text-margin uppercase">
              {kicker}
            </p>
            {titleNode ?? (
              <h1 title={title} className={studioViewerTitleClass}>
                {title}
              </h1>
            )}
            {topic ? (
              <p
                title={topic}
                className="min-w-0 truncate font-hand text-[0.68rem] leading-tight text-muted-foreground @2xl:text-xs"
              >
                {topic}
              </p>
            ) : null}
          </div>
        </div>
        {actions ? (
          <div className="flex min-w-0 flex-wrap items-center gap-1.5 @2xl:shrink-0 @2xl:justify-end @2xl:gap-1">
            {actions}
          </div>
        ) : null}
      </header>
    </div>
  )
}

export type StudioViewerActionButtonProps = {
  label: string
  ariaLabel?: string
  tooltip?: string
  /** Extra classes for the visible label span, for example `hidden @5xl:inline`. */
  labelClassName?: string
  variant?: 'outline' | 'ghost'
  className?: string
  disabled?: boolean
  onClick?: () => void
  children: ReactNode
}

/** Header action button: 44 px target, visible focus ring, tooltip and aria-label. */
export function StudioViewerActionButton({
  label,
  ariaLabel,
  tooltip,
  labelClassName,
  variant = 'outline',
  className,
  disabled,
  onClick,
  children,
}: StudioViewerActionButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant={variant}
            size="sm"
            className={cn(
              'min-h-11 min-w-11 shrink-0 gap-1.5 px-2.5 text-xs sm:text-sm',
              className,
            )}
            aria-label={ariaLabel ?? label}
            disabled={disabled}
            onClick={onClick}
          />
        }
      >
        {children}
        <span className={labelClassName}>{label}</span>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6} className="max-w-56">
        <p className="min-w-0 wrap-break-word">{tooltip ?? ariaLabel ?? label}</p>
      </TooltipContent>
    </Tooltip>
  )
}

export type StudioViewerActionsProps = {
  kind: StudioKind
  recordId: string
  recordTitle: string
  fullscreen: FullscreenControls
  /** Legacy cheat sheets / visuals have no stored HTML to open on their own. */
  canOpenInNewTab?: boolean
}

export function StudioViewerActions({
  kind,
  recordId,
  recordTitle,
  fullscreen,
  canOpenInNewTab = true,
}: StudioViewerActionsProps) {
  const t = copy.studio.common
  const fullscreenLabel = fullscreen.active ? t.exitFullscreen : t.fullscreen

  const openInNewTab = () => {
    const url = `/studio/${kind}/${encodeURIComponent(recordId)}`
    window.open(url, '_blank', 'noopener')
  }

  return (
    <div
      role="group"
      aria-label={t.actionGroupAria}
      data-slot="studio-viewer-actions"
      className="flex shrink-0 items-center gap-1"
    >
      <StudioViewerActionButton
        label={fullscreenLabel}
        ariaLabel={fullscreenLabel}
        tooltip={fullscreenLabel}
        labelClassName={
          fullscreen.active ? 'hidden @min-[19.5rem]:inline' : 'hidden @5xl:inline'
        }
        className={
          fullscreen.active
            ? 'border-foreground/80 bg-hl-1 text-hl-ink hover:bg-hl-1/90 hover:text-hl-ink dark:border-foreground/80 dark:bg-hl-1 dark:text-hl-ink dark:hover:bg-hl-1/90 dark:hover:text-hl-ink'
            : undefined
        }
        onClick={fullscreen.toggle}
      >
        {fullscreen.active ? (
          <Minimize2Icon data-icon="inline-start" aria-hidden="true" />
        ) : (
          <Maximize2Icon data-icon="inline-start" aria-hidden="true" />
        )}
      </StudioViewerActionButton>
      {canOpenInNewTab ? (
        <StudioViewerActionButton
          label={t.openInNewTab}
          ariaLabel={t.openInNewTabAria.replace('{name}', recordTitle)}
          tooltip={t.openInNewTab}
          labelClassName="hidden @5xl:inline"
          onClick={openInNewTab}
        >
          <ExternalLinkIcon data-icon="inline-start" aria-hidden="true" />
        </StudioViewerActionButton>
      ) : null}
    </div>
  )
}
