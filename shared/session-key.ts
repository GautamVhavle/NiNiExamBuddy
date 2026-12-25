// shared/session-key.ts, provider cache-affinity key for one model call.
// Main chat turns share the thread key so the gateway can keep one warm KV
// cache for the append-only conversation prefix. Side-calls have a different
// system prompt and share no prefix with chat, so they get a purpose-scoped
// key instead of thrashing the chat session's cache.
/** Chat is the primary prefix; everything else gets its own per-purpose lane. */
export function sessionCacheKey(threadId: string, purpose: string): string {
  const base = threadId.trim()
  if (!base) return purpose === 'chat' ? 'chat' : `chat:${purpose}`
  return purpose === 'chat' ? base : `${base}:${purpose}`
}
