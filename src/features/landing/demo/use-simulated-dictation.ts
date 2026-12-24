// Deterministic, permission-free dictation simulation for the landing demos.
// It mirrors the real MicButton pill (same six symmetric bars + stop) and
// types a sample transcript into the caller's composer. No microphone access,
// no model download and no network happen on the marketing page.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useMotionPrefs } from '@/lib/motion'

export type SimulatedDictationOptions = {
  sample: string
  onTranscript: (text: string) => void
  /** Called right before the sample starts typing (e.g. clear existing draft). */
  onStart?: () => void
}

export function useSimulatedDictation({
  sample,
  onTranscript,
  onStart,
}: SimulatedDictationOptions) {
  const { reduced } = useMotionPrefs()
  const [listening, setListening] = useState(false)
  const [level, setLevel] = useState(0)
  const listeningRef = useRef(false)
  const textTimerRef = useRef<number | null>(null)
  const levelTimerRef = useRef<number | null>(null)
  const onTranscriptRef = useRef(onTranscript)
  const onStartRef = useRef(onStart)
  onTranscriptRef.current = onTranscript
  onStartRef.current = onStart

  const clearTimers = useCallback(() => {
    if (textTimerRef.current !== null) {
      window.clearInterval(textTimerRef.current)
      textTimerRef.current = null
    }
    if (levelTimerRef.current !== null) {
      window.clearInterval(levelTimerRef.current)
      levelTimerRef.current = null
    }
  }, [])

  const stop = useCallback(() => {
    if (!listeningRef.current) return
    listeningRef.current = false
    clearTimers()
    setListening(false)
    setLevel(0)
  }, [clearTimers])

  const start = useCallback(() => {
    if (listeningRef.current) return
    onStartRef.current?.()
    listeningRef.current = true
    setListening(true)
    setLevel(reduced ? 0.55 : 0.35)

    if (reduced) {
      onTranscriptRef.current(sample)
      return
    }

    onTranscriptRef.current('')
    let index = 0
    let tick = 0
    textTimerRef.current = window.setInterval(() => {
      index = Math.min(sample.length, index + 2)
      onTranscriptRef.current(sample.slice(0, index))
      if (index >= sample.length && textTimerRef.current !== null) {
        window.clearInterval(textTimerRef.current)
        textTimerRef.current = null
      }
    }, 52)
    levelTimerRef.current = window.setInterval(() => {
      tick += 1
      const speaking = index < sample.length
      const base = speaking ? 0.35 : 0.14
      const wave =
        Math.abs(Math.sin(tick * 0.52)) * (speaking ? 0.36 : 0.12) +
        Math.abs(Math.sin(tick * 0.93 + 1.1)) * (speaking ? 0.22 : 0.08)
      setLevel(Math.min(1, Math.max(0.08, base + wave)))
    }, 75)
  }, [reduced, sample])

  useEffect(() => {
    return () => {
      listeningRef.current = false
      clearTimers()
    }
  }, [clearTimers])

  return { listening, level, start, stop }
}
