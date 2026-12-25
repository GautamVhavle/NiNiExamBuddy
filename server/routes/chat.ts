// server/routes/chat.ts, POST /api/chat boundary: guard → auth → rate limit →
// bounded JSON → zod → streaming chat.
import { Hono } from 'hono'
import { LIMITS } from '../../shared/limits.ts'
import { ChatRequestSchema } from '../../shared/schemas.ts'
import type { ChatRequestBody } from '../../shared/types.ts'
import { streamChat } from '../ai/chat-stream.ts'
import { hasImageInLastTwoUserMessages } from '../ai/context.ts'
import { parseProtectedJson, replyWith } from '../http/route-kit.ts'

export const chat = new Hono()

chat.post('/', async (c) => {
  const parsed = await parseProtectedJson(c, ChatRequestSchema, {
    maxBytes: LIMITS.requestMaxBytes,
    rateLimit: 'chat',
  })
  if (!parsed.ok) return replyWith(c, parsed.response)

  const input: ChatRequestBody = parsed.data
  const hasImages = hasImageInLastTwoUserMessages(input.messages)
  // Safe metadata only, never message text, attachments, soul, memory or secrets.
  console.info(`[chat] request tier=${input.tier} persona=${input.persona.id} images=${hasImages}`)

  return replyWith(c, streamChat(input, c.req.raw.signal, parsed.user))
})
