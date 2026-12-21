// src/features/chat/WorkTrace.tsx, "how NiNi answered" (docs/ai-elements.md §4.4):
// Chain of Thought summary + Reasoning + Sources (SourcesLine.tsx) + Memory
// lines on Trace. Sources render from `source-document` parts and memories from
// `metadata.memoryIds` (Task 7.4) whenever the message carries them.
import { useState } from 'react'
import { Link } from 'react-router'
import { BrainIcon } from 'lucide-react'
import { DEFAULT_PERSONA_ID } from '@shared/personas'
import { stripEmDashes } from '@shared/text'
import type { MemoryItem, NiniUIMessage } from '@shared/types'
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from '@/components/ui/trace'
import { copy, pickLine } from '@/copy'
import { useMemories } from '@/lib/repos/memories'
import { useSettings } from '@/stores/settings'
import { ChecklistMark } from './ChecklistMark'
import { ReasoningLine } from './ReasoningLine'
import { collectSources, SourcesLine } from './SourcesLine'
import type { SourceDocumentPart } from './SourcesLine'

export type { SourceDocumentPart }

type ReasoningPart = Extract<NiniUIMessage['parts'][number], { type: 'reasoning' }>

export type WorkTraceProps = {
  message: NiniUIMessage
  streaming?: boolean
  personaId?: string
  /** Seam (Task 6.3): open the doc preview Sheet at this chunk. */
  onOpenSource?: (part: SourceDocumentPart) => void
  /** Seam (Task 7.4): handle a memory click. */
  onOpenMemory?: (memoryId: string) => void
  /** Kitchen sink/demo override for the MemoryLine lookup (defaults to live memories). */
  memories?: readonly Pick<MemoryItem, 'id' | 'text' | 'kind'>[]
  className?: string
}

const THINKING_LABELS: Record<string, readonly string[]> = copy.thinking.labels

function labelsFor(personaId: string): readonly string[] {
  return THINKING_LABELS[personaId] ?? THINKING_LABELS[DEFAULT_PERSONA_ID] ?? copy.thinking.done
}

function MemoryLine({
  memoryIds,
  messageId,
  onOpenMemory,
  memories: memoriesOverride,
}: {
  memoryIds: string[]
  messageId: string
  onOpenMemory?: (memoryId: string) => void
  memories?: readonly Pick<MemoryItem, 'id' | 'text' | 'kind'>[]
}) {
  const liveMemories = useMemories()
  const memories = memoriesOverride ?? liveMemories
  const byId = new Map(memories.map((memory) => [memory.id, memory]))
  const known = memoryIds
    .map((id) => ({ id, text: byId.get(id)?.text }))
    .filter((item): item is { id: string; text: string } => typeof item.text === 'string')

  const memoryTitle = pickLine(copy.trace.memory, `${messageId}:memory`, {
    n: String(memoryIds.length),
  })

  return (
    <Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine data-work-trace-memory="true">
            <ChecklistMark />
            <TraceTitle title={memoryTitle}>{memoryTitle}</TraceTitle>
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
                  <TraceTitle>{stripEmDashes(item.text)}</TraceTitle>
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
  memories,
  className,
}: WorkTraceProps) {
  const showReasoning = useSettings((state) => state.showReasoning)
  const [open, setOpen] = useState<boolean>()

  const reasoningParts: ReasoningPart[] = message.parts.filter(
    (part): part is ReasoningPart =>
      part.type === 'reasoning' && part.text.trim().length > 0,
  )
  const sources = collectSources(message.parts)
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

  const checklistProps = {
    role: 'group' as const,
    'aria-label': copy.chat.workTrace.ariaLabel,
    'data-work-trace': 'checklist',
  }

  if (lineCount === 0) {
    if (!showReasoning || !streaming || hasText) return null
    return (
      <Trace className={className} {...checklistProps}>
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
          text={stripEmDashes(part.text)}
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
      memories={memories}
    />
  ) : null

  if (lineCount === 1) {
    return (
      <Trace className={className} {...checklistProps}>
        {reasoningLines ?? sourceLine ?? memoryLine}
      </Trace>
    )
  }

  const running = streaming && !hasText
  const summaryLabel = running
    ? pickLine(labels, `${message.id}:trace`)
    : pickLine(copy.chat.workTrace.summary, message.id)
  const stepCount = copy.chat.workTrace.stepCount.replace('{n}', String(lineCount))

  return (
    <Trace className={className} {...checklistProps}>
      <TraceCollapsible open={open ?? running} onOpenChange={setOpen}>
        <TraceCollapsibleTrigger>
          <TraceLine
            status={running ? 'running' : undefined}
            data-work-trace-summary="true"
          >
            <ChecklistMark running={running} />
            <TraceTitle className="min-w-0 font-hand text-base" title={summaryLabel}>
              {summaryLabel}
            </TraceTitle>
            {!running ? <TraceDescription>{stepCount}</TraceDescription> : null}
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
