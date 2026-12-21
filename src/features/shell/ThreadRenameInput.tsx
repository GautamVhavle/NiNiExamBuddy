// src/features/shell/ThreadRenameInput.tsx, inline chat-title editor shared by
// sidebar rows and the /chats page. Enter/blur saves, Escape cancels, and an
// empty title shows an inline error instead of closing silently.
import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { PencilIcon } from 'lucide-react'
import { cn } from 'cn'
import { Input } from '@/components/ui/input'
import { copy } from '@/copy'
import { updateThread } from '@/lib/repos/threads'

export const TITLE_MAX = 80

/** How the inline editor closed, so owners can restore focus only when it was not a blur. */
export type ThreadRenameOutcome = 'saved' | 'cancelled' | 'blurred'

export type ThreadRenameInputProps = {
  threadId: string
  initialTitle: string
  /** Called when editing ends, after any save has been kicked off. */
  onDone: (outcome: ThreadRenameOutcome) => void
  className?: string
}

export function ThreadRenameInput({
  threadId,
  initialTitle,
  onDone,
  className,
}: ThreadRenameInputProps) {
  const [draft, setDraft] = useState(initialTitle)
  const [invalid, setInvalid] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const finishedRef = useRef(false)
  const startedAt = useRef(0)
  const errorId = useId()

  useEffect(() => {
    startedAt.current = Date.now()
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])

  const finish = (outcome: ThreadRenameOutcome, save: boolean) => {
    if (finishedRef.current) return
    finishedRef.current = true
    if (save) {
      const next = draft.trim().slice(0, TITLE_MAX)
      if (next && next !== initialTitle) {
        void updateThread(threadId, { title: next, titleStatus: 'manual' })
      }
    }
    onDone(outcome)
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
    // Empty on blur keeps the old title and closes quietly, as before.
    finish('blurred', draft.trim().length > 0)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      if (draft.trim().length === 0) {
        setInvalid(true)
        inputRef.current?.focus()
        return
      }
      finish('saved', true)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      event.nativeEvent.stopPropagation()
      setInvalid(false)
      finish('cancelled', false)
    }
  }

  return (
    <div data-slot="thread-rename" className="flex min-w-0 flex-1 flex-col gap-1">
      <div className="relative min-w-0">
        <PencilIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          ref={inputRef}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value)
            if (invalid && event.target.value.trim().length > 0) setInvalid(false)
          }}
          onKeyDown={onKeyDown}
          onBlur={handleBlur}
          maxLength={TITLE_MAX}
          aria-label={copy.sidebar.thread.renameInputLabel}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          className={cn(
            'h-11 min-w-0 w-full rounded-xl border-2 border-primary/60 bg-background pr-2.5 pl-8 text-base text-foreground shadow-soft transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/45 md:text-sm',
            invalid &&
              'border-destructive bg-destructive/5 focus-visible:border-destructive focus-visible:ring-destructive/25',
            className,
          )}
        />
      </div>
      {invalid ? (
        <p
          id={errorId}
          role="alert"
          data-slot="thread-rename-error"
          className="min-w-0 px-1 font-hand text-xs leading-snug font-bold text-destructive wrap-break-word"
        >
          {copy.sidebar.thread.renameError}
        </p>
      ) : null}
    </div>
  )
}
