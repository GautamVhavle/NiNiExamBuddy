// Sandboxed artifact surface + runtime health lifecycle shared by the three
// viewers: renders ArtifactFrame, runs at most one automatic repair when the
// frame reports runtime errors, shows the repairing / failed states and hands
// the verified html back to the viewer (which persists it).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { LoaderCircleIcon, RotateCcwIcon, TriangleAlertIcon } from 'lucide-react'
import type {
  StudioArtifactKind,
  StudioArtifactMeta,
  StudioModelChoice,
  StudioFormFactor,
  VisualMode,
} from '@shared/types'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import { usePersonas } from '@/features/personas/usePersonas'
import { errorMessage, isAborted, streamStudio } from '@/lib/api'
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
  const repairCopy = copy.studio.repair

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
        <div className="pointer-events-none absolute inset-0 z-overlay flex items-center justify-center p-4">
          <div
            role="status"
            aria-live="polite"
            data-slot="artifact-repairing"
            className="flex w-full max-w-xs min-w-0 flex-col items-center gap-3 rounded-xl border-2 border-foreground/80 bg-paper px-4 py-4 text-center shadow-ink"
          >
            <LoaderCircleIcon
              aria-hidden="true"
              className="size-6 animate-spin text-foreground motion-reduce:animate-none"
            />
            <p className="min-w-0 font-display text-base leading-tight text-foreground wrap-break-word">
              {repairCopy.working}
            </p>
            <div
              role="progressbar"
              aria-label={repairCopy.working}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              className="h-2 w-full overflow-hidden rounded-full border border-foreground/60 bg-background"
            >
              <div
                className="h-full rounded-full bg-hl-1 transition-[width] duration-300 ease-out motion-reduce:transition-none"
                style={{ width: `${Math.max(6, progress)}%` }}
              />
            </div>
            <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {repairCopy.workingHint}
            </p>
          </div>
        </div>
      ) : null}

      {failed ? (
        <div className="pointer-events-none absolute inset-0 z-overlay flex items-end justify-center p-3 sm:items-center sm:p-4">
          <div
            role="alert"
            data-slot="artifact-repair-failed"
            className="pointer-events-auto flex w-full max-w-sm min-w-0 flex-col gap-2.5 rounded-xl border-2 border-foreground/80 bg-paper px-4 py-4 text-left shadow-ink"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-destructive/15 text-destructive"
              >
                <TriangleAlertIcon className="size-4" />
              </span>
              <p className="min-w-0 flex-1 font-display text-base leading-tight text-foreground wrap-break-word">
                {repairCopy.failedTitle}
              </p>
            </div>
            <p className="min-w-0 text-sm leading-snug text-muted-foreground wrap-break-word">
              {failureNote ?? repairCopy.failedBody}
            </p>
            {lastErrors.length > 0 ? (
              <details className="min-w-0 rounded-lg border border-border bg-card px-2.5 py-2">
                <summary className="cursor-pointer font-hand text-xs font-bold text-foreground">
                  {repairCopy.errorsLabel} ({lastErrors.length})
                </summary>
                <ul className="mt-1.5 flex min-w-0 flex-col gap-1">
                  {lastErrors.map((item, index) => (
                    <li
                      key={`${index}-${item.slice(0, 20)}`}
                      className="min-w-0 font-mono text-[0.68rem] leading-snug text-muted-foreground wrap-break-word"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
            <div className="flex justify-end">
              <Button
                type="button"
                className="min-h-11 gap-1.5 px-3"
                onClick={retryRepair}
              >
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                {repairCopy.regenerate}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default ArtifactSurface
