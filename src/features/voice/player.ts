// src/features/voice/player.ts, one shared audio player for character voices:
// reply TTS (POST /api/voice, cached by voice + text) and bundled static
// samples. Only one clip plays at a time; switching or stopping aborts the
// in-flight request and revokes the audio URL.
import { create } from 'zustand'
import type { VoiceId } from '@shared/voices'
import { copy } from '@/copy'
import { requestVoice, toApiError } from '@/lib/api'
import { showToast } from '@/lib/toast'
import { getCachedVoiceClip, putCachedVoiceClip, voiceCacheKey } from './cache'
import { replyToSpeech } from './speech-text'

export type VoicePlayerStatus = 'idle' | 'loading' | 'playing' | 'ready'

export type VoicePlayerState = {
  /** Active clip key (`reply:<id>`, `sample:<personaId>`, `preset:<voiceId>`). */
  key: string | null
  status: VoicePlayerStatus
  voiceId: VoiceId | null
  toggleReply: (input: { key: string; text: string; voiceId: VoiceId }) => void
  toggleSample: (input: { key: string; src: string }) => void
  stop: () => void
}

type LoadedSource = { source: string; objectUrl: boolean }

let currentAudio: HTMLAudioElement | null = null
let currentObjectUrl: string | null = null
let currentAbort: AbortController | null = null
let playToken = 0

function cleanupCurrent(stopAudio: boolean): void {
  playToken += 1
  currentAbort?.abort()
  currentAbort = null
  if (currentAudio) {
    currentAudio.onended = null
    currentAudio.onerror = null
    if (stopAudio) currentAudio.pause()
    currentAudio = null
  }
  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl)
    currentObjectUrl = null
  }
}

function resetState(): void {
  useVoicePlayer.setState({ key: null, status: 'idle', voiceId: null })
}

function discardCurrent(): void {
  cleanupCurrent(true)
  resetState()
}

function resumeCurrent(): void {
  const { key, voiceId } = useVoicePlayer.getState()
  if (!currentAudio || key === null) return
  const token = playToken
  useVoicePlayer.setState({ status: 'playing' })
  void currentAudio.play().catch((error: unknown) => {
    if (token !== playToken) return
    if (error instanceof Error && error.name === 'NotAllowedError') {
      useVoicePlayer.setState({ key, status: 'ready', voiceId })
      showToast(copy.voice.errors.blocked)
      return
    }
    showToast(copy.voice.errors.generic)
    discardCurrent()
  })
}

function handlePlayFailure(
  token: number,
  key: string,
  voiceId: VoiceId | null,
  error: unknown,
): void {
  if (token !== playToken) return
  if (error instanceof Error && error.name === 'NotAllowedError') {
    useVoicePlayer.setState({ key, status: 'ready', voiceId })
    showToast(copy.voice.errors.blocked)
    return
  }
  if (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  ) {
    discardCurrent()
    return
  }
  showToast(copy.voice.errors.generic)
  discardCurrent()
}

/**
 * Static bundled samples must call `audio.play()` synchronously inside the
 * click handler so Safari/iOS keeps the user gesture. No loader await here.
 */
function startStaticSample(key: string, src: string): void {
  cleanupCurrent(true)
  const token = playToken
  useVoicePlayer.setState({ key, status: 'playing', voiceId: null })
  const audio = new Audio()
  currentAudio = audio
  audio.preload = 'auto'
  audio.src = src
  audio.onended = () => {
    if (token !== playToken) return
    cleanupCurrent(false)
    resetState()
  }
  audio.onerror = () => {
    if (token !== playToken) return
    showToast(copy.voice.errors.generic)
    cleanupCurrent(false)
    resetState()
  }
  try {
    const playPromise = audio.play()
    if (playPromise !== undefined) {
      void playPromise.catch((error: unknown) => {
        handlePlayFailure(token, key, null, error)
      })
    }
  } catch (error) {
    handlePlayFailure(token, key, null, error)
  }
}

async function startPlayback(
  key: string,
  voiceId: VoiceId | null,
  loader: (signal: AbortSignal) => Promise<LoadedSource>,
): Promise<void> {
  cleanupCurrent(true)
  const token = playToken
  const controller = new AbortController()
  currentAbort = controller
  useVoicePlayer.setState({ key, status: 'loading', voiceId })

  try {
    const loaded = await loader(controller.signal)
    if (token !== playToken) {
      if (loaded.objectUrl) URL.revokeObjectURL(loaded.source)
      return
    }
    if (loaded.objectUrl) currentObjectUrl = loaded.source

    const audio = new Audio()
    currentAudio = audio
    audio.preload = 'auto'
    audio.src = loaded.source
    audio.onended = () => {
      if (token !== playToken) return
      cleanupCurrent(false)
      resetState()
    }
    audio.onerror = () => {
      if (token !== playToken) return
      showToast(copy.voice.errors.generic)
      cleanupCurrent(false)
      resetState()
    }

    useVoicePlayer.setState({ key, status: 'playing', voiceId })
    try {
      await audio.play()
    } catch (error) {
      if (token !== playToken) return
      if (error instanceof Error && error.name === 'NotAllowedError') {
        // Autoplay blocked: keep the loaded clip so the next tap starts it.
        useVoicePlayer.setState({ key, status: 'ready', voiceId })
        showToast(copy.voice.errors.blocked)
        return
      }
      throw error
    }
  } catch (error) {
    if (token !== playToken) return
    if (error instanceof DOMException && error.name === 'AbortError') {
      discardCurrent()
      return
    }
    if (error instanceof Error && error.name === 'AbortError') {
      discardCurrent()
      return
    }
    if (error instanceof Error && error.name === 'NotAllowedError') {
      useVoicePlayer.setState({ key, status: 'ready', voiceId })
      showToast(copy.voice.errors.blocked)
      return
    }
    const apiError = toApiError(error)
    showToast(apiError.message || copy.voice.errors.generic)
    discardCurrent()
  }
}

export const useVoicePlayer = create<VoicePlayerState>((set, get) => ({
  key: null,
  status: 'idle',
  voiceId: null,

  toggleReply: ({ key, text, voiceId }) => {
    const state = get()
    if (state.key === key && state.status !== 'idle') {
      if (state.status === 'ready') {
        resumeCurrent()
        return
      }
      discardCurrent()
      return
    }

    const speech = replyToSpeech(text)
    if (!speech.text) {
      showToast(copy.voice.empty)
      return
    }
    if (speech.truncated) showToast(copy.voice.truncated)

    const cacheKey = voiceCacheKey(voiceId, speech.text)
    void startPlayback(key, voiceId, async (signal) => {
      const cached = await getCachedVoiceClip(cacheKey)
      if (cached) {
        return { source: URL.createObjectURL(cached), objectUrl: true }
      }
      const blob = await requestVoice({ text: speech.text, voiceId }, signal)
      void putCachedVoiceClip(cacheKey, blob)
      return { source: URL.createObjectURL(blob), objectUrl: true }
    })
  },

  toggleSample: ({ key, src }) => {
    const state = get()
    if (state.key === key && state.status !== 'idle') {
      if (state.status === 'ready') {
        resumeCurrent()
        return
      }
      discardCurrent()
      return
    }
    startStaticSample(key, src)
  },

  stop: () => {
    cleanupCurrent(true)
    set({ key: null, status: 'idle', voiceId: null })
  },
}))
