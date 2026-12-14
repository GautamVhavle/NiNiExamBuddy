// server/routes/chat.ts — POST /api/chat boundary: byte cap → JSON → zod → streaming chat.
import { Hono } from 'hono'
import { LIMITS } from '../../shared/limits.ts'
import { ChatRequestSchema } from '../../shared/schemas.ts'
import type { ChatRequestBody } from '../../shared/types.ts'
import { streamChat } from '../ai/chat-stream.ts'
import { hasImageInLastTwoUserMessages } from '../ai/context.ts'
import { ApiError } from '../http/errors.ts'

export const chat = new Hono()

const CONTENT_LENGTH_HEADER = 'content-length'

/**
 * Reads the request body with a hard byte cap. Rejects a declared oversized `content-length`
 * up front, and stops a chunked stream as soon as it crosses the cap (no unbounded buffering).
 */
async function readBodyWithLimit(request: Request, maxBytes: number): Promise<string> {
  const declared = request.headers.get(CONTENT_LENGTH_HEADER)
  if (declared !== null) {
    const declaredBytes = Number(declared)
    if (Number.isFinite(declaredBytes) && declaredBytes > maxBytes) {
      throw new ApiError('PAYLOAD_TOO_LARGE')
    }
  }

  const body = request.body
  if (!body) throw new ApiError('BAD_REQUEST')

  const reader = body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value || value.byteLength === 0) continue
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined)
        throw new ApiError('PAYLOAD_TOO_LARGE')
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }

  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder().decode(merged)
}

chat.post('/', async (c) => {
  const rawBody = await readBodyWithLimit(c.req.raw, LIMITS.requestMaxBytes)

  let parsed: unknown
  try {
    parsed = JSON.parse(rawBody)
  } catch {
    throw new ApiError('BAD_REQUEST')
  }

  const result = ChatRequestSchema.safeParse(parsed)
  if (!result.success) throw new ApiError('BAD_REQUEST')

  const input: ChatRequestBody = result.data
  const hasImages = hasImageInLastTwoUserMessages(input.messages)
  // Safe metadata only — never message text, attachments, soul, memory or secrets.
  console.info(`[chat] request tier=${input.tier} persona=${input.persona.id} images=${hasImages}`)

  return streamChat(input, c.req.raw.signal)
})
