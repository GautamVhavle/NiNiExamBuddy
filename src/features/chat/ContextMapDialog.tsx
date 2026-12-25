// src/features/chat/ContextMapDialog.tsx, the Dimaag map opened from the
// header meter. Phone -> bottom Drawer, desktop -> Dialog. Kept intentionally
// compact: summary (percent, tokens, optional cache), treemap, chip legend and
// one selected-layer note. No snapshot yet (new chat) shows a simple waiting
// note instead of a fake allocation treemap.
import { useState } from 'react'
import { BrainIcon, SparklesIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import type {
  ContextLayerId,
  ContextSnapshot,
  TierId,
} from '@shared/types'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { Progress } from '@/components/ui/progress'
import { copy } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'
import { ContextTreemap } from './ContextTreemap'
import {
  CONTEXT_BAND_BAR,
  contextLayerTone,
} from './context-map-ui'
import { contextBand, contextPercent, formatTokens } from './context-budget'

export type ContextMapDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  tier: TierId
  /** Provider-reported input tokens of the latest reply (0 before any usage). */
  usedTokens: number
  snapshot?: ContextSnapshot
  cacheReadTokens?: number
}

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    values[key] !== undefined ? String(values[key]) : match,
  )
}

function percentOf(part: number, whole: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return 0
  return Math.round((part / whole) * 100)
}

type SectionsProps = {
  tier: TierId
  snapshot?: ContextSnapshot
  usedTokens: number
  cacheReadTokens?: number
  selectedId: ContextLayerId | null
  onSelect: (id: ContextLayerId) => void
}

function ContextMapSections({
  tier,
  snapshot,
  usedTokens,
  cacheReadTokens,
  selectedId,
  onSelect,
}: SectionsProps) {
  const map = copy.chat.context.map
  const providerUsed = Number.isFinite(usedTokens) ? Math.max(0, Math.round(usedTokens)) : 0
  const layers = snapshot?.layers ?? []
  const activeLayers = layers.filter((layer) => layer.tokens > 0)
  const hasSnapshot = Boolean(snapshot && activeLayers.length > 0)

  if (!hasSnapshot) {
    const pending = providerUsed > 0
    return (
      <section
        data-slot="context-map-empty"
        className="flex min-w-0 flex-col items-center gap-1.5 rounded-lg border border-dashed border-foreground/30 bg-card/60 px-4 py-8 text-center"
      >
        <h3 className="min-w-0 font-hand text-base font-bold text-foreground wrap-break-word">
          {pending ? map.emptyPendingTitle : map.emptyTitle}
        </h3>
        <p className="min-w-0 max-w-xs text-xs leading-relaxed text-muted-foreground wrap-break-word">
          {pending ? map.emptyPendingBody : map.emptyBody}
        </p>
      </section>
    )
  }

  const budget = snapshot?.inputBudgetTokens ?? 0
  const shownUsed = providerUsed > 0 ? providerUsed : (snapshot?.usedTokens ?? 0)
  const percent = contextPercent(tier, shownUsed)
  const band = contextBand(percent)
  const progressValue = Math.max(0, Math.min(100, percent))
  const tokenLine = fill(map.tokensLine, {
    used: formatTokens(shownUsed),
    limit: formatTokens(budget),
  })

  const hasCacheReport = typeof cacheReadTokens === 'number' && providerUsed > 0
  const cachePercent =
    hasCacheReport ? Math.min(100, percentOf(cacheReadTokens ?? 0, providerUsed)) : null

  const ranked = activeLayers
    .filter((layer) => layer.id !== 'free')
    .slice()
    .sort((a, b) => b.tokens - a.tokens)
  const defaultId = ranked[0]?.id ?? activeLayers[0]?.id ?? null
  const effectiveSelectedId =
    selectedId && activeLayers.some((layer) => layer.id === selectedId)
      ? selectedId
      : defaultId
  const selectedLayer =
    activeLayers.find((layer) => layer.id === effectiveSelectedId) ?? activeLayers[0]
  const shareBase =
    selectedLayer?.id === 'free' ? budget : Math.max(1, snapshot?.usedTokens ?? budget)
  const selectedShare = selectedLayer ? percentOf(selectedLayer.tokens, shareBase) : 0

  const compaction = snapshot?.compaction
  const statusText =
    compaction?.state === 'compacted'
      ? fill(map.statusCompacted, { n: compaction.queuedMessages })
      : compaction?.state === 'armed'
        ? map.statusArmed
        : map.statusOk
  const statusTone = compaction?.state === 'ok' || !compaction ? 'text-muted-foreground' : 'text-foreground'

  const treemapSummary = activeLayers
    .slice()
    .sort((a, b) => b.tokens - a.tokens)
    .map((layer) => `${map.layers[layer.id]} ${formatTokens(layer.tokens)} token`)
    .join(', ')

  return (
    <div className="flex min-w-0 flex-col gap-3" data-slot="context-map-sections">
      <section
        data-slot="context-map-summary"
        aria-label={copy.chat.context.label}
        className="flex min-w-0 flex-col gap-2"
      >
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="font-display text-3xl leading-none text-foreground tabular-nums">
              {percent}%
            </span>
            <span className="min-w-0 font-mono text-xs leading-none text-muted-foreground tabular-nums">
              {tokenLine}
            </span>
          </div>
          {hasCacheReport && cachePercent !== null ? (
            <span
              data-slot="context-map-cache"
              aria-label={fill(map.cacheAria, { percent: cachePercent })}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rule/70 bg-card px-2 py-1 font-hand text-[0.7rem] leading-none font-bold text-muted-foreground"
            >
              <SparklesIcon aria-hidden="true" className="size-3" />
              {fill(map.cachePill, { percent: cachePercent })}
            </span>
          ) : null}
        </div>

        <div data-slot="context-map-progress" className="relative min-w-0">
          <Progress
            value={progressValue}
            aria-label={fill(map.pressureAria, { percent })}
            data-band={band}
            className={cn(
              'min-w-0 gap-0 [&_[data-slot=progress-track]]:h-2.5 [&_[data-slot=progress-track]]:rounded-full',
              CONTEXT_BAND_BAR[band],
            )}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-4/5 w-0.5 -translate-x-1/2 rounded-full bg-popover"
          />
        </div>

        <div
          data-slot="context-map-status"
          data-state={compaction?.state ?? 'ok'}
          className={cn(
            'flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 font-hand text-[0.72rem] leading-snug',
            statusTone,
          )}
        >
          <span className="min-w-0 wrap-break-word">{statusText}</span>
          {compaction?.trimmed ? (
            <span className="text-muted-foreground">· {map.statusTrimmed}</span>
          ) : null}
        </div>
      </section>

      <ContextTreemap
        layers={layers}
        selectedId={effectiveSelectedId}
        onSelect={onSelect}
        ariaLabel={fill(map.treemapAria, {
          summary: treemapSummary || copy.chat.context.label,
        })}
      />

      <ul
        aria-label={map.legendLabel}
        data-slot="context-map-legend"
        className="flex min-w-0 flex-wrap gap-1.5"
      >
        {activeLayers.map((layer) => {
          const tone = contextLayerTone(layer.id)
          const selected = layer.id === effectiveSelectedId
          return (
            <li key={layer.id} className="min-w-0">
              <button
                type="button"
                aria-pressed={selected}
                aria-label={`${map.layers[layer.id]}: ${formatTokens(layer.tokens)} token`}
                title={map.layers[layer.id]}
                data-slot="context-map-legend-item"
                data-layer={layer.id}
                onClick={() => onSelect(layer.id)}
                className={cn(
                  'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1.5 font-hand text-xs leading-none font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  selected
                    ? 'border-foreground/60 bg-accent/60 text-foreground'
                    : 'border-rule/70 bg-card/70 text-muted-foreground hover:bg-accent/30 hover:text-foreground',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-2.5 shrink-0 rounded-full border border-foreground/30',
                    tone.swatch,
                  )}
                />
                {map.layerShorts[layer.id]}
              </button>
            </li>
          )
        })}
      </ul>

      {selectedLayer ? (
        <section
          data-slot="context-map-detail"
          data-layer={selectedLayer.id}
          aria-label={map.detailAria}
          aria-live="polite"
          className="flex min-w-0 items-start gap-2 rounded-lg border border-rule/70 bg-card px-3 py-2.5"
        >
          <span
            aria-hidden="true"
            className={cn(
              'mt-1 size-3 shrink-0 rounded-[3px] border border-foreground/30',
              contextLayerTone(selectedLayer.id).swatch,
            )}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <div className="flex min-w-0 items-baseline justify-between gap-2">
              <h3 className="min-w-0 font-hand text-sm font-bold text-foreground wrap-break-word">
                {map.layers[selectedLayer.id]}
              </h3>
              <span className="shrink-0 font-mono text-[0.68rem] leading-none text-muted-foreground tabular-nums">
                {formatTokens(selectedLayer.tokens)} token ·{' '}
                {fill(map.layerShare, { percent: selectedShare })}
              </span>
            </div>
            <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
              {map.layerNotes[selectedLayer.id]}
            </p>
          </div>
        </section>
      ) : null}
    </div>
  )
}

function TitleTile() {
  return (
    <span
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink"
    >
      <BrainIcon className="size-5" />
    </span>
  )
}

export function ContextMapDialog({
  open,
  onOpenChange,
  tier,
  usedTokens,
  snapshot,
  cacheReadTokens,
}: ContextMapDialogProps) {
  const isMobile = useIsMobile()
  const [selection, setSelection] = useState<{ key: string; id: ContextLayerId } | null>(null)
  const snapshotKey = snapshot ? `${snapshot.capturedAt}:${snapshot.tier}` : `empty:${tier}`
  const selectedId = selection && selection.key === snapshotKey ? selection.id : null
  const handleSelect = (id: ContextLayerId) => setSelection({ key: snapshotKey, id })

  const sections = (
    <ContextMapSections
      tier={tier}
      snapshot={snapshot}
      usedTokens={usedTokens}
      cacheReadTokens={cacheReadTokens}
      selectedId={selectedId}
      onSelect={handleSelect}
    />
  )

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle swipeDirection="down">
        <DrawerContent
          data-slot="context-map-drawer"
          className="flex h-auto max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-t-xl bg-paper text-foreground"
        >
          <div className="flex min-w-0 shrink-0 items-start gap-3 px-4 pt-2 pb-2">
            <TitleTile />
            <DrawerHeader className="min-w-0 flex-1 gap-0.5 p-0 text-left">
              <DrawerTitle className="min-w-0 font-display text-xl leading-tight wrap-break-word">
                {copy.chat.context.map.title}
              </DrawerTitle>
              <DrawerDescription className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                {copy.chat.context.map.description}
              </DrawerDescription>
            </DrawerHeader>
            <DrawerClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="size-11 shrink-0"
                  aria-label={copy.common.close}
                />
              }
            >
              <XIcon aria-hidden="true" className="size-5" />
            </DrawerClose>
          </div>
          <div
            data-slot="context-map-scroll"
            className="min-h-0 w-full min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(env(safe-area-inset-bottom),1rem)] pt-1"
          >
            {sections}
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        data-slot="context-map-dialog"
        className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper p-0 text-foreground shadow-ink ring-0 sm:max-w-2xl lg:max-w-3xl"
      >
        <div className="flex min-w-0 shrink-0 items-start gap-3 border-b border-rule/70 px-4 pt-4 pb-3 sm:px-5">
          <TitleTile />
          <DialogHeader className="min-w-0 flex-1 gap-0.5 text-left">
            <DialogTitle className="min-w-0 font-display text-xl leading-tight wrap-break-word">
              {copy.chat.context.map.title}
            </DialogTitle>
            <DialogDescription className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {copy.chat.context.map.description}
            </DialogDescription>
          </DialogHeader>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="size-11 shrink-0"
                aria-label={copy.common.close}
              />
            }
          >
            <XIcon aria-hidden="true" className="size-5" />
          </DialogClose>
        </div>
        <div
          data-slot="context-map-scroll"
          className="min-h-0 w-full min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5 sm:py-4"
        >
          {sections}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default ContextMapDialog
