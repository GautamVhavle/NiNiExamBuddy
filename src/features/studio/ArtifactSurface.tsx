// Sandboxed artifact surface + runtime health lifecycle shared by the three
// viewers: renders ArtifactFrame, runs at most one automatic repair when the
// frame reports runtime errors, shows the repairing / failed states and hands
// the verified html back to the viewer (which persists it).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import {
  ChevronDownIcon,
  RotateCcwIcon,
  TriangleAlertIcon,
  WrenchIcon,
} from 'lucide-react'
import type {
  StudioArtifactKind,
  StudioArtifactMeta,
  StudioModelChoice,
  StudioFormFactor,
  VisualMode,
} from '@shared/types'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import { usePersonas } from '@/features/personas/usePersonas'
import { errorMessage, isAborted, streamStudio } from '@/lib/api'
import { duration, ease, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'
import { ArtifactFrame } from './ArtifactFrame'
import { metaFromArtifact } from './artifact-meta'
import { buildStudioBaseRequest, detectStudioDevice } from './context'

/** Record fields needed to rebuild a repair request (soul + context included). */
export type ArtifactRepairTarget = {
  kind: StudioArtifactKind
  mode?: VisualMode
  title: string
  topic: string
  prompt: string
  personaId: string
  model: StudioModelChoice
  device: StudioFormFactor
  sourceThreadId?: string | null
  meta?: StudioArtifactMeta
}

export type ArtifactHealthyState = {
  html: string
  meta?: StudioArtifactMeta
  repaired: boolean
}

export type ArtifactSurfaceProps = {
  target: ArtifactRepairTarget
  html: string
  className?: string
  /** Called when the current html loaded without runtime errors (initial or repaired). */
  onHealthy?: (state: ArtifactHealthyState) => void
  /** Called when a repair could not produce a healthy document. */
  onFailed?: (errors: string[]) => void
}

type Phase = 'loading' | 'healthy' | 'repairing' | 'failed'

const MAX_ERRORS = 8
const ERROR_MAX_CHARS = 280
const MIN_EXPECTED_CHARS = 6000

function cleanErrors(errors: readonly string[]): string[] {
  const out: string[] = []
  for (const raw of errors) {
    const text = raw.replace(/\s+/g, ' ').trim().slice(0, ERROR_MAX_CHARS)
    if (text.length === 0 || out.includes(text)) continue
    out.push(text)
    if (out.length >= MAX_ERRORS) break
  }
  return out
}

export type ArtifactRepairProgressNoteProps = {
  /** Repair stream progress, 0 to 100. */
  progress: number
  className?: string
}

/** Workshop note shown over the frame while the single automatic repair streams. */
export function ArtifactRepairProgressNote({
  progress,
  className,
}: ArtifactRepairProgressNoteProps) {
  const { reduced } = useMotionPrefs()
  const repairCopy = copy.studio.repair
  const viewerCopy = copy.studio.viewer
  const clamped = Math.max(0, Math.min(100, progress))

  return (
    <div
      role="status"
      aria-live="polite"
      data-slot="artifact-repairing"
      className={cn(
        'relative w-full max-w-xs min-w-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper px-3 py-3 pl-6 text-left text-foreground shadow-ink sm:max-w-sm',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-3 w-0.5 bg-margin"
      />
      <div className="flex min-w-0 flex-col gap-2.5">
        <div className="flex min-w-0 items-start gap-2.5">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink"
          >
            <WrenchIcon className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="font-hand text-[0.68rem] leading-none font-bold tracking-wide text-margin uppercase">
              {viewerCopy.noteLabel}
            </p>
            <p className="min-w-0 font-hand text-sm leading-snug font-bold text-foreground wrap-break-word">
              {repairCopy.working}
            </p>
          </div>
        </div>
        <div
          role="progressbar"
          aria-label={viewerCopy.repairProgressAria}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={clamped}
          className="h-2 w-full overflow-hidden rounded-full border border-foreground/60 bg-background"
        >
          <motion.div
            aria-hidden="true"
            className="h-full w-full origin-left rounded-full bg-hl-1"
            initial={false}
            animate={{ scaleX: Math.max(0.06, clamped / 100) }}
            transition={
              reduced ? { duration: 0 } : { duration: duration.base, ease: ease.out }
            }
          />
        </div>
        <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
          {repairCopy.workingHint}
        </p>
      </div>
    </div>
  )
}

export type ArtifactRepairFailedNoteProps = {
  /** Mapped failure message; falls back to the calm existing body. */
  message?: string | null
  errors: readonly string[]
  onRetry: () => void
  className?: string
}

/** Workshop note shown when the single automatic repair could not fix the artifact. */
export function ArtifactRepairFailedNote({
  message,
  errors,
  onRetry,
  className,
}: ArtifactRepairFailedNoteProps) {
  const repairCopy = copy.studio.repair
  const viewerCopy = copy.studio.viewer

  return (
    <div
      role="alert"
      data-slot="artifact-repair-failed"
      className={cn(
        'relative w-full max-w-sm min-w-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper px-3 py-3 pl-6 text-left text-foreground shadow-ink',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-3 w-0.5 bg-margin"
      />
      <div className="flex min-w-0 flex-col gap-2.5">
        <div className="flex min-w-0 items-start gap-2.5">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-destructive/15 text-destructive shadow-ink"
          >
            <TriangleAlertIcon className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="font-hand text-[0.68rem] leading-none font-bold tracking-wide text-margin uppercase">
              {viewerCopy.noteLabel}
            </p>
            <p className="min-w-0 font-hand text-sm leading-snug font-bold text-foreground wrap-break-word">
              {repairCopy.failedTitle}
            </p>
          </div>
        </div>
        <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
          {message ?? repairCopy.failedBody}
        </p>
        {errors.length > 0 ? (
          <details className="group min-w-0 rounded-lg border border-border bg-muted/50">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-2.5 font-hand text-xs font-bold text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 wrap-break-word">
                {repairCopy.errorsLabel} ({errors.length})
              </span>
              <ChevronDownIcon
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none"
              />
            </summary>
            <div className="min-w-0 border-t border-border px-2.5 py-2">
              <p className="min-w-0 font-hand text-[0.68rem] leading-snug text-muted-foreground wrap-break-word">
                {viewerCopy.errorsHint}
              </p>
              <ul className="mt-1.5 flex max-h-36 min-w-0 flex-col gap-1 overflow-y-auto overscroll-contain pr-1">
                {errors.map((item, index) => (
                  <li
                    key={`${index}-${item.slice(0, 20)}`}
                    className="min-w-0 font-mono text-[0.68rem] leading-snug text-muted-foreground wrap-break-word [overflow-wrap:anywhere]"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </details>
        ) : null}
        <div className="flex justify-end">
          <Button type="button" className="min-h-11 gap-1.5 px-3" onClick={onRetry}>
            <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
            {repairCopy.regenerate}
          </Button>
        </div>
      </div>
    </div>
  )
}

export function ArtifactSurface({
  target,
  html,
  className,
  onHealthy,
  onFailed,
}: ArtifactSurfaceProps) {
  const { get: getPersona } = usePersonas()
  const [currentHtml, setCurrentHtml] = useState(html)
  const [meta, setMeta] = useState<StudioArtifactMeta | undefined>(target.meta)
  const [phase, setPhase] = useState<Phase>('loading')
  const [progress, setProgress] = useState(0)
  const [lastErrors, setLastErrors] = useState<string[]>([])
  const [failureNote, setFailureNote] = useState<string | null>(null)
  const autoRepairTriedRef = useRef(false)
  const repairCountRef = useRef(0)
  const abortRef = useRef<AbortController | null>(null)
  const htmlRef = useRef(html)
  const metaRef = useRef(meta)
  const targetRef = useRef(target)
  const onHealthyRef = useRef(onHealthy)
  const onFailedRef = useRef(onFailed)
  const previousPropHtmlRef = useRef(html)

  useLayoutEffect(() => {
    htmlRef.current = currentHtml
    metaRef.current = meta
    targetRef.current = target
    onHealthyRef.current = onHealthy
    onFailedRef.current = onFailed
  })

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  // A new html prop (e.g. a revised artifact) replaces the document and resets
  // the repair budget. When the prop catches up with an internal repair, the
  // current document already matches, so nothing reloads.
  useEffect(() => {
    if (previousPropHtmlRef.current === html) return
    previousPropHtmlRef.current = html
    if (html === htmlRef.current) return
    abortRef.current?.abort()
    abortRef.current = null
    htmlRef.current = html
    setCurrentHtml(html)
    metaRef.current = target.meta
    setMeta(target.meta)
    autoRepairTriedRef.current = false
    repairCountRef.current = 0
    setLastErrors([])
    setFailureNote(null)
    setProgress(0)
    setPhase('loading')
  }, [html, target.meta])

  const runRepair = useCallback(
    async (errors: readonly string[]) => {
      const cleaned = cleanErrors(errors)
      if (cleaned.length === 0) return
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      const repairingHtml = htmlRef.current
      const repairTarget = targetRef.current
      setPhase('repairing')
      setLastErrors(cleaned)
      setFailureNote(null)
      setProgress(0)
      try {
        const settings = useSettings.getState()
        const persona = getPersona(repairTarget.personaId)
        const device = { ...detectStudioDevice(), formFactor: repairTarget.device }
        const base = await buildStudioBaseRequest({
          prompt: repairTarget.prompt || repairTarget.title,
          model: repairTarget.model,
          tier: settings.defaultTier,
          persona,
          threadId: repairTarget.sourceThreadId ?? null,
          messages: [],
          device,
        })
        if (controller.signal.aborted) return
        const expected = Math.max(repairingHtml.length, MIN_EXPECTED_CHARS)
        const artifact = await streamStudio(
          '/api/studio/repair',
          {
            ...base,
            ...(repairTarget.topic ? { topic: repairTarget.topic } : {}),
            kind: repairTarget.kind,
            ...(repairTarget.mode ? { mode: repairTarget.mode } : {}),
            html: repairingHtml,
            errors: cleaned,
          },
          (event) => {
            if (event.type !== 'progress') return
            setProgress(Math.min(95, Math.round((event.chars / expected) * 100)))
          },
          controller.signal,
        )
        if (controller.signal.aborted) return
        repairCountRef.current += 1
        const nextMeta = metaFromArtifact(artifact)
        metaRef.current = nextMeta
        setMeta(nextMeta)
        setCurrentHtml(artifact.html)
        setProgress(100)
        setPhase('loading')
      } catch (caught) {
        if (controller.signal.aborted || isAborted(caught)) return
        setFailureNote(errorMessage(caught))
        setPhase('failed')
        onFailedRef.current?.(cleaned)
      } finally {
        if (abortRef.current === controller) abortRef.current = null
      }
    },
    [getPersona],
  )

  const handleFrameHealthy = useCallback(() => {
    setPhase('healthy')
    onHealthyRef.current?.({
      html: htmlRef.current,
      meta: metaRef.current,
      repaired: repairCountRef.current > 0,
    })
  }, [])

  const handleRuntimeErrors = useCallback(
    (errors: string[]) => {
      const cleaned = cleanErrors(errors)
      setLastErrors(cleaned)
      if (autoRepairTriedRef.current) {
        setFailureNote(null)
        setPhase('failed')
        onFailedRef.current?.(cleaned)
        return
      }
      autoRepairTriedRef.current = true
      void runRepair(cleaned)
    },
    [runRepair],
  )

  const retryRepair = useCallback(() => {
    void runRepair(lastErrors)
  }, [runRepair, lastErrors])

  const repairing = phase === 'repairing'
  const failed = phase === 'failed'

  return (
    <div
      data-slot="artifact-surface"
      data-phase={phase}
      className={
        className ?? 'relative h-full min-h-0 w-full flex-1 overflow-hidden bg-paper'
      }
    >
      <ArtifactFrame
        html={currentHtml}
        title={meta?.title ?? target.title}
        kind={target.kind}
        onHealthy={handleFrameHealthy}
        onRuntimeErrors={handleRuntimeErrors}
      />

      {repairing ? (
        <div className="pointer-events-none absolute inset-0 z-overlay flex items-end justify-center p-3 sm:items-center sm:p-4">
          <ArtifactRepairProgressNote progress={progress} />
        </div>
      ) : null}

      {failed ? (
        <div className="pointer-events-none absolute inset-0 z-overlay flex items-end justify-center overflow-y-auto overscroll-contain p-3 sm:items-center sm:p-4">
          <div className="pointer-events-auto flex w-full max-w-sm min-w-0 justify-center">
            <ArtifactRepairFailedNote
              message={failureNote}
              errors={lastErrors}
              onRetry={retryRepair}
              className="max-h-full overflow-y-auto overscroll-contain"
            />
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default ArtifactSurface
