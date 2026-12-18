import { DefaultChatTransport } from 'ai'
import type { ChatIntent, ChatRequestBody, NiniUIMessage } from '@shared/types'
import { buildChatRequest } from '@/features/chat/build-request'
import { authFetch } from '@/features/auth/token'
import { apiUrl } from '@/lib/api-base'

/**
 * Extra body passed through `sendMessage(message, { body: { intent, threadId? } })`.
 * AI SDK v7 merges `options.body` into the `body` received by
 * `prepareSendMessagesRequest`.
 */
type ChatSendBody = Record<string, unknown>

function readIntent(value: unknown): ChatIntent {
  if (value === 're-explain' || value === 'eli5' || value === 'example' || value === 'welcome') {
    return value
  }
  return 'chat'
}

function readThreadId(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.length > 0) return value
  return fallback
}

export type CreateChatTransportOptions = {
  /**
   * Called with every built request body before it is posted. ChatView uses it
   * to remember which soul memory ids were sent with the turn so `onFinish`
   * can store them in `metadata.memoryIds` (WorkTrace MemoryLine).
   */
  onRequestBuilt?: (body: ChatRequestBody) => void
}

/**
 * Chat transport: every request body is built by `buildChatRequest` (docs/ai-engineering §4)
 * and posted to `/api/chat`. `useChat` id is the thread id (the server uses it as
 * `x-opencode-session`).
 */
export function createChatTransport(
  options: CreateChatTransportOptions = {},
): DefaultChatTransport<NiniUIMessage> {
  return new DefaultChatTransport<NiniUIMessage>({
    api: apiUrl('/api/chat'),
    // Resolves a fresh bearer token per request and recovers a 401 session.
    fetch: authFetch,
    prepareSendMessagesRequest: async ({ id, messages, body }) => {
      const sendBody: ChatSendBody = body ?? {}
      const threadId = readThreadId(sendBody.threadId, id)
      const intent = readIntent(sendBody.intent)
      const requestBody = await buildChatRequest({ threadId, messages, intent })
      options.onRequestBuilt?.(requestBody)
      return { body: requestBody }
    },
  })
}
