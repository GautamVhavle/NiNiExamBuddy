import { ApiError } from './http/errors.ts'

const DEFAULT_OPENCODE_BASE_URL = 'https://opencode.ai/inference/go/openai/v1'
const DEFAULT_APP_VERSION = '0.1.0'

export type ServerEnv = {
  OPENCODE_API_KEY: string
  OPENCODE_BASE_URL: string
  APP_VERSION: string
}

/** Safe to call without a provider key, the health route uses this. */
export function getAppVersion(): string {
  return process.env.APP_VERSION?.trim() || DEFAULT_APP_VERSION
}

/**
 * Reads provider env lazily so a missing key never crashes module load.
 * Never log the returned values.
 */
export function getEnv(): ServerEnv {
  const apiKey = process.env.OPENCODE_API_KEY?.trim()

  if (!apiKey) {
    console.error('[env] OPENCODE_API_KEY is not set')
    throw new ApiError('INTERNAL')
  }

  return {
    OPENCODE_API_KEY: apiKey,
    OPENCODE_BASE_URL: process.env.OPENCODE_BASE_URL?.trim() || DEFAULT_OPENCODE_BASE_URL,
    APP_VERSION: getAppVersion(),
  }
}

export type ElevenLabsEnv = {
  ELEVENLABS_API_KEY: string
}

/**
 * ElevenLabs key for character voices. Lazy so chat keeps working when voice
 * is not configured; never log or return the key.
 */
export function getElevenLabsEnv(): ElevenLabsEnv {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim()
  if (!apiKey) {
    console.error('[env] ELEVENLABS_API_KEY is not set')
    throw new ApiError('UPSTREAM_ERROR', 'Awaaz ka setup abhi adhoora hai. Baad mein try kar.')
  }
  return { ELEVENLABS_API_KEY: apiKey }
}
