// src/features/chat/ContextMapDialog.tsx, the Dimaag map opened from the
// header meter. Desktop uses a Dialog, phones a bottom Drawer (docs/design-system
// §5.9). Shows the context-window treemap, selectable layer legend, layer
// detail, auto-compaction status, provider cache usage and how the window is
// managed (stable prefix -> history -> volatile suffix).
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  BookOpenIcon,
  BrainIcon,
  CheckIcon,
  GaugeIcon,
  LayersIcon,
  ShieldIcon,
  SparklesIcon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { contextBudgetPlan, contextInputBudget } from '@shared/context-map'
import type {
  ContextCompaction,
  ContextLayer,
  ContextLayerId,
  ContextSnapshot,
  TierId,
} from '@shared/types'
import { TIERS } from '@shared/tiers'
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
import { useMotionPrefs } from '@/lib/motion'
import { ContextTreemap } from './ContextTreemap'
import {
  CONTEXT_BAND_BAR,
  CONTEXT_BAND_CHIP,
  contextLayerTone,
} from './context-map-ui'
import { contextBand, contextPercent, formatTokens } from './context-budget'

export type ContextMapDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  tier: TierId
  /** Provider-reported input tokens of the latest reply (fallback metric). */
  usedTokens: number
  snapshot?: ContextSnapshot
  cacheReadTokens?: number
  cacheWriteTokens?: number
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

type SectionProps = {
  tier: TierId
  layers: ContextLayer[]
  activeLayers: ContextLayer[]
  snapshot?: ContextSnapshot
  usedTokens: number
  cacheReadTokens?: number
  cacheWriteTokens?: number
  effectiveSelectedId: ContextLayerId
  onSelect: (id: ContextLayerId) => void
}

function ContextMapSections({
  tier,
  layers,
  activeLayers,
  snapshot,
  usedTokens,
  cacheReadTokens,
  cacheWriteTokens,
  effectiveSelectedId,
  onSelect,
}: SectionProps) {
  const hasSnapshot = Boolean(snapshot && snapshot.layers.length > 0)
  const budget = snapshot?.inputBudgetTokens ?? contextInputBudget(tier)
  const providerUsed = Number.isFinite(usedTokens) ? Math.max(0, Math.round(usedTokens)) : 0
  const estimateUsed = snapshot?.usedTokens ?? 0
  const shownUsed = providerUsed > 0 ? providerUsed : estimateUsed
  const percent = contextPercent(tier, shownUsed)
  const band = contextBand(percent)
  const progressValue = Math.max(0, Math.min(100, percent))
  const map = copy.chat.context.map
  const tokenLine = map.tokensLine
    .replace('{used}', formatTokens(shownUsed))
    .replace('{limit}', formatTokens(budget))

  const selectedLayer =
    activeLayers.find((layer) => layer.id === effectiveSelectedId) ?? activeLayers[0]
  const shareBase =
    selectedLayer?.id === 'free' ? budget : Math.max(1, snapshot?.usedTokens ?? budget)
  const selectedShare = selectedLayer ? percentOf(selectedLayer.tokens, shareBase) : 0
  const soulCap = TIERS[tier].budgets.soulTokens

  const hasCacheReport = typeof cacheReadTokens === 'number'
  const cachePercent =
    hasCacheReport && providerUsed > 0 ? Math.min(100, percentOf(cacheReadTokens, providerUsed)) : null

  const compaction: ContextCompaction | undefined = snapshot?.compaction
  const compactionState = compaction?.state ?? 'ok'
  const compactionMeta = useMemo(() => {
    if (!compaction) {
      return { title: map.compaction.okTitle, body: map.compaction.okBody, tone: 'ok' as const }
    }
    if (compactionState === 'compacted') {
      return {
        title: map.compaction.compactedTitle,
        body: fill(map.compaction.compactedBody, {
          n: compaction.queuedMessages,
          tokens: formatTokens(compaction.queuedTokens),
        }),
        tone: 'compacted' as const,
      }
    }
    if (compactionState === 'armed') {
      return { title: map.compaction.armedTitle, body: map.compaction.armedBody, tone: 'armed' as const }
    }
    return { title: map.compaction.okTitle, body: map.compaction.okBody, tone: 'ok' as const }
  }, [compaction, compactionState, map.compaction])
  const compactionPillTone =
    compactionMeta.tone === 'armed'
      ? 'border-foreground/30 bg-hl-1 text-hl-ink'
      : compactionMeta.tone === 'compacted'
        ? 'border-foreground/30 bg-hl-3 text-hl-ink'
        : 'border-foreground/30 bg-card text-foreground'

  const treemapSummary = activeLayers
    .slice()
    .sort((a, b) => b.tokens - a.tokens)
    .map((layer) => `${map.layers[layer.id]} ${formatTokens(layer.tokens)} token`)
    .join(', ')

  return (
    <div className="flex min-w-0 flex-col gap-3.5" data-slot="context-map-sections">
      {/* Summary: percent, tokens, band, pressure rail and output reserve. */}
      <section
        data-slot="context-map-summary"
        aria-label={copy.chat.context.label}
        className="flex min-w-0 flex-col gap-2.5"
      >
        <div className="flex min-w-0 flex-wrap items-end justify-between gap-x-3 gap-y-2">
          <div className="flex min-w-0 items-end gap-2.5">
            <span className="font-display text-4xl leading-none text-foreground tabular-nums">
              {percent}%
            </span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <span
                className={cn(
                  'w-fit rounded-full border px-2 py-0.5 font-hand text-xs leading-none font-bold',
                  CONTEXT_BAND_CHIP[band],
                )}
              >
                {copy.chat.context.band[band]}
              </span>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {tokenLine}
              </span>
            </div>
          </div>
          <span
            data-slot="context-map-reserve"
            className="rounded-full border border-rule/70 bg-card px-2.5 py-1 font-mono text-[0.68rem] leading-none text-muted-foreground tabular-nums"
          >
            {fill(map.outputReserve, { tokens: formatTokens(TIERS[tier].budgets.maxOutputTokens) })}
          </span>
        </div>

        <div className="flex min-w-0 flex-col gap-1">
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
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-0.5 font-hand text-[0.7rem] leading-snug">
            <span className="text-muted-foreground">
              {providerUsed > 0
                ? fill(map.providerLine, { input: formatTokens(providerUsed) })
                : hasSnapshot
                  ? fill(map.estimateLine, { used: formatTokens(estimateUsed) })
                  : map.budgetNote}
            </span>
            <span className="text-muted-foreground">{map.compactionThreshold}</span>
          </div>
        </div>

        {/* Cache hit report: only shown with data, never invented. */}
        <div
          data-slot="context-map-cache"
          data-has-cache={hasCacheReport ? 'true' : 'false'}
          className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-rule/70 bg-card/80 px-2.5 py-1.5"
        >
          <SparklesIcon
            aria-hidden="true"
            className="size-3.5 shrink-0 text-muted-foreground"
          />
          <span className="font-hand text-xs font-bold text-foreground">
            {map.cacheTitle}
          </span>
          <span
            className="min-w-0 font-mono text-[0.68rem] leading-snug text-muted-foreground tabular-nums wrap-break-word"
            aria-label={
              cachePercent !== null ? fill(map.cacheAria, { percent: cachePercent }) : undefined
            }
          >
            {hasCacheReport && cachePercent !== null
              ? fill(map.cacheHit, {
                  cached: formatTokens(cacheReadTokens ?? 0),
                  percent: cachePercent,
                })
              : map.cacheMiss}
            {hasCacheReport && cachePercent !== null && cacheWriteTokens
              ? ` · ${fill(map.cacheWrite, { tokens: formatTokens(cacheWriteTokens) })}`
              : ''}
          </span>
        </div>
      </section>

      {/* The treemap itself: title, sheet, legend grid. */}
      <section
        data-slot="context-map-visual"
        aria-labelledby="context-map-visual-title"
        className="flex min-w-0 flex-col gap-2"
      >
        <div className="flex min-w-0 items-baseline justify-between gap-2">
          <div className="flex min-w-0 flex-col">
            <h3
              id="context-map-visual-title"
              className="font-hand text-sm font-bold text-foreground"
            >
              {hasSnapshot ? map.liveTitle : map.budgetTitle}
            </h3>
            <p className="min-w-0 text-[0.72rem] leading-snug text-muted-foreground">
              {hasSnapshot ? map.liveNote : map.budgetNote}
            </p>
          </div>
          <LayersIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        </div>

        <ContextTreemap
          layers={layers}
          selectedId={effectiveSelectedId}
          onSelect={onSelect}
          ariaLabel={fill(map.treemapAria, { summary: treemapSummary || copy.chat.context.label })}
        />

        <ul
          aria-label={map.legendLabel}
          data-slot="context-map-legend"
          className="grid min-w-0 grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4"
        >
          {activeLayers.map((layer) => {
            const tone = contextLayerTone(layer.id)
            const selected = layer.id === effectiveSelectedId
            return (
              <li key={layer.id} className="min-w-0">
                <button
                  type="button"
                  aria-pressed={selected}
                  title={map.layers[layer.id]}
                  data-slot="context-map-legend-item"
                  data-layer={layer.id}
                  onClick={() => onSelect(layer.id)}
                  className={cn(
                    'flex min-h-11 w-full min-w-0 items-center gap-2 rounded-md border px-2 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                    selected
                      ? 'border-foreground/60 bg-accent/50'
                      : 'border-rule/70 bg-card/70 hover:bg-accent/30',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn('size-3 shrink-0 rounded-[3px] border border-foreground/30', tone.swatch)}
                  />
                  <span className="min-w-0 flex-1 truncate font-hand text-xs leading-tight font-bold text-foreground">
                    {map.layers[layer.id]}
                  </span>
                  <span className="shrink-0 font-mono text-[0.65rem] leading-none text-muted-foreground tabular-nums">
                    {formatTokens(layer.tokens)}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      {/* Selected layer detail. aria-live only changes on user selection. */}
      {selectedLayer ? (
        <section
          data-slot="context-map-detail"
          data-layer={selectedLayer.id}
          aria-label={map.detailAria}
          aria-live="polite"
          className="flex min-w-0 items-start gap-2.5 rounded-lg border border-foreground/30 bg-card p-3"
        >
          <span
            aria-hidden="true"
            className={cn(
              'mt-0.5 size-4 shrink-0 rounded-[4px] border border-foreground/30',
              contextLayerTone(selectedLayer.id).swatch,
            )}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <h3 className="min-w-0 font-hand text-sm font-bold text-foreground wrap-break-word">
                {map.layers[selectedLayer.id]}
              </h3>
              <span className="shrink-0 font-mono text-[0.7rem] leading-none text-foreground tabular-nums">
                {fill(map.tokensUsed, { tokens: formatTokens(selectedLayer.tokens) })}
                {' · '}
                {fill(map.layerShare, { percent: selectedShare })}
              </span>
            </div>
            <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
              {map.layerNotes[selectedLayer.id]}
            </p>
            {selectedLayer.budgetTokens !== undefined ? (
              <p className="font-mono text-[0.65rem] leading-snug text-muted-foreground tabular-nums">
                {selectedLayer.id === 'soul'
                  ? fill(map.layerCapShared, { cap: formatTokens(soulCap) })
                  : fill(map.layerCap, { cap: formatTokens(selectedLayer.budgetTokens) })}
              </p>
            ) : null}
            {selectedLayer.id === 'learnerMemories' ? (
              <p className="font-mono text-[0.65rem] leading-snug text-muted-foreground tabular-nums">
                {fill(map.layerCapShared, { cap: formatTokens(soulCap) })}
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Auto-compaction status. */}
      <section
        data-slot="context-map-compaction"
        data-state={compactionMeta.tone}
        className="flex min-w-0 items-start gap-2.5 rounded-lg border border-foreground/30 border-l-4 border-l-margin bg-card p-3"
      >
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-md border border-foreground/30 bg-hl-1 text-hl-ink"
        >
          <BookOpenIcon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="font-hand text-sm font-bold text-foreground">
              {map.compaction.title}
            </h3>
            <span
              className={cn(
                'rounded-full border px-2 py-0.5 font-hand text-[0.68rem] leading-none font-bold',
                compactionPillTone,
              )}
            >
              {compactionMeta.title}
            </span>
          </div>
          <p className="min-w-0 text-xs leading-relaxed text-foreground wrap-break-word">
            {compactionMeta.body}
          </p>
          {compaction?.trimmed ? (
            <p className="min-w-0 text-[0.7rem] leading-snug text-muted-foreground wrap-break-word">
              {map.compaction.trimmedNote}
            </p>
          ) : null}
          {!hasSnapshot ? (
            <p className="min-w-0 text-[0.7rem] leading-snug text-muted-foreground wrap-break-word">
              {map.budgetNote}
            </p>
          ) : null}
        </div>
      </section>

      {/* How the window is managed. */}
      <section
        data-slot="context-map-management"
        aria-labelledby="context-map-management-title"
        className="flex min-w-0 flex-col gap-2 rounded-lg border border-rule/70 bg-card/70 p-3"
      >
        <div className="flex min-w-0 items-center gap-2">
          <ShieldIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <h3
            id="context-map-management-title"
            className="font-hand text-sm font-bold text-foreground"
          >
            {map.management.title}
          </h3>
        </div>
        <ul className="grid min-w-0 gap-2 sm:grid-cols-3">
          <ManagementItem
            icon={<GaugeIcon aria-hidden="true" className="size-3.5" />}
            title={map.management.stableTitle}
            body={map.management.stableBody}
            tone="bg-hl-1 text-hl-ink"
          />
          <ManagementItem
            icon={<SparklesIcon aria-hidden="true" className="size-3.5" />}
            title={map.management.volatileTitle}
            body={map.management.volatileBody}
            tone="bg-hl-2 text-hl-ink"
          />
          <ManagementItem
            icon={<CheckIcon aria-hidden="true" className="size-3.5" />}
            title={map.management.compactTitle}
            body={map.management.compactBody}
            tone="bg-hl-3 text-hl-ink"
          />
        </ul>
      </section>
    </div>
  )
}

function ManagementItem({
  icon,
  title,
  body,
  tone,
}: {
  icon: ReactNode
  title: string
  body: string
  tone: string
}) {
  return (
    <li className="flex min-w-0 items-start gap-2">
      <span
        aria-hidden="true"
        className={cn(
          'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-[4px] border border-foreground/30',
          tone,
        )}
      >
        {icon}
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="font-hand text-xs font-bold text-foreground wrap-break-word">
          {title}
        </span>
        <span className="text-[0.72rem] leading-snug text-muted-foreground wrap-break-word">
          {body}
        </span>
      </div>
    </li>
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
  cacheWriteTokens,
}: ContextMapDialogProps) {
  const isMobile = useIsMobile()
  const { reduced } = useMotionPrefs()
  // Selection is scoped to the snapshot/tier it was made against; a new reply
  // or tier change falls back to the largest layer without an effect reset.
  const [selection, setSelection] = useState<{ key: string; id: ContextLayerId } | null>(null)
  const layers = useMemo(
    () => (snapshot ? snapshot.layers : contextBudgetPlan(tier)),
    [snapshot, tier],
  )
  const activeLayers = useMemo(() => layers.filter((layer) => layer.tokens > 0), [layers])
  const defaultId = useMemo(() => {
    const ranked = activeLayers
      .filter((layer) => layer.id !== 'free')
      .slice()
      .sort((a, b) => b.tokens - a.tokens)
    return ranked[0]?.id ?? activeLayers[0]?.id ?? 'history'
  }, [activeLayers])
  const snapshotKey = snapshot ? `${snapshot.capturedAt}:${snapshot.tier}` : `plan:${tier}`
  const selectedId = selection && selection.key === snapshotKey ? selection.id : null
  const effectiveSelectedId =
    selectedId && activeLayers.some((layer) => layer.id === selectedId) ? selectedId : defaultId

  const sections = (
    <ContextMapSections
      tier={tier}
      layers={layers}
      activeLayers={activeLayers}
      snapshot={snapshot}
      usedTokens={usedTokens}
      cacheReadTokens={cacheReadTokens}
      cacheWriteTokens={cacheWriteTokens}
      effectiveSelectedId={effectiveSelectedId}
      onSelect={(id) => setSelection({ key: snapshotKey, id })}
    />
  )

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle swipeDirection="down">
        <DrawerContent
          data-slot="context-map-drawer"
          className="max-h-[calc(100dvh-2.25rem)] bg-paper text-foreground"
        >
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="flex min-w-0 shrink-0 items-start gap-3 px-4 pt-2 pb-1">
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
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)]">
              {sections}
            </div>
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
        className={cn(
          'max-h-[calc(100dvh-1.5rem)] w-full max-w-[calc(100%-1.5rem)] gap-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper p-0 text-foreground shadow-ink ring-0 sm:max-w-2xl lg:max-w-3xl',
          reduced ? '' : 'duration-150',
        )}
      >
        <div className="flex min-h-0 min-w-0 flex-col">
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
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5 sm:py-4">
            {sections}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default ContextMapDialog
