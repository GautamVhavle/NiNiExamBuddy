// src/features/mic/model.ts, on-device Phonon-2 speech-to-text configuration.
// The model is fetched once from Hugging Face into Cache Storage and runs in a
// module worker (WASM on CPU, or WebGPU/WebGL on the device GPU).
export const MIC_MODEL_NAME = 'Phonon-2'
export const MIC_MODEL_URL =
  'https://huggingface.co/FermionResearch/Phonon-2/resolve/main/phonon-2.bps.tar.zst'
export const MIC_MODEL_CACHE = 'nini-phonon-2-model-v1'
export const MIC_MODEL_APPROX_BYTES = 163_515_201
export const MIC_MODEL_SIZE_LABEL = '163 MB'
export const MIC_DOWNLOAD_CONCURRENCY = 6
export const MIC_DOWNLOAD_PART_BYTES = 8 * 1024 * 1024
export const MIC_BACKEND_STORAGE_KEY = 'nini:phonon-backend:v1'

export const PHONON_WORKER_URL = '/phonon/phonon-worker.js'
export const PHONON_WORKLET_URL = '/phonon/mic-worklet.js'

export type MicBackend = 'webgpu' | 'webgl' | 'cpu'

export const MIC_BACKEND_LABELS: Record<MicBackend, string> = {
  webgpu: 'WebGPU',
  webgl: 'WebGL',
  cpu: 'CPU',
}

export function isMicBackend(value: unknown): value is MicBackend {
  return value === 'webgpu' || value === 'webgl' || value === 'cpu'
}

/** True when this browser exposes the secure-context mic + AudioWorklet APIs. */
export function isMicHardwareSupported(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  return (
    window.isSecureContext === true &&
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    typeof AudioContext !== 'undefined' &&
    typeof AudioWorkletNode !== 'undefined' &&
    typeof MessageChannel !== 'undefined'
  )
}

/** Compact bytes label for progress tooltips (163.5 MB for the full model). */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB'
  const mb = bytes / 1_000_000
  if (mb >= 100) return `${mb.toFixed(1)} MB`
  if (mb >= 10) return `${mb.toFixed(0)} MB`
  return `${mb.toFixed(1)} MB`
}

export function formatRate(bytesPerSecond: number): string {
  if (!Number.isFinite(bytesPerSecond) || bytesPerSecond <= 0) return '0 KB/s'
  if (bytesPerSecond < 100_000) {
    return `${Math.max(0, Math.round(bytesPerSecond / 1000))} KB/s`
  }
  return `${formatBytes(bytesPerSecond)}/s`
}
