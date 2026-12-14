// src/features/chat/ReasoningLine.tsx — AI Elements Reasoning pattern on Trace:
// a plain running line until text arrives, then a collapsible that opens while
// running, closes when done, and lets the reader's choice win.
import { useState } from 'react'
import { CircleCheckIcon, LoaderCircleIcon } from 'lucide-react'
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from '@/components/ui/trace'
import { copy, pickLine } from '@/copy'

export type ReasoningLineProps = {
  text: string
  running: boolean
  /** Seconds from `metadata.reasoningMs`; shown via the copy deck when done. */
  seconds?: number
  /** Character thinking label from the copy deck while running. */
  label?: string
  /** Stable key for rotating the done-line pool per message. */
  lineKey?: string
}

export function ReasoningLine({
  text,
  running,
  seconds,
  label,
  lineKey,
}: ReasoningLineProps) {
  const [open, setOpen] = useState<boolean>()
  const key = lineKey ?? (text || 'reasoning')
  const runningLabel = label ?? copy.chat.thinking
  const doneLabel =
    seconds !== undefined
      ? pickLine(copy.thinking.done, key, { s: String(seconds) })
      : copy.trace.reasoningDone

  const line = (
    <TraceLine status={running ? 'running' : undefined}>
      <TraceIcon>
        {running ? (
          <LoaderCircleIcon className="animate-spin motion-reduce:animate-none" />
        ) : (
          <CircleCheckIcon />
        )}
      </TraceIcon>
      <TraceTitle>{running ? runningLabel : doneLabel}</TraceTitle>
    </TraceLine>
  )

  if (text.length === 0) return line

  return (
    <TraceCollapsible open={open ?? running} onOpenChange={setOpen}>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="whitespace-pre-wrap">
        {text}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}
