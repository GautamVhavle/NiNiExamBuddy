// src/features/chat/use-copy-feedback.ts, clipboard copy with the existing
// 2 s tick window and no toast regression (Task 4.3).
import { useEffect, useState } from 'react'

const COPY_RESET_MS = 2000

export type CopyFeedback = {
  copied: boolean
  copy: (text: string) => void
}

export function useCopyFeedback(): CopyFeedback {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timeout = window.setTimeout(() => setCopied(false), COPY_RESET_MS)
    return () => window.clearTimeout(timeout)
  }, [copied])

  const copyText = (text: string) => {
    if (!text) return
    if (typeof navigator === 'undefined' || !navigator.clipboard) return
    void navigator.clipboard
      .writeText(text)
      .then(() => setCopied(true))
      .catch(() => {})
  }

  return { copied, copy: copyText }
}
