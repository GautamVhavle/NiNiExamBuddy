// server/http/sse.ts, Server-Sent Events stream for long-running Studio and
// Flashcards pipelines. Emits `data: <json>` frames with a comment heartbeat
// so proxies keep the connection alive; client abort cancels the upstream work.
import type { ApiErrorCode } from '../../shared/types.ts'
import { ApiError } from './errors.ts'

export const SSE_HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-store, no-transform',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
  'X-Content-Type-Options': 'nosniff',
} as const

export const SSE_HEARTBEAT_MS = 10_000

/**
 * Streams events as `data: <json>` lines with a comment heartbeat every 10 s.
 * Client disconnect aborts the upstream model call; all timers and abort
 * listeners are released on finish, error or cancel.
 */
export function sseResponse<Event>(
  requestSignal: AbortSignal,
  toErrorEvent: (code: ApiErrorCode) => Event,
  run: (emit: (event: Event) => void, signal: AbortSignal) => Promise<void>,
): Response {
  const encoder = new TextEncoder()
  const controller = new AbortController()
  let closed = false
  let heartbeat: ReturnType<typeof setInterval> | null = null

  const onRequestAbort = (): void => controller.abort()
  const detachAbort = (): void => requestSignal.removeEventListener('abort', onRequestAbort)
  if (requestSignal.aborted) controller.abort()
  else requestSignal.addEventListener('abort', onRequestAbort, { once: true })

  const stopHeartbeat = (): void => {
    if (heartbeat !== null) {
      clearInterval(heartbeat)
      heartbeat = null
    }
  }

  const stream = new ReadableStream<Uint8Array>({
    start(streamController) {
      const emit = (event: Event): void => {
        if (closed) return
        try {
          streamController.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`))
        } catch {
          closed = true
        }
      }
      heartbeat = setInterval(() => {
        if (closed) return
        try {
          streamController.enqueue(encoder.encode(': ping\n\n'))
        } catch {
          closed = true
        }
      }, SSE_HEARTBEAT_MS)
      void (async () => {
        try {
          await run(emit, controller.signal)
        } catch (error) {
          const code = error instanceof ApiError ? error.code : 'INTERNAL'
          console.error(
            `[studio] stream failed (${error instanceof Error ? error.name : typeof error}) ${code}`,
          )
          emit(toErrorEvent(code))
        } finally {
          stopHeartbeat()
          detachAbort()
          if (!closed) {
            closed = true
            try {
              streamController.close()
            } catch {
              // stream already closed by the runtime
            }
          }
        }
      })()
    },
    cancel() {
      closed = true
      stopHeartbeat()
      detachAbort()
      controller.abort()
    },
  })
  return new Response(stream, { status: 200, headers: SSE_HEADERS })
}
