// src/lib/sse.ts, POST-to-SSE reader with stall detection and frame parsing.
// Used by Studio HTML artifacts and Flashcards; converts transport failures to
// safe `ApiError`s and forwards complete SSE frames only.
import { ApiError, parseApiError, toApiError } from '@/lib/api-error'
import { apiUrl } from '@/lib/api-base'
import { authFetch } from '@/features/auth/token'

/** Reads one SSE frame and returns its `data:` JSON payload, or null when empty/invalid. */
export function parseSseData(frame: string): unknown | null {
  const dataLines: string[] = []
  for (const line of frame.split('\n')) {
    if (line.startsWith(':')) continue
    if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart())
  }
  if (dataLines.length === 0) return null
  try {
    return JSON.parse(dataLines.join('\n'))
  } catch {
    return null
  }
}

// The studio routes send a `: ping` comment every 10 s, so this much silence means
// the connection died (mobile network switch, proxy cut) and would otherwise hang.
const SSE_STALL_MS = 45_000

async function readWithStall(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  stallMs: number,
  status: number,
): Promise<ReadableStreamReadResult<Uint8Array>> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const stall = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ApiError('UPSTREAM_TIMEOUT', status)), stallMs)
  })
  try {
    return await Promise.race([reader.read(), stall])
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

/**
 * POSTs a JSON body to an SSE route and hands each complete frame to
 * `onFrame`; resolves with the HTTP status once the stream ends.
 */
export async function streamSse(
  path: string,
  body: unknown,
  onFrame: (frame: string, status: number) => void,
  signal?: AbortSignal,
): Promise<number> {
  let response: Response
  try {
    response = await authFetch(apiUrl(path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify(body),
      signal,
    })
  } catch (error) {
    throw toApiError(error)
  }

  if (!response.ok) {
    let payload: unknown = null
    try {
      payload = await response.json()
    } catch {
      payload = null
    }
    throw parseApiError(payload, response.status)
  }
  if (!response.body) throw new ApiError('UPSTREAM_ERROR', response.status)

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { done, value } = await readWithStall(reader, SSE_STALL_MS, response.status)
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let boundary = buffer.indexOf('\n\n')
      while (boundary !== -1) {
        onFrame(buffer.slice(0, boundary), response.status)
        buffer = buffer.slice(boundary + 2)
        boundary = buffer.indexOf('\n\n')
      }
    }
    buffer += decoder.decode()
    if (buffer.trim().length > 0) onFrame(buffer, response.status)
  } catch (error) {
    void reader.cancel().catch(() => undefined)
    if (error instanceof ApiError) throw error
    throw toApiError(error)
  } finally {
    reader.releaseLock()
  }
  return response.status
}
