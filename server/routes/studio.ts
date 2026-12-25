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
import { parseProtectedJson, replyWith } from '../http/route-kit.ts'
import { sseResponse } from '../http/sse.ts'

export const studio = new Hono()

function logArtifactRequest(
  tool: 'generate' | 'revise' | 'repair',
  input: StudioArtifactStreamInput,
): void {
  console.info(
    `[studio] request tool=${tool} kind=${input.kind} tier=${input.tier} persona=${input.persona.id} model=${input.model} device=${input.device.formFactor}`,
  )
}

studio.post('/generate', async (c) => {
  const parsed = await parseProtectedJson(c, StudioRequestSchema, {
    maxBytes: LIMITS.requestMaxBytes,
    rateLimit: 'studio',
  })
  if (!parsed.ok) return replyWith(c, parsed.response)
  const input: StudioArtifactStreamInput = parsed.data
  logArtifactRequest('generate', input)
  return replyWith(
    c,
    sseResponse<StudioStreamEvent>(
      c.req.raw.signal,
      (code) => ({ type: 'error', code }),
      (emit, signal) => streamStudioArtifact(input, emit, signal, parsed.user),
    ),
  )
})

studio.post('/revise', async (c) => {
  const parsed = await parseProtectedJson(c, StudioReviseRequestSchema, {
    maxBytes: LIMITS.requestMaxBytes,
    rateLimit: 'studio',
  })
  if (!parsed.ok) return replyWith(c, parsed.response)
  const input: StudioArtifactReviseInput = parsed.data
  logArtifactRequest('revise', input)
  return replyWith(
    c,
    sseResponse<StudioStreamEvent>(
      c.req.raw.signal,
      (code) => ({ type: 'error', code }),
      (emit, signal) => streamReviseStudioArtifact(input, emit, signal, parsed.user),
    ),
  )
})

studio.post('/repair', async (c) => {
  const parsed = await parseProtectedJson(c, StudioRepairRequestSchema, {
    maxBytes: LIMITS.requestMaxBytes,
    rateLimit: 'studio',
  })
  if (!parsed.ok) return replyWith(c, parsed.response)
  const input: StudioArtifactRepairInput = parsed.data
  logArtifactRequest('repair', input)
  return replyWith(
    c,
    sseResponse<StudioStreamEvent>(
      c.req.raw.signal,
      (code) => ({ type: 'error', code }),
      (emit, signal) => streamRepairStudioArtifact(input, emit, signal, parsed.user),
    ),
  )
})

studio.post('/flashcards', async (c) => {
  const parsed = await parseProtectedJson(c, FlashcardRequestSchema, {
    maxBytes: LIMITS.requestMaxBytes,
    rateLimit: 'flashcards',
  })
  if (!parsed.ok) return replyWith(c, parsed.response)
  const input: FlashcardGenerateRequestBody = parsed.data
  // Safe metadata only, never prompt, transcript, soul or study material.
  console.info(
    `[flashcards] request tier=${input.tier} persona=${input.persona.id} model=${input.model}`,
  )
  return replyWith(
    c,
    sseResponse<FlashcardStreamEvent>(
      c.req.raw.signal,
      (code) => ({ type: 'error', code }),
      (emit, signal) => streamFlashcardDeck(input, emit, signal, parsed.user),
    ),
  )
})
