// server/http/body.ts — bounded request-body reading shared by POST routes.
import { ApiError } from './errors.ts'

const CONTENT_LENGTH_HEADER = 'content-length'

/**
 * Reads the request body with a hard byte cap. Rejects a declared oversized `content-length`
 * up front, and stops a chunked stream as soon as it crosses the cap (no unbounded buffering).
 */
export async function readBodyWithLimit(request: Request, maxBytes: number): Promise<string> {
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

/** Reads a JSON body under the byte cap; malformed JSON is a `BAD_REQUEST`. */
export async function readJsonBody(request: Request, maxBytes: number): Promise<unknown> {
  const rawBody = await readBodyWithLimit(request, maxBytes)
  try {
    return JSON.parse(rawBody)
  } catch {
    throw new ApiError('BAD_REQUEST')
  }
}
