// Sandboxed game surface. The actual game HTML is created locally and handed
// to /game-frame.html via postMessage, which writes it under a relaxed,
// network-blocked CSP inside an opaque-origin sandboxed iframe.
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { LoaderCircleIcon } from 'lucide-react'
import { copy } from '@/copy'

export type GameFrameProps = {
  html: string
  title: string
  className?: string
}

export function GameFrame({ html, title, className }: GameFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // The shell ignores duplicate loads, so posting on both sides of the
  // handshake plus a few short retries closes the mount/reload race when the
  // iframe document is served from cache.
  const send = useCallback(() => {
    const target = iframeRef.current?.contentWindow
    if (!target) return
    setLoaded(true)
    target.postMessage({ type: 'nini-game-load', html }, '*')
  }, [html])

  useLayoutEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return
      const data = event.data as { type?: string; message?: string } | null
      if (data?.type === 'nini-game-frame-ready') {
        send()
        return
      }
      if (data?.type === 'nini-game-error') {
        setLoaded(false)
        setError(data.message || copy.studio.gamePlayer.loading)
      }
    }
    window.addEventListener('message', onMessage)
    const timers = [
      window.setTimeout(send, 80),
      window.setTimeout(send, 320),
    ]
    return () => {
      window.clearTimeout(timers[0])
      window.clearTimeout(timers[1])
      window.removeEventListener('message', onMessage)
    }
  }, [send])

  return (
    <div
      data-slot="game-frame"
      className={
        className ??
        'relative h-full min-h-0 w-full flex-1 overflow-hidden bg-paper'
      }
    >
      <iframe
        ref={iframeRef}
        title={copy.studio.gamePlayer.iframeTitle.replace('{name}', title)}
        src="/game-frame.html"
        sandbox="allow-scripts"
        allow="autoplay"
        onLoad={send}
        className="h-full w-full border-0 bg-paper"
        data-slot="game-iframe"
      />
      {!loaded && !error ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-paper text-center">
          <LoaderCircleIcon
            aria-hidden="true"
            className="size-5 animate-spin text-muted-foreground motion-reduce:animate-none"
          />
          <p role="status" className="shimmer font-hand text-sm text-muted-foreground">
            {copy.studio.gamePlayer.frameLoading}
          </p>
        </div>
      ) : null}
      {error ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-paper px-4 text-center">
          <p role="alert" className="min-w-0 text-sm font-medium text-destructive wrap-break-word">
            {copy.studio.gamePlayer.loading}
          </p>
          <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
            {error}
          </p>
        </div>
      ) : null}
    </div>
  )
}
