// src/features/mic/dictation.ts, microphone lifecycle for local dictation:
// lazy background engine prep, AudioWorklet capture at 16 kHz, streaming
// partial/final transcripts and clean stop/unload/delete helpers.
import { toast } from 'sonner'
import { copy } from '@/copy'
import {
  cancelModelDownload,
  deleteModelCache,
  ensureEngine,
  rpc,
  setWorkerEventListener,
  unloadEngine,
} from './engine'
import type { MicWorkerEvent } from './engine'
import { MicError } from './errors'
import { PHONON_WORKLET_URL, isMicHardwareSupported } from './model'
import { useMic } from './micStore'

let audioContext: AudioContext | null = null
let mediaStream: MediaStream | null = null
let sourceNode: MediaStreamAudioSourceNode | null = null
let workletNode: AudioWorkletNode | null = null
let sessionActive = false
let startToken = 0
let stopPromise: Promise<void> | null = null
let smoothedLevel = 0

function resetLevel(): void {
  smoothedLevel = 0
  if (useMic.getState().level !== 0) useMic.setState({ level: 0 })
}

function readRms(data: unknown): number | null {
  if (typeof data !== 'object' || data === null) return null
  const rms = (data as { rms?: unknown }).rms
  return typeof rms === 'number' && Number.isFinite(rms) ? rms : null
}

function handleWorkerEvent(event: MicWorkerEvent): void {
  if (event.event === 'live') {
    if (!sessionActive) return
    const state = useMic.getState()
    let finals = state.finals
    let partial = state.partial
    if (Array.isArray(event.finals) && event.finals.length > 0) {
      const additions = event.finals.filter(
        (item): item is string => typeof item === 'string' && item.trim().length > 0,
      )
      if (additions.length > 0) {
        finals = [...finals, ...additions]
        partial = ''
      }
    }
    if (typeof event.partial === 'string' && event.partial.length > 0) {
      partial = event.partial
    }
    if (event.done === true) partial = ''
    if (finals !== state.finals || partial !== state.partial) {
      useMic.setState({ finals, partial })
    }
    return
  }
  if (event.event === 'error') {
    if (sessionActive) {
      toast.error(copy.mic.errors.mic)
      void stopListening()
    }
  }
}

setWorkerEventListener(handleWorkerEvent)

function handlePageHide(): void {
  void stopListening()
}

function handleVisibilityChange(): void {
  if (document.visibilityState === 'hidden') void stopListening()
}

function removeLifecycleListeners(): void {
  if (typeof window !== 'undefined') window.removeEventListener('pagehide', handlePageHide)
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange)
  }
}

function addLifecycleListeners(): void {
  removeLifecycleListeners()
  window.addEventListener('pagehide', handlePageHide)
  document.addEventListener('visibilitychange', handleVisibilityChange)
}

/** Start the mic and stream live dictation events into the store. */
export async function startListening(): Promise<void> {
  const state = useMic.getState()
  if (state.micStatus !== 'idle') return
  if (state.engineStatus !== 'ready') {
    throw new MicError('engine', copy.mic.errors.engine)
  }
  if (!isMicHardwareSupported()) {
    throw new MicError('unsupported', copy.mic.errors.unsupported)
  }

  const token = startToken + 1
  startToken = token
  resetLevel()
  useMic.setState({
    micStatus: 'starting',
    finals: [],
    partial: '',
    level: 0,
    error: null,
  })

  let stream: MediaStream | null = null
  let ctx: AudioContext | null = null
  let source: MediaStreamAudioSourceNode | null = null
  let node: AudioWorkletNode | null = null
  let liveStarted = false

  const cancelled = (): boolean =>
    token !== startToken || useMic.getState().engineStatus !== 'ready'
  const cleanupLocal = (): void => {
    try {
      source?.disconnect()
      node?.disconnect()
    } catch {
      // already disconnected
    }
    stream?.getTracks().forEach((track) => track.stop())
    if (ctx) void ctx.close().catch(() => undefined)
  }

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: false,
        autoGainControl: true,
      },
    })
    if (cancelled()) {
      cleanupLocal()
      return
    }

    ctx = new AudioContext()
    if (ctx.state === 'suspended') {
      await Promise.race([
        ctx.resume().catch(() => undefined),
        new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
      ])
    }
    if (cancelled()) {
      cleanupLocal()
      return
    }
    if (ctx.state !== 'running') {
      cleanupLocal()
      if (token === startToken) useMic.setState({ micStatus: 'idle', partial: '' })
      throw new MicError('mic', copy.mic.errors.mic)
    }
    await ctx.audioWorklet.addModule(PHONON_WORKLET_URL)
    if (cancelled()) {
      cleanupLocal()
      return
    }

    source = ctx.createMediaStreamSource(stream)
    node = new AudioWorkletNode(ctx, 'mic-resampler', {
      numberOfInputs: 1,
      numberOfOutputs: 0,
      channelCount: 1,
      channelCountMode: 'explicit',
    })
    const channel = new MessageChannel()
    node.port.postMessage({ enginePort: channel.port1 }, [channel.port1])
    node.port.onmessage = (event: MessageEvent<unknown>) => {
      if (token !== startToken) return
      const rms = readRms(event.data)
      if (rms === null) return
      const raw = Math.min(1, Math.max(0, Math.sqrt(rms) * 2.6))
      smoothedLevel = smoothedLevel * 0.55 + raw * 0.45
      useMic.setState({ level: smoothedLevel })
    }
    sessionActive = true
    await rpc('liveStart', { port: channel.port2 }, [channel.port2])
    liveStarted = true
    if (cancelled()) {
      sessionActive = false
      await rpc('liveStop').catch(() => undefined)
      cleanupLocal()
      return
    }
    source.connect(node)
    audioContext = ctx
    mediaStream = stream
    sourceNode = source
    workletNode = node
    addLifecycleListeners()
    useMic.setState({ micStatus: 'listening' })
  } catch (error) {
    sessionActive = false
    resetLevel()
    if (liveStarted) await rpc('liveStop').catch(() => undefined)
    cleanupLocal()
    removeLifecycleListeners()
    if (token === startToken) useMic.setState({ micStatus: 'idle', partial: '', level: 0 })
    if (error instanceof MicError) throw error
    const name = error instanceof Error ? error.name : ''
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      throw new MicError('permission', copy.mic.errors.permissionDenied)
    }
    if (name === 'NotFoundError' || name === 'OverconstrainedError') {
      throw new MicError('nom', copy.mic.errors.noMic)
    }
    throw new MicError('mic', copy.mic.errors.mic)
  }
}

/** Stop capture, flush the last partial from the worker and keep the finals. */
export function stopListening(): Promise<void> {
  if (stopPromise) return stopPromise
  const state = useMic.getState()
  if (state.micStatus === 'idle') return Promise.resolve()

  stopPromise = (async () => {
    startToken += 1
    removeLifecycleListeners()
    if (useMic.getState().micStatus === 'starting') {
      resetLevel()
      useMic.setState({ micStatus: 'idle', partial: '', level: 0 })
      return
    }
    const wasLive = sessionActive
    if (useMic.getState().micStatus === 'listening') {
      useMic.setState({ micStatus: 'stopping' })
    }
    const stream = mediaStream
    const ctx = audioContext
    const source = sourceNode
    const node = workletNode
    mediaStream = null
    audioContext = null
    sourceNode = null
    workletNode = null
    if (node) node.port.onmessage = null
    resetLevel()
    try {
      source?.disconnect()
      node?.disconnect()
    } catch {
      // already disconnected
    }
    stream?.getTracks().forEach((track) => track.stop())
    if (ctx) await ctx.close().catch(() => undefined)
    if (wasLive) {
      try {
        await rpc('liveStop')
      } catch {
        // worker may already be gone
      }
    }
    sessionActive = false
    resetLevel()
    const current = useMic.getState()
    if (current.micStatus !== 'idle') {
      useMic.setState({ micStatus: 'idle', partial: '', level: 0 })
    } else if (current.partial || current.level !== 0) {
      useMic.setState({ partial: '', level: 0 })
    }
  })()

  void stopPromise.then(
    () => {
      stopPromise = null
    },
    () => {
      stopPromise = null
    },
  )
  return stopPromise
}

/** One-tap mic button action: download/load if needed, then listen or stop. */
export async function toggleMic(): Promise<void> {
  const state = useMic.getState()
  if (state.micStatus === 'listening' || state.micStatus === 'starting') {
    await stopListening()
    return
  }
  if (state.micStatus === 'stopping') return
  if (state.engineStatus === 'downloading') {
    cancelModelDownload()
    return
  }
  if (state.engineStatus === 'loading' || state.engineStatus === 'warming') return
  if (!isMicHardwareSupported()) {
    toast.error(copy.mic.errors.unsupported)
    return
  }

  try {
    if (state.engineStatus !== 'ready') await ensureEngine()
    if (useMic.getState().engineStatus !== 'ready') return
    await startListening()
  } catch (error) {
    if (error instanceof MicError && error.code === 'cancelled') {
      toast(copy.mic.errors.cancelled)
      return
    }
    toast.error(error instanceof MicError ? error.message : copy.mic.errors.mic)
  }
}

/** Settings: download (first time) or load from cache, without starting the mic. */
export async function downloadAndLoadMic(): Promise<boolean> {
  try {
    await ensureEngine()
    return true
  } catch (error) {
    if (error instanceof MicError && error.code === 'cancelled') {
      toast(copy.mic.errors.cancelled)
      return false
    }
    toast.error(error instanceof MicError ? error.message : copy.mic.errors.load)
    return false
  }
}

/** Settings: free worker/WASM/GPU memory, keeping the cached download. */
export async function unloadMic(): Promise<boolean> {
  try {
    await stopListening()
    unloadEngine()
    return true
  } catch {
    toast.error(copy.mic.errors.unload)
    return false
  }
}

/** Settings: unload and delete the cached model from the browser. */
export async function deleteDownloadedMicModel(): Promise<boolean> {
  try {
    await stopListening()
    await deleteModelCache()
    return true
  } catch (error) {
    toast.error(error instanceof MicError ? error.message : copy.mic.errors.delete)
    return false
  }
}
