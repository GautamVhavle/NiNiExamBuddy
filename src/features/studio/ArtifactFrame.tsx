// Sandboxed artifact surface. Generated HTML (game, cheat sheet or visual) is
// handed to /artifact-frame.html via postMessage and written under the frame's
// network-blocked CSP inside an opaque-origin iframe. The frame injects a tiny
// runtime reporter; errors seen in the first seconds are batched into one
// `onRuntimeErrors` call so callers can run a single repair pass.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { LoaderCircleIcon, RotateCcwIcon, TriangleAlertIcon } from 'lucide-react'
import { cn } from 'cn'
import type { StudioArtifactKind } from '@shared/types'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { copy } from '@/copy'
import type { StudioKind } from '@/lib/db'
import { duration, ease, useMotionPrefs } from '@/lib/motion'

const LOAD_WATCHDOG_MS = 12_000
// Slightly longer than the reporter's load audit + healthy ping so the ping wins the race.
const HEALTHY_WINDOW_MS = 4200
const MAX_RUNTIME_ERRORS = 8

export type ArtifactFrameProps = {
  html: string
  title: string
  kind: StudioArtifactKind
  className?: string
  /** Called once with the runtime errors seen in the first ~3 s, if any. */
  onRuntimeErrors?: (errors: string[]) => void
  /** Called once when the artifact loaded and reported no errors. */
  onHealthy?: () => void
}

type FrameMessage = {
  type?: string
  message?: string
  line?: number
}

function GameSkeletonArt() {
  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Skeleton className="h-6 w-24 rounded-full bg-rule" />
        <Skeleton className="h-6 w-16 rounded-full bg-rule" />
        <Skeleton className="ml-auto h-6 w-20 rounded-full bg-muted" />
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-2">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="flex min-w-0 items-center gap-2 rounded-lg border-2 border-dashed border-rule/80 bg-background/60 p-2.5"
          >
            <Skeleton className="size-7 shrink-0 rounded-full bg-muted" />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Skeleton className="h-2.5 w-4/5 rounded-full bg-rule" />
              <Skeleton className="h-2 w-3/5 rounded-full bg-rule/80" />
            </div>
          </div>
        ))}
      </div>
      <div className="flex min-w-0 justify-center">
        <Skeleton className="h-8 w-28 rounded-lg border-2 border-rule bg-hl-1/30" />
      </div>
    </div>
  )
}

const CHEAT_SKELETON_ACCENTS = ['bg-hl-1/30', 'bg-hl-2/30', 'bg-hl-3/30', 'bg-sticky/50']

function CheatSheetSkeletonArt() {
  return (
    <div className="grid min-w-0 grid-cols-2 gap-2">
      {[0, 1, 2, 3].map((item) => (
        <div
          key={item}
          className="flex min-w-0 flex-col overflow-hidden rounded-lg border-2 border-dashed border-rule/80 bg-background/60"
        >
          <Skeleton
            className={cn(
              'h-1.5 w-full rounded-none',
              CHEAT_SKELETON_ACCENTS[item % CHEAT_SKELETON_ACCENTS.length],
            )}
          />
          <div className="flex min-w-0 flex-col gap-1.5 p-2.5">
            <Skeleton className="h-2.5 w-2/3 rounded-full bg-rule" />
            <Skeleton className="h-2 w-full rounded-full bg-rule/80" />
            <Skeleton className="h-2 w-11/12 rounded-full bg-rule/80" />
            <Skeleton className="hidden h-2 w-3/4 rounded-full bg-rule/70 sm:block" />
          </div>
        </div>
      ))}
    </div>
  )
}

function VisualSkeletonArt() {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex min-w-0 items-center gap-2">
        <Skeleton className="h-3 w-1/2 rounded-full bg-rule" />
        <Skeleton className="ml-auto h-5 w-16 rounded-full bg-hl-2/30" />
      </div>
      <Skeleton className="h-9 w-full rounded-md border-2 border-rule bg-hl-1/25" />
      <div className="grid min-w-0 grid-cols-3 gap-2">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="flex min-w-0 flex-col gap-1.5 rounded-lg border-2 border-dashed border-rule/80 bg-background/60 p-2"
          >
            <Skeleton className="h-2.5 w-2/3 rounded-full bg-rule" />
            <Skeleton className="h-2 w-full rounded-full bg-rule/80" />
            <Skeleton className="h-2 w-4/5 rounded-full bg-rule/70" />
            <Skeleton className="h-6 w-full rounded-md bg-hl-3/20" />
          </div>
        ))}
      </div>
    </div>
  )
}

function FlashcardSkeletonArt() {
  return (
    <div className="grid min-w-0 grid-cols-3 gap-2">
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className={cn(
            'flex min-w-0 flex-col gap-1.5 rounded-lg border-2 border-dashed border-rule/80 bg-background/60 p-2.5',
            item === 1 && 'border-foreground/50',
          )}
        >
          <Skeleton
            className={cn(
              'h-5 w-12 rounded-full',
              item === 1 ? 'bg-hl-1/40' : 'bg-muted',
            )}
          />
          <Skeleton className="h-3 w-full rounded-full bg-rule" />
          <Skeleton className="h-2.5 w-4/5 rounded-full bg-rule/80" />
          <Skeleton className="h-5 w-full rounded-md bg-sticky/40" />
        </div>
      ))}
    </div>
  )
}

export type ArtifactFrameSkeletonProps = {
  kind: StudioKind
  /** Announces the loading line as a polite status (previews pass false). */
  announce?: boolean
  /** Overrides the default `Frame khul raha hai…` status line. */
  label?: string
  className?: string
}

/**
 * Paper sheet skeleton shaped like the artifact kind, shown while the frame
 * loads. Decorative blocks stay `aria-hidden`; the status line is the only
 * live content and its shimmer/spin/pulse go still under reduced motion.
 */
export function ArtifactFrameSkeleton({
  kind,
  announce = false,
  label,
  className,
}: ArtifactFrameSkeletonProps) {
  const { reduced } = useMotionPrefs()
  const viewerCopy = copy.studio.viewer
  const statusLabel = label ?? viewerCopy.frameLoading

  return (
    <div
      data-slot="artifact-frame-skeleton"
      data-artifact-kind={kind}
      className={cn(
        'flex h-full min-h-0 w-full items-center justify-center overflow-hidden bg-paper p-3 sm:p-6',
        className,
      )}
    >
      <div className="relative flex max-h-full w-full max-w-2xl min-w-0 flex-col overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper text-foreground shadow-ink">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-3 w-0.5 bg-margin sm:left-5"
        />
        <div
          aria-hidden="true"
          className="flex shrink-0 min-w-0 items-center gap-2.5 border-b-2 border-dashed border-rule/80 px-3 py-3 sm:px-4"
        >
          <Skeleton className="size-9 shrink-0 rounded-lg border-2 border-foreground/60 bg-muted" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton className="h-2 w-24 max-w-full rounded-full bg-rule" />
            <Skeleton className="h-3.5 w-2/3 max-w-full rounded-full bg-rule" />
          </div>
          <Skeleton className="h-5 w-14 shrink-0 rounded-full border border-rule bg-muted" />
        </div>
        <div
          aria-hidden="true"
          className="min-h-0 min-w-0 overflow-hidden px-3 py-3 sm:px-4"
        >
          {kind === 'game' ? (
            <GameSkeletonArt />
          ) : kind === 'cheatsheet' ? (
            <CheatSheetSkeletonArt />
          ) : kind === 'visual' ? (
            <VisualSkeletonArt />
          ) : (
            <FlashcardSkeletonArt />
          )}
        </div>
        <div className="flex shrink-0 min-w-0 flex-col items-center gap-1.5 border-t-2 border-dashed border-rule/80 px-3 py-3 text-center sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <LoaderCircleIcon
              aria-hidden="true"
              className={cn(
                'size-4 shrink-0 text-margin',
                !reduced && 'animate-spin motion-reduce:animate-none',
              )}
            />
            <p
              role={announce ? 'status' : undefined}
              aria-live={announce ? 'polite' : undefined}
              aria-atomic={announce ? 'true' : undefined}
              className={cn(
                'min-w-0 font-hand text-sm leading-snug font-bold text-foreground wrap-break-word',
                reduced ? 'shimmer-none' : 'shimmer motion-reduce:shimmer-none',
              )}
            >
              {statusLabel}
            </p>
          </div>
          <div
            aria-hidden="true"
            className="h-1.5 w-full max-w-56 overflow-hidden rounded-full border border-rule bg-background"
          >
            <div
              className={cn(
                'h-full w-1/3 rounded-full bg-hl-1',
                !reduced && 'animate-pulse motion-reduce:animate-none',
              )}
            />
          </div>
          <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
            {viewerCopy.frameLoadingHint}
          </p>
        </div>
      </div>
    </div>
  )
}

export type ArtifactFrameErrorNoteProps = {
  message: string
  onRetry: () => void
  className?: string
}

/** Calm paper note for a frame that could not load, keeping the existing retry. */
export function ArtifactFrameErrorNote({
  message,
  onRetry,
  className,
}: ArtifactFrameErrorNoteProps) {
  return (
    <div
      role="alert"
      data-slot="artifact-frame-error"
      className={cn(
        'relative w-full max-w-sm min-w-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper px-3 py-3 pl-6 text-left text-foreground shadow-ink',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-3 w-0.5 bg-margin"
      />
      <div className="flex min-w-0 items-start gap-2.5">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-2 text-hl-ink shadow-ink"
        >
          <TriangleAlertIcon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="min-w-0 font-hand text-sm leading-snug font-bold text-foreground wrap-break-word">
            {copy.studio.artifactFrame.loadFailed}
          </p>
          <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word [overflow-wrap:anywhere]">
            {message}
          </p>
        </div>
      </div>
      <div className="mt-2.5 flex justify-end">
        <Button
          type="button"
          variant="outline"
          className="min-h-11 gap-1.5 px-3"
          onClick={onRetry}
        >
          <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
          {copy.studio.common.retry}
        </Button>
      </div>
    </div>
  )
}

export function ArtifactFrame({
  html,
  title,
  kind,
  className,
  onRuntimeErrors,
  onHealthy,
}: ArtifactFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const { reduced } = useMotionPrefs()
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const previousHtmlRef = useRef(html)
  const errorsCallbackRef = useRef(onRuntimeErrors)
  const healthyCallbackRef = useRef(onHealthy)

  useLayoutEffect(() => {
    errorsCallbackRef.current = onRuntimeErrors
    healthyCallbackRef.current = onHealthy
  })

  // A new document (e.g. after a repair) gets a fresh iframe so the shell
  // accepts the payload again and runtime errors are collected from scratch.
  useEffect(() => {
    if (previousHtmlRef.current === html) return
    previousHtmlRef.current = html
    setLoaded(false)
    setError(null)
    setAttempt((value) => value + 1)
  }, [html])

  // The shell ignores duplicate loads, so posting on both sides of the
  // handshake plus short retries closes the mount/reload race when the iframe
  // document is served from cache.
  const send = useCallback(() => {
    const target = iframeRef.current?.contentWindow
    if (!target) return
    target.postMessage({ type: 'nini-artifact-load', html, kind }, '*')
  }, [html, kind])

  useLayoutEffect(() => {
    let settled = false
    let reported = false
    let finalized = false
    let lateErrorReported = false
    let watchdog: number | undefined
    let healthyTimer: number | undefined
    const seen: string[] = []
    const runtimeErrors: string[] = []
    const timers = [80, 320, 900].map((ms) => window.setTimeout(send, ms))
    const resend = window.setInterval(() => {
      if (!settled) send()
    }, 400)
    const clearLoadTimers = () => {
      for (const timer of timers) window.clearTimeout(timer)
      window.clearInterval(resend)
      if (watchdog !== undefined) {
        window.clearTimeout(watchdog)
        watchdog = undefined
      }
    }
    const finalize = () => {
      if (reported) return
      reported = true
      finalized = true
      if (healthyTimer !== undefined) {
        window.clearTimeout(healthyTimer)
        healthyTimer = undefined
      }
      if (runtimeErrors.length > 0) errorsCallbackRef.current?.([...runtimeErrors])
      else healthyCallbackRef.current?.()
    }
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return
      const data = event.data as FrameMessage | null
      if (!data || typeof data.type !== 'string') return
      if (data.type === 'nini-artifact-frame-ready') {
        send()
        return
      }
      if (data.type === 'nini-artifact-frame-accepted') {
        settled = true
        clearLoadTimers()
        setLoaded(true)
        setError(null)
        healthyTimer = window.setTimeout(finalize, HEALTHY_WINDOW_MS)
        return
      }
      if (data.type === 'nini-artifact-load-error') {
        settled = true
        clearLoadTimers()
        setLoaded(false)
        setError(data.message || copy.studio.artifactFrame.loadFailed)
        return
      }
      if (!settled) return
      if (data.type === 'nini-artifact-error') {
        const message = typeof data.message === 'string' ? data.message.trim() : ''
        if (!message || seen.includes(message) || seen.length >= MAX_RUNTIME_ERRORS) return
        seen.push(message)
        const line = typeof data.line === 'number' && data.line > 0 ? data.line : 0
        runtimeErrors.push(line > 0 ? `${message} (line ${line})` : message)
        // Errors thrown later during play (e.g. after tapping Start) still get
        // one repair pass instead of leaving the learner with a silent break.
        if (finalized && !lateErrorReported) {
          lateErrorReported = true
          errorsCallbackRef.current?.([...runtimeErrors])
        }
        return
      }
      if (data.type === 'nini-artifact-healthy') finalize()
    }
    window.addEventListener('message', onMessage)
    watchdog = window.setTimeout(() => {
      if (settled) return
      clearLoadTimers()
      setError((current) => current ?? copy.studio.artifactFrame.frameTimeout)
    }, LOAD_WATCHDOG_MS)
    return () => {
      window.removeEventListener('message', onMessage)
      clearLoadTimers()
      if (healthyTimer !== undefined) window.clearTimeout(healthyTimer)
    }
  }, [send, attempt])

  const sandbox =
    kind === 'cheatsheet' ? 'allow-scripts allow-modals' : 'allow-scripts'
  const frameReady = loaded && !error
  const retryFrame = useCallback(() => {
    setLoaded(false)
    setError(null)
    setAttempt((value) => value + 1)
  }, [])

  return (
    <div
      data-slot="artifact-frame"
      data-artifact-kind={kind}
      data-frame-state={error ? 'error' : loaded ? 'ready' : 'loading'}
      className={
        className ??
        'relative h-full min-h-0 w-full flex-1 overflow-hidden bg-paper'
      }
    >
      <motion.div
        className={cn('h-full w-full', frameReady ? undefined : 'pointer-events-none')}
        aria-hidden={frameReady ? undefined : true}
        initial={false}
        animate={{ opacity: frameReady ? 1 : 0 }}
        transition={reduced ? { duration: 0 } : { duration: duration.base, ease: ease.out }}
      >
        <iframe
          key={attempt}
          ref={iframeRef}
          title={copy.studio.artifactFrame.iframeTitle.replace('{name}', title)}
          src="/artifact-frame.html"
          sandbox={sandbox}
          allow={kind === 'game' ? 'autoplay' : undefined}
          referrerPolicy="no-referrer"
          tabIndex={frameReady ? undefined : -1}
          onLoad={send}
          className="h-full w-full border-0 bg-paper"
          data-slot="artifact-iframe"
        />
      </motion.div>
      <AnimatePresence initial={false}>
        {!frameReady && !error ? (
          <motion.div
            key="artifact-loading"
            className="pointer-events-none absolute inset-0 z-overlay"
            exit={
              reduced
                ? { opacity: 0, transition: { duration: 0 } }
                : { opacity: 0, transition: { duration: duration.fast, ease: ease.out } }
            }
          >
            <ArtifactFrameSkeleton kind={kind} announce />
          </motion.div>
        ) : null}
      </AnimatePresence>
      {error ? (
        <div className="absolute inset-0 z-overlay flex items-center justify-center overflow-y-auto overscroll-contain bg-paper p-3 sm:p-4">
          <ArtifactFrameErrorNote message={error} onRetry={retryFrame} />
        </div>
      ) : null}
    </div>
  )
}

export default ArtifactFrame
