// src/features/chat/ReasoningLine.tsx, AI Elements Reasoning pattern on Trace:
// a plain running line until text arrives, then a collapsible that opens while
// running, closes when done, and lets the reader's choice win. The label is the
// Kalam "Dimaag ka raasta" checklist row with the done timing text.
import { useState } from 'react'
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceLine,
  TraceTitle,
} from '@/components/ui/trace'
import { copy } from '@/copy'
import { ChecklistMark } from './ChecklistMark'

export type ReasoningLineProps = {
  text: string
  running: boolean
  /** Seconds from `metadata.reasoningMs`; shown as the quiet done timing text. */
  seconds?: number
  /** Retained for callers that pass the persona's thinking label. */
  label?: string
  /** Retained for callers that pass a stable per-message seed. */
  lineKey?: string
}

export function ReasoningLine({ text, running, seconds }: ReasoningLineProps) {
  const [open, setOpen] = useState<boolean>()
  const label = copy.chat.reasoning.label
  const timing =
    !running && seconds !== undefined
      ? copy.chat.reasoning.seconds.replace('{s}', String(seconds))
      : undefined

  const line = (
    <TraceLine
      status={running ? 'running' : undefined}
      data-reasoning-state={running ? 'running' : 'done'}
    >
      <ChecklistMark running={running} />
      <TraceTitle className="min-w-0 font-hand text-base" title={label}>
        {label}
      </TraceTitle>
      {timing ? <TraceDescription>{timing}</TraceDescription> : null}
    </TraceLine>
  )

  if (text.length === 0) return line

  return (
    <TraceCollapsible open={open ?? running} onOpenChange={setOpen}>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="whitespace-pre-wrap">{text}</TraceCollapsibleContent>
    </TraceCollapsible>
  )
}
