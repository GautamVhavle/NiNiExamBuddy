// src/features/shell/ThreadRenameInput.tsx, inline chat-title editor shared by
// sidebar rows and the /chats page. Enter/blur saves, Escape cancels.
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Input } from '@/components/ui/input'
import { copy } from '@/copy'
import { cn } from 'cn'
import { updateThread } from '@/lib/repos/threads'

export const TITLE_MAX = 80

export type ThreadRenameInputProps = {
  threadId: string
  initialTitle: string
  /** Called when editing ends, after any save has been kicked off. */
  onDone: () => void
  className?: string
}

export function ThreadRenameInput({
  threadId,
  initialTitle,
  onDone,
  className,
}: ThreadRenameInputProps) {
  const [draft, setDraft] = useState(initialTitle)
  const inputRef = useRef<HTMLInputElement>(null)
  const finishedRef = useRef(false)
  const startedAt = useRef(0)

  useEffect(() => {
    startedAt.current = Date.now()
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])

  const finish = (save: boolean) => {
    if (finishedRef.current) return
    finishedRef.current = true
    if (save) {
      const next = draft.trim().slice(0, TITLE_MAX)
      if (next && next !== initialTitle) {
        void updateThread(threadId, { title: next, titleStatus: 'manual' })
      }
    }
    onDone()
  }

  const handleBlur = () => {
    if (finishedRef.current) return
    // Closing the menu can restore focus for a beat; keep the editor open and refocus.
    if (Date.now() - startedAt.current < 250) {
      requestAnimationFrame(() => {
        if (!finishedRef.current) inputRef.current?.focus()
      })
      return
    }
    finish(true)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      finish(true)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      event.nativeEvent.stopPropagation()
      finish(false)
    }
  }

  return (
    <Input
      ref={inputRef}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onKeyDown={onKeyDown}
      onBlur={handleBlur}
      maxLength={TITLE_MAX}
      aria-label={copy.sidebar.thread.renameInputLabel}
      className={cn('h-11 min-w-0 flex-1 text-base md:text-sm', className)}
    />
  )
}
