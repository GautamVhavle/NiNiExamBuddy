// server/routes/studio.ts, POST endpoints for the studio HTML artifact
// pipeline (plan: docs/plans/2026-12-16-studio-generative-ui.md):
//   POST /api/studio/generate -> streamed build, static check, repair
//   POST /api/studio/revise   -> full HTML rewrite of a saved artifact
//   POST /api/studio/repair   -> fix runtime / static-check errors
//   POST /api/studio/flashcards -> streamed structured flip-card deck (plan: docs/plans/2026-12-17-flashcards-tool.md)
// All routes answer with Server-Sent Events (`progress`, `done`, `error`) and never log learner content.
import { Hono } from 'hono'
import { LIMITS } from '../../shared/limits.ts'
import {
  FlashcardRequestSchema,
  StudioRepairRequestSchema,
  StudioRequestSchema,
  StudioReviseRequestSchema,
} from '../../shared/schemas.ts'
import type {
  ApiErrorCode,
  FlashcardGenerateRequestBody,
  FlashcardStreamEvent,
  StudioStreamEvent,
} from '../../shared/types.ts'
import { streamFlashcardDeck } from '../ai/flashcards.ts'
import {
  streamRepairStudioArtifact,
  streamReviseStudioArtifact,
  streamStudioArtifact,
} from '../ai/studio-artifact.ts'
import type {
  StudioArtifactRepairInput,
  StudioArtifactReviseInput,
  StudioArtifactStreamInput,
} from '../ai/studio-artifact.ts'
import { requireUser } from '../auth.ts'
import { readJsonBody } from '../http/body.ts'
import { ApiError } from '../http/errors.ts'
import { guardModelRequest } from '../http/guard.ts'

export const studio = new Hono()

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
} as const

const SSE_HEARTBEAT_MS = 10_000

/**
 * Streams events as `data: <json>` lines with a comment heartbeat every 10 s.
 * Client disconnect aborts the upstream model call.
 */
function sseResponse<Event>(
  requestSignal: AbortSignal,
  toErrorEvent: (code: ApiErrorCode) => Event,
  run: (emit: (event: Event) => void, signal: AbortSignal) => Promise<void>,
): Response {
  const encoder = new TextEncoder()
  const controller = new AbortController()
  let closed = false
  let heartbeat: ReturnType<typeof setInterval> | null = null

  const onRequestAbort = (): void => controller.abort()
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
          requestSignal.removeEventListener('abort', onRequestAbort)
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
      controller.abort()
    },
  })
  return new Response(stream, { status: 200, headers: SSE_HEADERS })
}

function logArtifactRequest(
  tool: 'generate' | 'revise' | 'repair',
  input: StudioArtifactStreamInput,
): void {
  console.info(
    `[studio] request tool=${tool} kind=${input.kind} tier=${input.tier} persona=${input.persona.id} model=${input.model} device=${input.device.formFactor}`,
  )
}

studio.post('/generate', async (c) => {
  const blocked = guardModelRequest(c.req.raw)
  if (blocked) return blocked
  const user = await requireUser(c.req.raw)
  const parsed = await readJsonBody(c.req.raw, LIMITS.requestMaxBytes)
  const result = StudioRequestSchema.safeParse(parsed)
  if (!result.success) throw new ApiError('BAD_REQUEST')
  const input: StudioArtifactStreamInput = result.data
  logArtifactRequest('generate', input)
  return sseResponse<StudioStreamEvent>(
    c.req.raw.signal,
    (code) => ({ type: 'error', code }),
    (emit, signal) => streamStudioArtifact(input, emit, signal, user),
  )
})

studio.post('/revise', async (c) => {
  const blocked = guardModelRequest(c.req.raw)
  if (blocked) return blocked
  const user = await requireUser(c.req.raw)
  const parsed = await readJsonBody(c.req.raw, LIMITS.requestMaxBytes)
  const result = StudioReviseRequestSchema.safeParse(parsed)
  if (!result.success) throw new ApiError('BAD_REQUEST')
  const input: StudioArtifactReviseInput = result.data
  logArtifactRequest('revise', input)
  return sseResponse<StudioStreamEvent>(
    c.req.raw.signal,
    (code) => ({ type: 'error', code }),
    (emit, signal) => streamReviseStudioArtifact(input, emit, signal, user),
  )
})

studio.post('/repair', async (c) => {
  const blocked = guardModelRequest(c.req.raw)
  if (blocked) return blocked
  const user = await requireUser(c.req.raw)
  const parsed = await readJsonBody(c.req.raw, LIMITS.requestMaxBytes)
  const result = StudioRepairRequestSchema.safeParse(parsed)
  if (!result.success) throw new ApiError('BAD_REQUEST')
  const input: StudioArtifactRepairInput = result.data
  logArtifactRequest('repair', input)
  return sseResponse<StudioStreamEvent>(
    c.req.raw.signal,
    (code) => ({ type: 'error', code }),
    (emit, signal) => streamRepairStudioArtifact(input, emit, signal, user),
  )
})

studio.post('/flashcards', async (c) => {
  const blocked = guardModelRequest(c.req.raw)
  if (blocked) return blocked
  const user = await requireUser(c.req.raw)
  const parsed = await readJsonBody(c.req.raw, LIMITS.requestMaxBytes)
  const result = FlashcardRequestSchema.safeParse(parsed)
  if (!result.success) throw new ApiError('BAD_REQUEST')
  const input: FlashcardGenerateRequestBody = result.data
  // Safe metadata only, never prompt, transcript, soul or study material.
  console.info(
    `[flashcards] request tier=${input.tier} persona=${input.persona.id} model=${input.model}`,
  )
  return sseResponse<FlashcardStreamEvent>(
    c.req.raw.signal,
    (code) => ({ type: 'error', code }),
    (emit, signal) => streamFlashcardDeck(input, emit, signal, user),
  )
})
