// src/features/chat/WorkTrace.tsx — "how NiNi answered" (docs/ai-elements.md §4.4):
// Chain of Thought summary + Reasoning + Sources + Memory lines on Trace.
// Sources render from `source-document` parts (Task 6.3) and memories from
// `metadata.memoryIds` (Task 7.4) whenever the message carries them.
import { useState } from 'react'
import { Link } from 'react-router'
import {
  BrainIcon,
  CircleCheckIcon,
  FileTextIcon,
  LoaderCircleIcon,
} from 'lucide-react'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import type { NiniUIMessage } from '@shared/types'
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from '@/components/ui/trace'
import { copy, pickLine } from '@/copy'
import { useMemories } from '@/lib/repos/memories'
import { useSettings } from '@/stores/settings'
import { ReasoningLine } from './ReasoningLine'

export type SourceDocumentPart = Extract<
  NiniUIMessage['parts'][number],
  { type: 'source-document' }
>

type ReasoningPart = Extract<NiniUIMessage['parts'][number], { type: 'reasoning' }>

export type WorkTraceProps = {
  message: NiniUIMessage
  streaming?: boolean
  personaId?: string
  /** Seam (Task 6.3): open the doc preview Sheet at this chunk. */
  onOpenSource?: (part: SourceDocumentPart) => void
  /** Seam (Task 7.4): handle a memory click. */
  onOpenMemory?: (memoryId: string) => void
  className?: string
}

const THINKING_LABELS: Record<string, readonly string[]> = copy.thinking.labels

function labelsFor(personaId: string): readonly string[] {
  return THINKING_LABELS[personaId] ?? THINKING_LABELS[DEFAULT_PERSONA_ID] ?? copy.thinking.done
}

function dedupeSources(parts: NiniUIMessage['parts']): SourceDocumentPart[] {
  const seen = new Set<string>()
  const sources: SourceDocumentPart[] = []
  for (const part of parts) {
    if (part.type !== 'source-document') continue
    if (seen.has(part.sourceId)) continue
    seen.add(part.sourceId)
    sources.push(part)
  }
  return sources
}

function SourcesLine({
  sources,
  messageId,
  onOpenSource,
}: {
  sources: SourceDocumentPart[]
  messageId: string
  onOpenSource?: (part: SourceDocumentPart) => void
}) {
  return (
    <Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine>
            <TraceIcon>
              <FileTextIcon />
            </TraceIcon>
            <TraceTitle>
              {pickLine(copy.trace.sources, `${messageId}:sources`, {
                n: String(sources.length),
              })}
            </TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <Trace>
            {sources.map((source) => {
              const label = source.title || source.filename || copy.trace.sourceFallback
              const line = (
                <TraceLine>
                  <TraceIcon>
                    <FileTextIcon />
                  </TraceIcon>
                  <TraceTitle>{label}</TraceTitle>
                </TraceLine>
              )
              if (!onOpenSource) return <div key={source.sourceId}>{line}</div>
              return (
                <button
                  key={source.sourceId}
                  type="button"
                  className="w-fit max-w-full min-w-0 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  onClick={() => onOpenSource(source)}
                >
                  {line}
                </button>
              )
            })}
          </Trace>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  )
}

function MemoryLine({
  memoryIds,
  messageId,
  onOpenMemory,
}: {
  memoryIds: string[]
  messageId: string
  onOpenMemory?: (memoryId: string) => void
}) {
  const memories = useMemories()
  const byId = new Map(memories.map((memory) => [memory.id, memory]))
  const known = memoryIds
    .map((id) => ({ id, text: byId.get(id)?.text }))
    .filter((item): item is { id: string; text: string } => typeof item.text === 'string')

  return (
    <Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine>
            <TraceIcon>
              <BrainIcon />
            </TraceIcon>
            <TraceTitle>
              {pickLine(copy.trace.memory, `${messageId}:memory`, {
                n: String(memoryIds.length),
              })}
            </TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <Trace>
            {known.map((item) => (
              <Link
                key={item.id}
                to="/settings/memory"
                className="block min-w-0"
                onClick={() => onOpenMemory?.(item.id)}
              >
                <TraceLine>
                  <TraceIcon>
                    <BrainIcon />
                  </TraceIcon>
                  <TraceTitle>{item.text}</TraceTitle>
                </TraceLine>
              </Link>
            ))}
            <Link
              to="/settings/memory"
              className="block min-w-0"
              onClick={() => onOpenMemory?.('')}
            >
              <TraceLine>
                <TraceIcon>
                  <BrainIcon />
                </TraceIcon>
                <TraceTitle>{copy.trace.memoryLink}</TraceTitle>
              </TraceLine>
            </Link>
          </Trace>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  )
}

export function WorkTrace({
  message,
  streaming = false,
  personaId,
  onOpenSource,
  onOpenMemory,
  className,
}: WorkTraceProps) {
  const showReasoning = useSettings((state) => state.showReasoning)
  const [open, setOpen] = useState<boolean>()

  const reasoningParts: ReasoningPart[] = message.parts.filter(
    (part): part is ReasoningPart =>
      part.type === 'reasoning' && part.text.trim().length > 0,
  )
  const sources = dedupeSources(message.parts)
  const memoryIds = message.metadata?.memoryIds ?? []
  const hasText = message.parts.some(
    (part) => part.type === 'text' && part.text.trim().length > 0,
  )

  const activePersona = personaId ?? message.metadata?.personaId ?? DEFAULT_PERSONA_ID
  const labels = labelsFor(activePersona)
  const reasoningMs = message.metadata?.reasoningMs
  const seconds =
    typeof reasoningMs === 'number' && reasoningMs > 0
      ? Math.max(1, Math.round(reasoningMs / 1000))
      : undefined

  const showReasoningLines = showReasoning && reasoningParts.length > 0
  const hasSources = sources.length > 0
  const hasMemory = memoryIds.length > 0
  const lineCount =
    (showReasoningLines ? reasoningParts.length : 0) +
    (hasSources ? 1 : 0) +
    (hasMemory ? 1 : 0)

  if (lineCount === 0) {
    if (!showReasoning || !streaming || hasText) return null
    return (
      <Trace className={className}>
        <ReasoningLine
          text=""
          running
          label={pickLine(labels, `${message.id}:reasoning`)}
          lineKey={message.id}
        />
      </Trace>
    )
  }

  const reasoningLines = showReasoningLines
    ? reasoningParts.map((part, index) => (
        <ReasoningLine
          key={part.id ?? `${message.id}:reasoning:${index}`}
          text={part.text}
          running={streaming && part.state === 'streaming'}
          seconds={index === reasoningParts.length - 1 ? seconds : undefined}
          label={pickLine(labels, `${message.id}:reasoning:${index}`)}
          lineKey={`${message.id}:${index}`}
        />
      ))
    : null

  const sourceLine = hasSources ? (
    <SourcesLine
      sources={sources}
      messageId={message.id}
      onOpenSource={onOpenSource}
    />
  ) : null

  const memoryLine = hasMemory ? (
    <MemoryLine
      memoryIds={memoryIds}
      messageId={message.id}
      onOpenMemory={onOpenMemory}
    />
  ) : null

  if (lineCount === 1) {
    return (
      <Trace className={className}>
        {reasoningLines ?? sourceLine ?? memoryLine}
      </Trace>
    )
  }

  const running = streaming && !hasText
  const summaryLabel = running
    ? pickLine(labels, `${message.id}:trace`)
    : pickLine(copy.trace.summary, message.id, { count: String(lineCount) })

  return (
    <Trace className={className}>
      <TraceCollapsible open={open ?? running} onOpenChange={setOpen}>
        <TraceCollapsibleTrigger>
          <TraceLine status={running ? 'running' : undefined}>
            <TraceIcon>
              {running ? (
                <LoaderCircleIcon className="animate-spin motion-reduce:animate-none" />
              ) : (
                <CircleCheckIcon />
              )}
            </TraceIcon>
            <TraceTitle>{summaryLabel}</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent keepMounted>
          <Trace>
            {reasoningLines}
            {sourceLine}
            {memoryLine}
          </Trace>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  )
}
