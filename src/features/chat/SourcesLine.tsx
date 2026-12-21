// src/features/chat/SourcesLine.tsx, AI Elements Sources pattern over the
// message's `source-document` parts (docs/ai-elements.md §4.4, vendored
// docs/vendor/shadcn/ai-elements/sources.md):
//   "Tere notes se {n} jagah padha" → TraceCollapsible list of TraceLines
//   (`FileTextIcon`, `notes.pdf · p.4`). Hover/focus reveals the chunk snippet
//   (from the part's providerMetadata) and clicking opens the source preview
//   (or calls the `onOpenSource` seam).
import { useState } from 'react'
import { FileTextIcon } from 'lucide-react'
import type { NiniUIMessage } from '@shared/types'
import { Button } from '@/components/ui/button'
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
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
import { useIsMobile } from '@/hooks/use-mobile'
import { ChecklistMark } from './ChecklistMark'

export type SourceDocumentPart = Extract<
  NiniUIMessage['parts'][number],
  { type: 'source-document' }
>

export type SourceMeta = {
  ref: string
  docName: string
  title: string
  snippet: string
  locator?: string
}

function readString(record: Record<string, unknown> | undefined, key: string): string | undefined {
  const value = record?.[key]
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function locatorFromTitle(title: string): string | undefined {
  const index = title.lastIndexOf(' · ')
  if (index === -1) return undefined
  const locator = title.slice(index + 3).trim()
  return locator.length > 0 ? locator : undefined
}

function docNameFromTitle(title: string): string {
  const index = title.lastIndexOf(' · ')
  const name = index === -1 ? title : title.slice(0, index)
  return name.trim() || copy.trace.sourceFallback
}

/** Reads doc name, locator and snippet from a `source-document` part (with title fallbacks). */
export function readSourceMeta(part: SourceDocumentPart): SourceMeta {
  const metadata = part.providerMetadata as
    | Record<string, Record<string, unknown> | undefined>
    | undefined
  const nini = metadata?.nini
  const title = part.title?.trim() ?? ''
  const docName = part.filename?.trim() || docNameFromTitle(title)
  const locator = readString(nini, 'locator') ?? locatorFromTitle(title)
  const meta: SourceMeta = {
    ref: part.sourceId,
    docName,
    title: title || docName,
    snippet: readString(nini, 'snippet') ?? '',
  }
  if (locator) meta.locator = locator
  return meta
}

/** `source-document` parts deduped by `sourceId`, in message order (Sources pattern). */
export function collectSources(parts: NiniUIMessage['parts']): SourceDocumentPart[] {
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

function SourcePreviewSheet({
  source,
  onOpenChange,
}: {
  source: SourceDocumentPart | null
  onOpenChange: (open: boolean) => void
}) {
  const isMobile = useIsMobile()
  const meta = source ? readSourceMeta(source) : null

  return (
    <Sheet open={source !== null} onOpenChange={onOpenChange}>
      <SheetContent
        side={isMobile ? 'bottom' : 'right'}
        showCloseButton={false}
        className={
          isMobile
            ? 'max-h-[75dvh] pb-[max(env(safe-area-inset-bottom),1rem)]'
            : 'data-[side=right]:w-full data-[side=right]:sm:max-w-md'
        }
      >
        {meta ? (
          <>
            <SheetHeader className="min-w-0">
              <SheetTitle className="min-w-0 font-display text-base wrap-break-word [overflow-wrap:anywhere]">
                {meta.docName}
              </SheetTitle>
              <SheetDescription className="min-w-0 wrap-break-word">
                {meta.locator ? `${copy.trace.sourceSheetDescription} · ${meta.locator}` : copy.trace.sourceSheetDescription}
              </SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-2">
              <p className="min-w-0 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap wrap-break-word [overflow-wrap:anywhere]">
                {meta.snippet || copy.trace.sourceSnippetMissing}
              </p>
            </div>
            <div className="flex shrink-0 justify-end px-4 pb-4">
              <SheetClose
                render={<Button type="button" variant="outline" className="min-h-11 px-4" />}
              >
                {copy.common.close}
              </SheetClose>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}

export type SourcesLineProps = {
  sources: readonly SourceDocumentPart[]
  /** Stable key for the rotating copy line ("Tere notes se {n} jagah padha"). */
  messageId: string
  /** Seam: parent handles the source click (defaults to the built-in preview sheet). */
  onOpenSource?: (part: SourceDocumentPart) => void
  className?: string
}

/** Sources pattern: `Trace` + `TraceCollapsible` (vendored sources.md). */
export function SourcesLine({ sources, messageId, onOpenSource, className }: SourcesLineProps) {
  const [preview, setPreview] = useState<SourceDocumentPart | null>(null)
  if (sources.length === 0) return null

  const openSource = (part: SourceDocumentPart) => {
    if (onOpenSource) onOpenSource(part)
    else setPreview(part)
  }

  return (
    <>
      <Trace className={className}>
        <TraceCollapsible>
          <TraceCollapsibleTrigger>
            <TraceLine data-work-trace-sources="true">
              <ChecklistMark />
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
                const meta = readSourceMeta(source)
                return (
                  <HoverCard key={source.sourceId}>
                    <HoverCardTrigger
                      delay={10}
                      closeDelay={100}
                      render={
                        <button
                          type="button"
                          className="flex min-h-11 w-fit max-w-full min-w-0 items-center rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring sm:min-h-0"
                          onClick={() => openSource(source)}
                        />
                      }
                    >
                      <TraceLine>
                        <TraceIcon>
                          <FileTextIcon />
                        </TraceIcon>
                        <TraceTitle>{meta.title}</TraceTitle>
                      </TraceLine>
                    </HoverCardTrigger>
                    <HoverCardContent className="flex w-72 max-w-[calc(100vw-1.5rem)] flex-col gap-1">
                      <div className="min-w-0 text-sm font-medium wrap-break-word [overflow-wrap:anywhere]">
                        {meta.docName}
                      </div>
                      {meta.locator ? (
                        <div className="font-mono text-xs text-muted-foreground">
                          {meta.locator}
                        </div>
                      ) : null}
                      <p className="min-w-0 text-xs text-muted-foreground wrap-break-word [overflow-wrap:anywhere]">
                        {meta.snippet || copy.trace.sourceSnippetMissing}
                      </p>
                    </HoverCardContent>
                  </HoverCard>
                )
              })}
            </Trace>
          </TraceCollapsibleContent>
        </TraceCollapsible>
      </Trace>
      <SourcePreviewSheet
        source={preview}
        onOpenChange={(open) => {
          if (!open) setPreview(null)
        }}
      />
    </>
  )
}
