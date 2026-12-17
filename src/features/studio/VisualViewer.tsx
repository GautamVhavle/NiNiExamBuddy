// Full-screen viewer for a one-page visualisation. Generated HTML visuals are
// responsive posters rendered through ArtifactSurface at any viewport (phone
// portrait included, scrolling vertically). Legacy React sheets (no html) fit
// a 16:9 frame and show a rotate-your-screen gate on portrait phones.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { CopyIcon, PresentationIcon, SmartphoneIcon, XIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { copy } from '@/copy'
import type { VisualRecord } from '@/lib/db'
import { getVisual, saveVisual, updateVisual } from '@/lib/repos/studio'
import { ArtifactSurface } from './ArtifactSurface'
import type { ArtifactHealthyState } from './ArtifactSurface'
import { StudioViewerActions } from './StudioViewerActions'
import { useFullscreen } from './use-fullscreen'
import { VisualSheet, visualToText } from './VisualSheet'

export type VisualViewerProps = {
  visual: VisualRecord | null
  onOpenChange: (open: boolean) => void
  onUpdated?: (record: VisualRecord) => void
}

export function VisualViewer({ visual, onOpenChange, onUpdated }: VisualViewerProps) {
  const [copied, setCopied] = useState(false)
  const fullscreen = useFullscreen()
  const [scrollKey, setScrollKey] = useState<string | null>(null)
  const [stageScrolls, setStageScrolls] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const visualKey = visual ? `${visual.id}:${visual.updatedAt}` : ''
  const t = copy.studio.visualViewer

  useLayoutEffect(() => {
    if (!visual || scrollKey === visualKey) return
    let cancelled = false
    let frame = 0
    const portrait = window.matchMedia(
      '(max-width: 1023px) and (orientation: portrait) and (hover: none) and (pointer: coarse)',
    )

    const measure = () => {
      if (cancelled || portrait.matches) return
      const wrap = wrapRef.current
      const sheet = wrap?.querySelector<HTMLElement>('[data-slot="visual-sheet"]')
      if (!wrap || !sheet) return
      if (getComputedStyle(wrap).visibility === 'hidden') return
      const sheetOverflow =
        sheet.scrollHeight > sheet.clientHeight + 1 || sheet.scrollWidth > sheet.clientWidth + 1
      const childOverflow = Array.from(sheet.querySelectorAll<HTMLElement>('*')).some((el) => {
        const style = getComputedStyle(el)
        const clips =
          /(hidden|clip|auto|scroll)/.test(style.overflow) ||
          /(hidden|clip|auto|scroll)/.test(style.overflowY) ||
          /(hidden|clip|auto|scroll)/.test(style.overflowX)
        if (!clips) return false
        return el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1
      })
      if (sheetOverflow || childOverflow) setScrollKey(visualKey)
    }

    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }

    schedule()
    const observer = new ResizeObserver(schedule)
    if (stageRef.current) observer.observe(stageRef.current)
    if (wrapRef.current) observer.observe(wrapRef.current)
    portrait.addEventListener('change', schedule)
    if (document.fonts?.ready) void document.fonts.ready.then(schedule)
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      portrait.removeEventListener('change', schedule)
    }
  }, [visual, visualKey, scrollKey])

  useEffect(() => {
    if (scrollKey === visualKey) stageRef.current?.scrollTo({ top: 0 })
  }, [scrollKey, visualKey])

  useEffect(() => {
    if (scrollKey !== visualKey) return
    const onResize = () => setScrollKey(null)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [scrollKey, visualKey])

  useEffect(() => {
    if (!visual || scrollKey !== visualKey) {
      setStageScrolls(false)
      return
    }
    const stage = stageRef.current
    if (!stage) return
    let frame = 0
    const measure = () => {
      setStageScrolls(
        stage.scrollHeight > stage.clientHeight + 8 || stage.scrollWidth > stage.clientWidth + 8,
      )
    }
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    schedule()
    const observer = new ResizeObserver(schedule)
    observer.observe(stage)
    const sheet = stage.querySelector<HTMLElement>('[data-slot="visual-sheet"]')
    if (sheet) observer.observe(sheet)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [visual, visualKey, scrollKey])

  const handleArtifactHealthy = useCallback(
    async ({ html, meta }: ArtifactHealthyState) => {
      if (!visual) return
      try {
        const existing = await getVisual(visual.id)
        if (!existing) {
          const saved = await saveVisual({ ...visual, html, ...(meta ? { meta } : {}) })
          if (saved) toast.success(copy.studio.create.savedVisual)
          return
        }
        if (existing.html === html) return
        const updated: VisualRecord = {
          ...visual,
          html,
          ...(meta ? { meta } : {}),
          updatedAt: Date.now(),
        }
        const { id: _id, ...patch } = updated
        const saved = await updateVisual(visual.id, patch)
        if (!saved) return
        toast.success(copy.studio.repair.fixed)
        onUpdated?.(updated)
      } catch {
        toast.error(copy.studio.create.failed)
      }
    },
    [visual, onUpdated],
  )

  if (!visual) return null
  const scrollMode = scrollKey === visualKey
  const legacy = Boolean(visual.data)

  const handleCopy = () => {
    void (async () => {
      try {
        if (typeof navigator === 'undefined' || !navigator.clipboard) throw new Error('no clipboard')
        await navigator.clipboard.writeText(visualToText(visual))
        setCopied(true)
        toast.success(t.copied)
        window.setTimeout(() => setCopied(false), 1600)
      } catch {
        toast.error(t.copyFailed)
      }
    })()
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        data-slot="visual-viewer"
        data-pseudo-fullscreen={fullscreen.pseudo ? '' : undefined}
        className="fixed top-0 left-0 flex h-dvh max-h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-background p-0 data-[pseudo-fullscreen]:z-[999] sm:max-w-none"
      >
        <DialogDescription className="sr-only">
          {visual.data?.subtitle ?? visual.meta?.description ?? visual.title}
        </DialogDescription>
        <header className="flex shrink-0 items-center gap-2 border-b-2 border-foreground/80 bg-paper px-2 pt-[max(env(safe-area-inset-top),0.5rem)] pb-2 sm:px-4">
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="size-11 shrink-0"
            aria-label={t.closeAria}
            onClick={() => onOpenChange(false)}
          >
            <XIcon aria-hidden="true" />
          </Button>
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-2 text-hl-ink shadow-ink"
          >
            <PresentationIcon className="size-5" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <DialogTitle className="min-w-0 truncate font-display text-base leading-tight text-foreground sm:text-lg">
              {visual.title}
            </DialogTitle>
            <p className="min-w-0 truncate font-hand text-[0.68rem] leading-tight text-muted-foreground sm:text-xs">
              {visual.topic && visual.topic !== visual.title
                ? visual.topic
                : (visual.meta?.artStyle ?? visual.topic)}
            </p>
          </div>
          <Badge
            variant={visual.mode === 'professional' ? 'secondary' : 'hand'}
            className="hidden shrink-0 font-hand sm:inline-flex"
          >
            {visual.mode === 'professional' ? t.professionalBadge : t.niniBadge}
          </Badge>
          {legacy ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 shrink-0 gap-1.5 px-2.5 text-xs sm:text-sm"
              aria-label={t.copyText}
              onClick={handleCopy}
            >
              <CopyIcon data-icon="inline-start" aria-hidden="true" />
              <span className="hidden sm:inline">{copied ? copy.common.saved : t.copyText}</span>
            </Button>
          ) : null}
          <StudioViewerActions
            kind="visual"
            recordId={visual.id}
            recordTitle={visual.title}
            fullscreen={fullscreen}
            canOpenInNewTab={Boolean(visual.html)}
          />
        </header>

        {visual.html ? (
          <ArtifactSurface
            key={visual.id}
            target={{
              kind: 'visual',
              mode: visual.mode,
              title: visual.title,
              topic: visual.topic,
              prompt: visual.prompt,
              personaId: visual.personaId,
              model: visual.model,
              device: visual.device,
              sourceThreadId: visual.sourceThreadId ?? null,
              meta: visual.meta,
            }}
            html={visual.html}
            className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-muted/30"
            onHealthy={handleArtifactHealthy}
          />
        ) : (
          <>
            {scrollMode && stageScrolls ? (
              <p
                data-slot="visual-scroll-hint"
                className="shrink-0 border-b border-border bg-accent/70 px-3 py-1.5 text-center font-hand text-xs font-semibold text-accent-foreground"
              >
                {t.scrollHint}
              </p>
            ) : null}
            <div
              ref={stageRef}
              data-slot="visual-viewer-stage"
              className={
                scrollMode
                  ? 'visual-viewer-stage relative flex min-h-0 flex-1 items-start justify-center overflow-x-hidden overflow-y-auto overscroll-contain bg-muted/30 p-2 sm:p-4'
                  : 'visual-viewer-stage relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-muted/30 p-2 sm:p-4'
              }
            >
              <div
                role="region"
                aria-label={t.portraitOverlayAria}
                className="visual-rotate-gate hidden min-h-0 w-full max-w-sm flex-col items-center justify-center gap-4 text-center"
              >
                <span
                  aria-hidden="true"
                  className="flex size-20 items-center justify-center rounded-2xl border-2 border-foreground/80 bg-sticky text-foreground shadow-ink"
                >
                  <SmartphoneIcon className="visual-phone-rotate size-9" />
                </span>
                <h3 className="min-w-0 font-display text-xl leading-tight text-foreground wrap-break-word">
                  {t.rotateTitle}
                </h3>
                <p className="min-w-0 font-hand text-sm leading-relaxed text-muted-foreground wrap-break-word">
                  {t.rotateBody}
                </p>
              </div>

              <div
                ref={wrapRef}
                className={
                  scrollMode
                    ? 'visual-sheet-wrap visual-sheet-wrap-scroll mx-auto flex min-w-0 items-center justify-center'
                    : 'visual-sheet-wrap flex min-w-0 items-center justify-center'
                }
              >
                <VisualSheet visual={visual} />
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default VisualViewer
