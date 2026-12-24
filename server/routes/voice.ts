// server/routes/voice.ts, POST /api/voice: authenticated Hinglish character
// text-to-speech via ElevenLabs. Client sends a preset VoiceId + bounded text;
// only allowlisted presets from shared/voices.ts can reach the provider.
import { Hono } from 'hono'
import { LIMITS } from '../../shared/limits.ts'
import { VoiceRequestSchema } from '../../shared/schemas.ts'
import { VOICE_PRESETS } from '../../shared/voices.ts'
import { requireUser } from '../auth.ts'
import { getElevenLabsEnv } from '../env.ts'
import { readJsonBody } from '../http/body.ts'
import { ApiError } from '../http/errors.ts'
import { guardModelRequest } from '../http/guard.ts'

const ELEVENLABS_TTS_URL = 'https://api.elevenlabs.io/v1/text-to-speech'
const OUTPUT_FORMAT = 'mp3_44100_128'

const VOICE_SETUP_MESSAGE = 'Awaaz abhi available nahi hai. Baad mein try kar.'
const VOICE_BUSY_MESSAGE = 'Awaaz thodi busy hai. 1 minute mein phir try kar.'
const VOICE_TIMEOUT_MESSAGE = 'Awaaz aane mein zyada time laga. Phir se try kar.'
const VOICE_FAILED_MESSAGE = 'Awaaz abhi nahi aa payi. Phir se try kar.'

export const voice = new Hono()

voice.post('/', async (c) => {
  const blocked = guardModelRequest(c.req.raw)
  if (blocked) return blocked
  await requireUser(c.req.raw)

  const parsed = await readJsonBody(c.req.raw, LIMITS.voice.requestMaxBytes)
  const result = VoiceRequestSchema.safeParse(parsed)
  if (!result.success) throw new ApiError('BAD_REQUEST')

  const { text, voiceId } = result.data
  const preset = VOICE_PRESETS[voiceId]
  const env = getElevenLabsEnv()

  // Safe metadata only: never log reply text, user identity or the key.
  console.info(`[voice] request preset=${voiceId} chars=${text.length}`)

  const controller = new AbortController()
  const clientSignal = c.req.raw.signal
  const onClientAbort = () => controller.abort()
  if (clientSignal.aborted) controller.abort()
  else clientSignal.addEventListener('abort', onClientAbort, { once: true })

  // Timeout only guards time-to-first-byte; once audio streams, the client
  // abort signal (and stream cancel) owns cancellation.
  const timeout = setTimeout(() => controller.abort(), LIMITS.voice.timeoutMs)
  let response: Response
  try {
    response = await fetch(
      `${ELEVENLABS_TTS_URL}/${encodeURIComponent(preset.elevenVoiceId)}?output_format=${OUTPUT_FORMAT}`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': env.ELEVENLABS_API_KEY,
          'content-type': 'application/json',
          accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text,
          model_id: preset.modelId,
          voice_settings: preset.voiceSettings,
        }),
        signal: controller.signal,
      },
    )
  } catch (error) {
    clearTimeout(timeout)
    clientSignal.removeEventListener('abort', onClientAbort)
    if (clientSignal.aborted) return new Response(null, { status: 499 })
    const name = error instanceof Error ? error.name : 'Error'
    console.error(`[voice] upstream failed preset=${voiceId} chars=${text.length} error=${name}`)
    if (controller.signal.aborted) throw new ApiError('UPSTREAM_TIMEOUT', VOICE_TIMEOUT_MESSAGE)
    throw new ApiError('UPSTREAM_ERROR', VOICE_FAILED_MESSAGE)
  }
  clearTimeout(timeout)

  if (!response.ok || !response.body) {
    clientSignal.removeEventListener('abort', onClientAbort)
    const status = response.status
    await response.body?.cancel().catch(() => undefined)
    console.error(`[voice] upstream status=${status} preset=${voiceId} chars=${text.length}`)
    if (status === 429) throw new ApiError('RATE_LIMITED', VOICE_BUSY_MESSAGE)
    if (status === 401 || status === 402 || status === 403 || status === 404) {
      throw new ApiError('UPSTREAM_ERROR', VOICE_SETUP_MESSAGE)
    }
    if (status === 408 || status === 504) {
      throw new ApiError('UPSTREAM_TIMEOUT', VOICE_TIMEOUT_MESSAGE)
    }
    throw new ApiError('UPSTREAM_ERROR', VOICE_FAILED_MESSAGE)
  }

  const upstreamReader = response.body.getReader()
  let finished = false
  const cleanup = () => {
    if (finished) return
    finished = true
    clientSignal.removeEventListener('abort', onClientAbort)
  }

  const stream = new ReadableStream<Uint8Array>({
    async pull(streamController) {
      try {
        const { done, value } = await upstreamReader.read()
        if (done) {
          cleanup()
          streamController.close()
          return
        }
        streamController.enqueue(value)
      } catch (error) {
        cleanup()
        streamController.error(error)
      }
    },
    async cancel(reason) {
      cleanup()
      controller.abort()
      await upstreamReader.cancel(reason).catch(() => undefined)
    },
  })

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
})
