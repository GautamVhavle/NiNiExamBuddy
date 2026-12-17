// Sandboxed artifact surface. Generated HTML (game, cheat sheet or visual) is
// handed to /artifact-frame.html via postMessage and written under the frame's
// network-blocked CSP inside an opaque-origin iframe. The frame injects a tiny
// runtime reporter; errors seen in the first seconds are batched into one
// `onRuntimeErrors` call so callers can run a single repair pass.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { LoaderCircleIcon } from 'lucide-react'
import type { StudioArtifactKind } from '@shared/types'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'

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

export function ArtifactFrame({
  html,
  title,
  kind,
  className,
  onRuntimeErrors,
  onHealthy,
}: ArtifactFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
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

  return (
    <div
      data-slot="artifact-frame"
      data-artifact-kind={kind}
      className={
        className ??
        'relative h-full min-h-0 w-full flex-1 overflow-hidden bg-paper'
      }
    >
      <iframe
        key={attempt}
        ref={iframeRef}
        title={copy.studio.artifactFrame.iframeTitle.replace('{name}', title)}
        src="/artifact-frame.html"
        sandbox={sandbox}
        allow="autoplay"
        onLoad={send}
        className="h-full w-full border-0 bg-paper"
        data-slot="artifact-iframe"
      />
      {!loaded && !error ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-paper text-center">
          <LoaderCircleIcon
            aria-hidden="true"
            className="size-5 animate-spin text-muted-foreground motion-reduce:animate-none"
          />
          <p role="status" className="shimmer font-hand text-sm text-muted-foreground">
            {copy.studio.artifactFrame.loading}
          </p>
        </div>
      ) : null}
      {error ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-paper px-4 text-center">
          <p role="alert" className="min-w-0 text-sm font-medium text-destructive wrap-break-word">
            {copy.studio.artifactFrame.loadFailed}
          </p>
          <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
            {error}
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-1 min-h-11 px-4"
            onClick={() => {
              setLoaded(false)
              setError(null)
              setAttempt((value) => value + 1)
            }}
          >
            {copy.chat.retry}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

export default ArtifactFrame
