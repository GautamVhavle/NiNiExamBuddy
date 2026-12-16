// Header actions shared by the three studio viewers: fullscreen toggle and
// "open in new tab" (which renders the saved record through the top-level
// /studio/:kind/:id route, still inside the sandboxed ArtifactFrame).
import { ExternalLinkIcon, Maximize2Icon, Minimize2Icon } from 'lucide-react'
import type { StudioArtifactKind } from '@shared/types'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import type { FullscreenControls } from './use-fullscreen'

export type StudioViewerActionsProps = {
  kind: StudioArtifactKind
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
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11 shrink-0 gap-1.5 px-2.5 text-xs sm:text-sm"
        aria-label={fullscreenLabel}
        onClick={fullscreen.toggle}
      >
        {fullscreen.active ? (
          <Minimize2Icon data-icon="inline-start" aria-hidden="true" />
        ) : (
          <Maximize2Icon data-icon="inline-start" aria-hidden="true" />
        )}
        <span className="hidden lg:inline">{fullscreenLabel}</span>
      </Button>
      {canOpenInNewTab ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 shrink-0 gap-1.5 px-2.5 text-xs sm:text-sm"
          aria-label={t.openInNewTabAria.replace('{name}', recordTitle)}
          onClick={openInNewTab}
        >
          <ExternalLinkIcon data-icon="inline-start" aria-hidden="true" />
          <span className="hidden lg:inline">{t.openInNewTab}</span>
        </Button>
      ) : null}
    </>
  )
}
