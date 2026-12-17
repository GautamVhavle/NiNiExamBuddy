// server/routes/chat.ts, POST /api/chat boundary: byte cap → JSON → zod → streaming chat.
import { Hono } from 'hono'
import { LIMITS } from '../../shared/limits.ts'
import { ChatRequestSchema } from '../../shared/schemas.ts'
import type { ChatRequestBody } from '../../shared/types.ts'
import { streamChat } from '../ai/chat-stream.ts'
import { requireUser } from '../auth.ts'
import { hasImageInLastTwoUserMessages } from '../ai/context.ts'
import { readJsonBody } from '../http/body.ts'
import { ApiError } from '../http/errors.ts'
import { guardModelRequest } from '../http/guard.ts'

export const chat = new Hono()

chat.post('/', async (c) => {
  const blocked = guardModelRequest(c.req.raw)
  if (blocked) return blocked
  const user = await requireUser(c.req.raw)

  const parsed = await readJsonBody(c.req.raw, LIMITS.requestMaxBytes)

  const result = ChatRequestSchema.safeParse(parsed)
  if (!result.success) throw new ApiError('BAD_REQUEST')

  const input: ChatRequestBody = result.data
  const hasImages = hasImageInLastTwoUserMessages(input.messages)
  // Safe metadata only, never message text, attachments, soul, memory or secrets.
  console.info(`[chat] request tier=${input.tier} persona=${input.persona.id} images=${hasImages}`)

  return streamChat(input, c.req.raw.signal, user)
})
