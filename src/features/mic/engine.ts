// src/features/mic/engine.ts, background Phonon-2 engine bridge:
// - Cache Storage model download with byte/rate progress (non-blocking stream)
// - RPC to /phonon/phonon-worker.js (boot, load, backend auto-select, live)
// - GPU (WebGPU/WebGL) preference with CPU fallback and a cached device decision
import { copy } from '@/copy'
import { MicError } from './errors'
import {
  MIC_BACKEND_STORAGE_KEY,
  MIC_MODEL_APPROX_BYTES,
  MIC_MODEL_CACHE,
  MIC_MODEL_URL,
  PHONON_WORKER_URL,
  isMicBackend,
} from './model'
import type { MicBackend } from './model'
import { initialMicState, useMic } from './micStore'

type ProgressEvent = { event: 'progress'; stage: string; done: number; total: number }
export type LiveEvent = {
  event: 'live'
  done?: boolean
  partial?: string | null
  finals?: string[]
  segment_s?: number
  decode_ms?: number
}
type ErrorEvent = { event: 'error'; error: string }
export type MicWorkerEvent = ProgressEvent | LiveEvent | ErrorEvent

type Pending = {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
}

type SpecsResult = { fingerprint: string; build: string; specs: unknown }
type AutoResult = { choice: MicBackend; fingerprint: string; reason: string }

let worker: Worker | null = null
let nextId = 1
const pending = new Map<number, Pending>()
let eventListener: ((event: MicWorkerEvent) => void) | null = null
let activeDownload: AbortController | null = null
let engineGeneration = 0
let preparePromise: Promise<void> | null = null

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function setWorkerEventListener(
  listener: ((event: MicWorkerEvent) => void) | null,
): void {
  eventListener = listener
}

function rejectPending(error: Error): void {
  for (const item of pending.values()) item.reject(error)
  pending.clear()
}

function disposeWorker(error?: Error): void {
  if (worker) {
    worker.onmessage = null
    worker.onerror = null
    worker.terminate()
    worker = null
  }
  if (error) rejectPending(error)
}

function getWorker(): Worker {
  if (worker) return worker
  const next = new Worker(PHONON_WORKER_URL, { type: 'module' })
  next.onmessage = (event: MessageEvent<unknown>) => {
    const message = event.data
    if (!isRecord(message)) return
    if (message.event === 'progress') {
      const done = typeof message.done === 'number' ? message.done : 0
      const total = typeof message.total === 'number' ? message.total : 0
      if (useMic.getState().engineStatus === 'loading') {
        useMic.setState({
          progress: total > 0 ? Math.max(0, Math.min(1, done / total)) : null,
        })
      }
      return
    }
    if (message.event === 'live') {
      eventListener?.(message as unknown as LiveEvent)
      return
    }
    if (message.event === 'error') {
      const error = typeof message.error === 'string' ? message.error : 'worker error'
      eventListener?.({ event: 'error', error })
      return
    }
    const id = typeof message.id === 'number' ? message.id : -1
    const item = pending.get(id)
    if (!item) return
    pending.delete(id)
    if (message.ok === true) item.resolve(message.result)
    else {
      item.reject(
        new Error(typeof message.error === 'string' ? message.error : 'worker error'),
      )
    }
  }
  next.onerror = () => {
    console.error('[mic] worker failed')
    const error = new MicError('engine', copy.mic.errors.engine)
    disposeWorker(error)
    eventListener?.({ event: 'error', error: error.message })
  }
  worker = next
  return next
}

export function rpc<T>(
  cmd: string,
  args: Record<string, unknown> = {},
  transfer: Transferable[] = [],
): Promise<T> {
  const target = getWorker()
  const id = nextId
  nextId += 1
  return new Promise<T>((resolve, reject) => {
    pending.set(id, {
      resolve: (value) => resolve(value as T),
      reject,
    })
    try {
      target.postMessage({ id, cmd, ...args }, transfer)
    } catch (error) {
      pending.delete(id)
      reject(error instanceof Error ? error : new Error('worker post failed'))
    }
  })
}

async function openModelCache(): Promise<Cache | null> {
  if (typeof caches === 'undefined') return null
  try {
    return await caches.open(MIC_MODEL_CACHE)
  } catch {
    return null
  }
}

export async function refreshModelCacheState(): Promise<boolean> {
  const cache = await openModelCache()
  let cached = false
  if (cache) {
    try {
      cached = Boolean(await cache.match(MIC_MODEL_URL))
    } catch {
      cached = false
    }
  }
  useMic.setState({ cached })
  return cached
}

async function readModelBytes(): Promise<{ bytes: ArrayBuffer; cached: boolean }> {
  const cache = await openModelCache()
  if (cache) {
    let hit: Response | undefined
    try {
      hit = await cache.match(MIC_MODEL_URL)
    } catch {
      hit = undefined
    }
    if (hit) {
      useMic.setState({
        engineStatus: 'loading',
        stage: 'cache',
        progress: null,
        downloadedBytes: 0,
        totalBytes: MIC_MODEL_APPROX_BYTES,
        rateBytesPerSec: 0,
        error: null,
      })
      try {
        return { bytes: await hit.arrayBuffer(), cached: true }
      } catch {
        // Fall through and download again if the cached response is unreadable.
      }
    }
  }

  const controller = new AbortController()
  activeDownload = controller
  useMic.setState({
    engineStatus: 'downloading',
    stage: 'download',
    progress: 0,
    downloadedBytes: 0,
    totalBytes: MIC_MODEL_APPROX_BYTES,
    rateBytesPerSec: 0,
    error: null,
  })
  try {
    const response = await fetch(MIC_MODEL_URL, { mode: 'cors', signal: controller.signal })
    if (!response.ok || !response.body) {
      throw new MicError('download', copy.mic.errors.download)
    }
    const total = Number(response.headers.get('content-length')) || MIC_MODEL_APPROX_BYTES
    useMic.setState({ totalBytes: total })
    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let received = 0
    const startedAt = performance.now()
    let lastPublishAt = 0
    const publish = () => {
      const now = performance.now()
      if (now - lastPublishAt < 100) return
      lastPublishAt = now
      const elapsed = Math.max(0.001, (now - startedAt) / 1000)
      useMic.setState({
        downloadedBytes: received,
        totalBytes: total,
        progress: Math.min(1, received / total),
        rateBytesPerSec: received / elapsed,
      })
    }
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (value && value.length > 0) {
        chunks.push(value)
        received += value.length
        publish()
      }
    }
    const elapsed = Math.max(0.001, (performance.now() - startedAt) / 1000)
    useMic.setState({
      downloadedBytes: received,
      totalBytes: total,
      progress: 1,
      rateBytesPerSec: received / elapsed,
    })
    const bytes = new Uint8Array(received)
    let offset = 0
    for (const chunk of chunks) {
      bytes.set(chunk, offset)
      offset += chunk.length
    }
    let cached = false
    if (cache) {
      try {
        await cache.put(
          MIC_MODEL_URL,
          new Response(bytes.slice(0), {
            headers: { 'content-type': 'application/octet-stream' },
          }),
        )
        cached = true
      } catch {
        // Cache quota/private mode: still load from memory this session.
        cached = false
      }
    }
    useMic.setState({ cached })
    return { bytes: bytes.buffer, cached }
  } catch (error) {
    if (error instanceof MicError) throw error
    const aborted =
      (error instanceof DOMException && error.name === 'AbortError') ||
      (error instanceof Error && error.name === 'AbortError')
    if (aborted) throw new MicError('cancelled', copy.mic.errors.cancelled)
    throw new MicError('download', copy.mic.errors.download)
  } finally {
    if (activeDownload === controller) activeDownload = null
  }
}

function readStoredBackend(): { fingerprint: string; choice: MicBackend } | null {
  try {
    const raw = localStorage.getItem(MIC_BACKEND_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) return null
    const { fingerprint, choice } = parsed
    if (typeof fingerprint === 'string' && isMicBackend(choice)) {
      return { fingerprint, choice }
    }
  } catch {
    // Storage blocked: rerun auto-selection.
  }
  return null
}

function writeStoredBackend(fingerprint: string, choice: MicBackend): void {
  try {
    localStorage.setItem(MIC_BACKEND_STORAGE_KEY, JSON.stringify({ fingerprint, choice }))
  } catch {
    // Backend choice caching is best-effort.
  }
}

async function chooseBackend(): Promise<MicBackend> {
  const specs = await rpc<SpecsResult>('specs')
  const stored = readStoredBackend()
  if (stored && stored.fingerprint === specs.fingerprint) {
    try {
      await rpc('backend', { name: stored.choice })
      return stored.choice
    } catch {
      // GPU vanished or build changed; time the candidates again.
    }
  }
  try {
    const auto = await rpc<AutoResult>('auto')
    const choice = isMicBackend(auto.choice) ? auto.choice : 'cpu'
    writeStoredBackend(auto.fingerprint || specs.fingerprint, choice)
    return choice
  } catch {
    try {
      await rpc('backend', { name: 'cpu' })
    } catch {
      throw new MicError('engine', copy.mic.errors.engine)
    }
    writeStoredBackend(specs.fingerprint, 'cpu')
    return 'cpu'
  }
}

/**
 * Download (or read from cache), unpack and warm up the engine in the worker.
 * Resolves once a backend (WebGPU/WebGL/CPU) is ready for live dictation.
 */
export function ensureEngine(): Promise<void> {
  const state = useMic.getState()
  if (state.engineStatus === 'ready') return Promise.resolve()
  if (preparePromise) return preparePromise

  const generation = engineGeneration
  const promise = (async () => {
    try {
      useMic.setState({ error: null })
      const { bytes } = await readModelBytes()
      if (generation !== engineGeneration) {
        throw new MicError('cancelled', copy.mic.errors.cancelled)
      }
      useMic.setState({
        engineStatus: 'loading',
        stage: 'unpack',
        progress: 0,
        error: null,
      })
      getWorker()
      await rpc('boot')
      await rpc('load', { bytes }, [bytes])
      if (generation !== engineGeneration) {
        throw new MicError('cancelled', copy.mic.errors.cancelled)
      }
      useMic.setState({ engineStatus: 'warming', stage: 'warmup', progress: null })
      const backend = await chooseBackend()
      if (generation !== engineGeneration) {
        throw new MicError('cancelled', copy.mic.errors.cancelled)
      }
      const cached = await refreshModelCacheState()
      useMic.setState({
        engineStatus: 'ready',
        stage: 'ready',
        progress: null,
        backend,
        cached,
        error: null,
      })
    } catch (error) {
      if (generation !== engineGeneration) {
        throw error instanceof MicError
          ? error
          : new MicError('cancelled', copy.mic.errors.cancelled)
      }
      const micError =
        error instanceof MicError
          ? error
          : new MicError('engine', copy.mic.errors.engine)
      if (micError.code === 'cancelled') {
        useMic.setState({
          ...initialMicState,
          cached: useMic.getState().cached ?? false,
        })
      } else {
        disposeWorker()
        useMic.setState({
          engineStatus: 'idle',
          stage: 'idle',
          progress: null,
          downloadedBytes: 0,
          totalBytes: 0,
          rateBytesPerSec: 0,
          backend: null,
          error: micError.message,
        })
      }
      throw micError
    }
  })()
  preparePromise = promise
  promise.then(
    () => {
      if (preparePromise === promise) preparePromise = null
    },
    () => {
      if (preparePromise === promise) preparePromise = null
    },
  )
  return promise
}

export function cancelModelDownload(): void {
  activeDownload?.abort()
}

/** Free worker/WASM/GPU memory; keeps the cached download on disk. */
export function unloadEngine(): void {
  engineGeneration += 1
  activeDownload?.abort()
  activeDownload = null
  preparePromise = null
  disposeWorker(new Error('engine unloaded'))
  useMic.setState({
    ...initialMicState,
    cached: useMic.getState().cached,
  })
}

/** Unload the worker and delete the cached model from Cache Storage. */
export async function deleteModelCache(): Promise<void> {
  unloadEngine()
  try {
    if (typeof caches !== 'undefined') await caches.delete(MIC_MODEL_CACHE)
  } catch {
    throw new MicError('delete', copy.mic.errors.delete)
  }
  try {
    localStorage.removeItem(MIC_BACKEND_STORAGE_KEY)
  } catch {
    // ignore storage block
  }
  const cached = await refreshModelCacheState()
  if (cached) throw new MicError('delete', copy.mic.errors.delete)
  useMic.setState({ cached: false })
}
