// src/features/mic/micStore.ts, reactive state for local speech input:
// background model download/unpack/GPU warmup progress plus the live dictation
// session. Engine state survives composer remounts; the worker stays warm.
import { create } from 'zustand'
import type { MicBackend } from './model'

export type MicEngineStatus = 'idle' | 'downloading' | 'loading' | 'warming' | 'ready'
export type MicStatus = 'idle' | 'starting' | 'listening' | 'stopping'
export type MicStage = 'idle' | 'download' | 'cache' | 'unpack' | 'warmup' | 'ready'

export type MicState = {
  engineStatus: MicEngineStatus
  stage: MicStage
  /** 0..1 while downloading/unpacking; null when indeterminate. */
  progress: number | null
  downloadedBytes: number
  totalBytes: number
  rateBytesPerSec: number
  backend: MicBackend | null
  /** null = not checked yet, false = not in browser cache, true = cached. */
  cached: boolean | null
  micStatus: MicStatus
  finals: string[]
  partial: string
  /** Smoothed microphone input level (0..1) for the listening waveform. */
  level: number
  error: string | null
}

export const initialMicState: MicState = {
  engineStatus: 'idle',
  stage: 'idle',
  progress: null,
  downloadedBytes: 0,
  totalBytes: 0,
  rateBytesPerSec: 0,
  backend: null,
  cached: null,
  micStatus: 'idle',
  finals: [],
  partial: '',
  level: 0,
  error: null,
}

export const useMic = create<MicState>(() => ({ ...initialMicState }))
